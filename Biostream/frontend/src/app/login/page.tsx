"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Activity, Lock, ShieldCheck, User } from "lucide-react";
import { API_BASE, setAuthSession, UserProfile } from "@/lib/api";
import { useBiostream } from "@/context/BiostreamContext";

export default function LoginPage() {
  const router = useRouter();
  const { setUser } = useBiostream();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || "Authentication failed");
      }
      setAuthSession(data.access_token, data.user as UserProfile);
      setUser(data.user);
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to reach BIOSTREAM API");
    } finally {
      setLoading(false);
    }
  };

  const quickFill = (u: string, p: string) => {
    setUsername(u);
    setPassword(p);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] px-4">
      <div className="w-full max-w-md bio-card p-8 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#0284C7] flex items-center justify-center shadow-sm">
            <Activity className="w-6 h-6 text-white stroke-[2.5]" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-wider text-[#1E293B]">BIOSTREAM</h1>
            <p className="text-xs font-medium text-[#0D9488]">
              One Platform. Every Signal. Complete Human Insight.
            </p>
          </div>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#1E293B] mb-1.5">
              Operator Username
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="w-full bg-white border border-slate-300 rounded-lg pl-9 pr-3 py-2 text-sm text-[#1E293B] focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-sky-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1E293B] mb-1.5">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full bg-white border border-slate-300 rounded-lg pl-9 pr-3 py-2 text-sm text-[#1E293B] focus:outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-sky-100"
              />
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-[#DC2626]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white font-semibold text-sm transition disabled:opacity-50 shadow-sm"
          >
            {loading ? "Authenticating..." : "Sign In to Research Workspace"}
          </button>
        </form>

        {process.env.NODE_ENV === "development" && (
          <div className="border-t border-slate-200 pt-4 space-y-2">
            <div className="text-xs text-slate-600 font-medium flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#0D9488]" />
              Lab Role Presets (Development Seed):
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <button
                type="button"
                onClick={() => quickFill("admin", "Biostream#2026")}
                className="px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-300 hover:border-[#0284C7] hover:text-[#0284C7] font-semibold text-[#1E293B]"
              >
                Admin
              </button>
              <button
                type="button"
                onClick={() => quickFill("researcher", "Research#2026")}
                className="px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-300 hover:border-[#0284C7] hover:text-[#0284C7] font-semibold text-[#1E293B]"
              >
                Researcher
              </button>
              <button
                type="button"
                onClick={() => quickFill("clinician", "Clinic#2026")}
                className="px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-300 hover:border-[#0284C7] hover:text-[#0284C7] font-semibold text-[#1E293B]"
              >
                Clinician
              </button>
            </div>
          </div>
        )}

        <div className="text-center text-xs text-slate-600 pt-1 space-y-1.5">
          <div>
            <Link href="/landing" className="text-[#0284C7] hover:underline font-semibold">
              Explore BIOSTREAM Platform Overview →
            </Link>
          </div>
          <div className="text-[11px] text-slate-500">
            Strategic Ventures · Greams Road, Chennai, Tamil Nadu 600006, India
          </div>
        </div>
      </div>
    </div>
  );
}
