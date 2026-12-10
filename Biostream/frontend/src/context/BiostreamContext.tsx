"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  apiFetch,
  clearAuthSession,
  DeviceInfo,
  getStoredUser,
  getToken,
  UserProfile,
  WS_BASE,
} from "@/lib/api";

export interface StreamPacketUI {
  device_id: string;
  sampling_rate_hz: number;
  channel_labels: string[];
  units: string;
  is_simulated: boolean;
  timestamps_sec: number[];
  data: number[][]; // [channel][samples]
}

export interface StreamRing {
  channel_labels: string[];
  units: string;
  sampling_rate_hz: number;
  is_simulated: boolean;
  timestamps_sec: number[];
  channels: number[][];
}

export interface TriggerEvent {
  event_code: string;
  source: string;
  t_device_ns: number;
  t_session_ns: number;
  iti_ms?: number;
  artifact_window_ms?: number;
  is_simulated?: boolean;
}

export interface RecordingStatus {
  state: "idle" | "recording" | "paused";
  session_id: string | null;
  session_code: string | null;
  duration_sec: number;
  sample_count: number;
  sync_summary?: {
    streams?: Record<
      string,
      {
        device_id: string;
        modality: string;
        nominal_rate_hz: number;
        effective_rate_hz: number;
        offset_ms: number;
        drift_ppm: number;
        jitter_ms: number;
        sample_count: number;
        packet_loss_count: number;
      }
    >;
  };
}

interface BiostreamContextValue {
  user: UserProfile | null;
  setUser: (u: UserProfile | null) => void;
  logout: () => void;
  devices: DeviceInfo[];
  refreshDevices: () => Promise<void>;
  wsConnected: boolean;
  streams: Record<string, StreamRing>;
  latestPose: number[][] | null; // 18 x 3
  latestGaze: { x: number; y: number; pupilL: number; pupilR: number; conf: number } | null;
  triggerEvents: TriggerEvent[];
  recording: RecordingStatus;
  refreshRecording: () => Promise<void>;
  connectAllDemo: () => Promise<void>;
  disconnectAllDemo: () => Promise<void>;
  demoConnected: boolean;
}

const MAX_RING_POINTS = 640;

const BiostreamContext = createContext<BiostreamContextValue | null>(null);

