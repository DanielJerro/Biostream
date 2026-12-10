"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Activity, Lock, ShieldCheck, User } from "lucide-react";
import { API_BASE, setAuthSession, UserProfile } from "@/lib/api";
import { useBiostream } from "@/context/BiostreamContext";

export default function LoginPage() {
  const router = useRouter();
  const { setUser } = useBiostream();
  const [username, setUsername] = useState("researcher");
  const [password, setPassword] = useState("Research#2026");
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
    <div className="min-h-screen flex items-center justify-center bg-[#050A14] px-4">
      <div className="w-full max-w-md bio-card p-7 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-cyan-400 to-teal-500 flex items-center justify-center shadow-lg shadow-cyan-500/20">
            <Activity className="w-6 h-6 text-slate-950 stroke-[2.5]" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-wider text-white">BIOSTREAM</h1>
            <p className="text-xs text-cyan-400">One Platform. Every Signal. Complete Human Insight.</p>
          </div>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Operator Username</label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="w-full bg-[#08101F] border border-[#1E2D47] rounded-lg pl-9 pr-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full bg-[#08101F] border border-[#1E2D47] rounded-lg pl-9 pr-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-400"
              />
            </div>
          </div>

          {error && (
            <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 font-semibold text-sm hover:opacity-95 transition disabled:opacity-50"
          >
            {loading ? "Authenticating..." : "Sign In to Research Workspace"}
          </button>
        </form>

        <div className="border-t border-[#1E2D47] pt-4 space-y-2">
          <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-teal-400" />
            Lab Role Presets (Development Seed):
          </div>
          <div className="grid grid-cols-3 gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => quickFill("admin", "Biostream#2026")}
              className="px-2 py-1.5 rounded bg-slate-900 border border-slate-700 hover:border-cyan-400 text-slate-300"
            >
              Admin
            </button>
            <button
              type="button"
              onClick={() => quickFill("researcher", "Research#2026")}
              className="px-2 py-1.5 rounded bg-slate-900 border border-slate-700 hover:border-cyan-400 text-slate-300"
            >
              Researcher
            </button>
            <button
              type="button"
              onClick={() => quickFill("clinician", "Clinic#2026")}
              className="px-2 py-1.5 rounded bg-slate-900 border border-slate-700 hover:border-cyan-400 text-slate-300"
            >
              Clinician
            </button>
          </div>
        </div>

        <div className="text-center text-[10px] text-slate-500 pt-1 space-y-1.5">
          <div>
            <a href="/plety" className="text-cyan-400 hover:underline font-medium">
              View Plety / BIOSTREAM Showcase Landing Page →
            </a>
          </div>
          <div>Strategic Ventures · Greams Road, Chennai, Tamil Nadu 600006, India</div>
        </div>
      </div>
    </div>
  );
}
