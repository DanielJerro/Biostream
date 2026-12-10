"use client";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "";

export const WS_BASE =
  process.env.NEXT_PUBLIC_WS_URL?.replace(/\/$/, "") ||
  (typeof window === "undefined"
    ? ""
    : `${window.location.protocol === "https:" ? "wss:" : "ws:"}//${window.location.host}`);

export interface UserProfile {
  id: number;
  username: string;
  email: string;
  full_name: string;
  role: string;
  permissions?: string[];
}

export interface DeviceInfo {
  id: string;
  name: string;
  manufacturer: string;
  model: string;
  category: string;
  connection_type: string;
  protocol: string;
  sampling_rate_hz: number;
  channel_count: number;
  data_format: string;
  adapter_type: string;
  is_simulated: boolean;
  status: string;
  last_seen_at: string | null;
  last_error: string | null;
  channel_labels: string[];
  units: string;
  config: Record<string, unknown>;
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("biostream_token");
}

export function setAuthSession(token: string, user: UserProfile): void {
  localStorage.setItem("biostream_token", token);
  localStorage.setItem("biostream_user", JSON.stringify(user));
}

export function clearAuthSession(): void {
  localStorage.removeItem("biostream_token");
  localStorage.removeItem("biostream_user");
}

export function getStoredUser(): UserProfile | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem("biostream_user");
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401 && typeof window !== "undefined") {
    clearAuthSession();
    if (!window.location.pathname.startsWith("/login")) {
      window.location.href = "/login";
    }
    throw new Error("Unauthorized — please sign in");
  }

  if (!res.ok) {
    let msg = `API error ${res.status}`;
    try {
      const errBody = await res.json();
      msg = errBody.detail || msg;
    } catch {
      // ignore non-json error body
    }
    throw new Error(msg);
  }

  return res.json() as Promise<T>;
}

export async function downloadWithAuth(path: string, filename: string): Promise<void> {
  const token = getToken();
  const res = await fetch(`${API_BASE}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new Error(`Download failed (${res.status})`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