export function BiostreamProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [devices, setDevices] = useState<DeviceInfo[]>([]);
  const [wsConnected, setWsConnected] = useState(false);
  const [streams, setStreams] = useState<Record<string, StreamRing>>({});
  const [latestPose, setLatestPose] = useState<number[][] | null>(null);
  const [latestGaze, setLatestGaze] = useState<{
    x: number;
    y: number;
    pupilL: number;
    pupilR: number;
    conf: number;
  } | null>(null);
  const [triggerEvents, setTriggerEvents] = useState<TriggerEvent[]>([]);
  const [recording, setRecording] = useState<RecordingStatus>({
    state: "idle",
    session_id: null,
    session_code: null,
    duration_sec: 0,
    sample_count: 0,
  });

  const streamsRef = useRef<Record<string, StreamRing>>({});
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    setUser(getStoredUser());
  }, []);

  const refreshDevices = useCallback(async () => {
    if (!getToken()) return;
    try {
      const list = await apiFetch<DeviceInfo[]>("/api/devices");
      setDevices(list);
    } catch {
      // handled in apiFetch
    }
  }, []);

  const refreshRecording = useCallback(async () => {
    if (!getToken()) return;
    try {
      const rec = await apiFetch<RecordingStatus>("/api/sessions/recording/status");
      setRecording(rec);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    refreshDevices();
    refreshRecording();
  }, [user, refreshDevices, refreshRecording]);

  // WebSocket live streaming client
  useEffect(() => {
    const token = getToken();
    if (!user || !token) return;

    let stopped = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connectWs = () => {
      if (stopped) return;
      const ws = new WebSocket(`${WS_BASE}/ws/stream?token=${encodeURIComponent(token)}`);
      wsRef.current = ws;

      ws.onopen = () => setWsConnected(true);
      ws.onclose = () => {
        setWsConnected(false);
        if (!stopped) {
          reconnectTimer = setTimeout(connectWs, 2000);
        }
      };
      ws.onerror = () => ws.close();

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          if (msg.type === "heartbeat") {
            setRecording((prev) => ({
              ...prev,
              state: msg.recording_state || prev.state,
              active_session_id: msg.active_session_id,
              sync_summary: msg.sync_summary,
            }));
            return;
          }
          if (msg.type === "stream_frame") {
            const incoming: Record<string, StreamPacketUI> = msg.streams || {};
            const nextMap = { ...streamsRef.current };

            for (const [mod, pkt] of Object.entries(incoming)) {
              const prev = nextMap[mod];
              const chCount = pkt.data.length;
              const existingCh: number[][] =
                prev && prev.channels.length === chCount
                  ? prev.channels
                  : Array.from({ length: chCount }, () => []);
              const existingTs = prev ? prev.timestamps_sec : [];

              const mergedTs = [...existingTs, ...pkt.timestamps_sec].slice(-MAX_RING_POINTS);
              const mergedCh = existingCh.map((arr, idx) =>
                [...arr, ...(pkt.data[idx] || [])].slice(-MAX_RING_POINTS)
              );

              nextMap[mod] = {
                channel_labels: pkt.channel_labels,
                units: pkt.units,
                sampling_rate_hz: pkt.sampling_rate_hz,
                is_simulated: pkt.is_simulated,
                timestamps_sec: mergedTs,
                channels: mergedCh,
              };

              if (mod === "motion_capture" && pkt.data.length >= 54) {
                const lastIdx = pkt.data[0].length - 1;
                if (lastIdx >= 0) {
                  const pose18: number[][] = [];
                  for (let j = 0; j < 18; j++) {
                    pose18.push([
                      pkt.data[j * 3][lastIdx],
                      pkt.data[j * 3 + 1][lastIdx],
                      pkt.data[j * 3 + 2][lastIdx],
                    ]);
                  }
                  setLatestPose(pose18);
                }
              }

              if (mod === "eye_tracker" && pkt.data.length >= 5) {
                const lastIdx = pkt.data[0].length - 1;
                if (lastIdx >= 0) {
                  setLatestGaze({
                    x: pkt.data[0][lastIdx],
                    y: pkt.data[1][lastIdx],
                    pupilL: pkt.data[2][lastIdx],
                    pupilR: pkt.data[3][lastIdx],
                    conf: pkt.data[4][lastIdx],
                  });
                }
              }
            }

            streamsRef.current = nextMap;
            setStreams(nextMap);

            if (Array.isArray(msg.events) && msg.events.length > 0) {
              setTriggerEvents((prev) => [...prev, ...msg.events].slice(-100));
            }
          }
        } catch {
          // ignore malformed ws frame
        }
      };
    };

    connectWs();
    return () => {
      stopped = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [user]);

  const connectAllDemo = useCallback(async () => {
    await apiFetch("/api/devices/demo/connect-all", { method: "POST" });
    await refreshDevices();
  }, [refreshDevices]);

  const disconnectAllDemo = useCallback(async () => {
    await apiFetch("/api/devices/demo/disconnect-all", { method: "POST" });
    streamsRef.current = {};
    setStreams({});
    setLatestPose(null);
    await refreshDevices();
  }, [refreshDevices]);

  const logout = useCallback(() => {
    clearAuthSession();
    setUser(null);
    window.location.href = "/login";
  }, []);

  const demoConnected = devices.some(
    (d) => d.is_simulated && d.status.startsWith("connected")
  );

  return (
    <BiostreamContext.Provider
      value={{
        user,
        setUser,
        logout,
        devices,
        refreshDevices,
        wsConnected,
        streams,
        latestPose,
        latestGaze,
        triggerEvents,
        recording,
        refreshRecording,
        connectAllDemo,
        disconnectAllDemo,
        demoConnected,
      }}
    >
      {children}
    </BiostreamContext.Provider>
  );
}

export function useBiostream(): BiostreamContextValue {
  const ctx = useContext(BiostreamContext);
  if (!ctx) {
    throw new Error("useBiostream must be used inside BiostreamProvider");
  }
  return ctx;
}
