"use client";

import React, { useState } from "react";
import { CheckCircle2, Cpu, Play, Plug, RefreshCw, Search, ShieldAlert, Square } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useBiostream } from "@/context/BiostreamContext";

export default function DeviceManagerPage() {
  const { devices, refreshDevices, connectAllDemo, disconnectAllDemo, demoConnected } = useBiostream();
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [statusMsg, setStatusMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [discovery, setDiscovery] = useState<{ lsl_streams?: unknown[]; gtec_unicorn?: { message: string } } | null>(null);

  const categories = ["all", "eeg", "emg", "ecg", "tms", "eye_tracker", "motion_capture", "force_plate", "imu"];

  const handleAction = async (fn: () => Promise<unknown>, successText: string) => {
    try {
      await fn();
      setStatusMsg({ text: successText, ok: true });
      await refreshDevices();
    } catch (e) {
      setStatusMsg({ text: e instanceof Error ? e.message : "Device operation failed", ok: false });
      await refreshDevices();
    }
  };

  const runDiscovery = async () => {
    try {
      const res = await apiFetch<{ lsl_streams: unknown[]; gtec_unicorn: { message: string } }>("/api/devices/discover");
      setDiscovery(res);
      setStatusMsg({
        text: `Hardware scan complete: ${res.lsl_streams.length} LSL outlet(s) detected.`,
        ok: true,
      });
    } catch (e) {
      setStatusMsg({ text: e instanceof Error ? e.message : "Discovery failed", ok: false });
    }
  };

  const filtered = devices.filter((d) => categoryFilter === "all" || d.category === categoryFilter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Device Manager &amp; Hardware Adapters</h1>
          <p className="text-xs text-slate-400">
            Connect physical LSL / g.tec / vendor devices or enable explicitly labeled SIMULATED demo streams.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={runDiscovery}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-slate-200 hover:border-cyan-400"
          >
            <Search className="w-3.5 h-3.5 text-cyan-400" /> Discover Hardware (LSL / g.tec)
          </button>
          {demoConnected ? (
            <button
              onClick={() => handleAction(disconnectAllDemo, "Disconnected all simulated devices.")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-semibold"
            >
              <Square className="w-3.5 h-3.5" /> Stop All Demo Devices
            </button>
          ) : (
            <button
              onClick={() => handleAction(connectAllDemo, "All simulated DEMO devices connected.")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 text-xs font-semibold"
            >
              <Play className="w-3.5 h-3.5" /> Connect All Demo Devices
            </button>
          )}
        </div>
      </div>

      {statusMsg && (
        <div
          className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${
            statusMsg.ok
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
              : "bg-rose-500/10 border-rose-500/30 text-rose-300"
          }`}
        >
          {statusMsg.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <ShieldAlert className="w-4 h-4 shrink-0" />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {discovery && (
        <div className="bio-card p-3.5 text-xs space-y-1">
          <div className="font-semibold text-cyan-300">Hardware Probe Diagnostics</div>
          <div className="text-slate-300">g.tec Unicorn: {discovery.gtec_unicorn?.message}</div>
          <div className="text-slate-300">
            LSL Streams Discovered: {discovery.lsl_streams?.length ? JSON.stringify(discovery.lsl_streams) : "None active on LAN/localhost"}
          </div>
        </div>
      )}

      {/* Category Filter */}
      <div className="flex flex-wrap gap-1.5">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategoryFilter(cat)}
            className={`px-3 py-1 rounded-full text-xs font-medium capitalize ${
              categoryFilter === cat
                ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
                : "bg-slate-900 text-slate-400 border border-slate-800 hover:text-white"
            }`}
          >
            {cat.replace("_", " ")}
          </button>
        ))}
      </div>

      {/* Device Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((dev) => {
          const isConn = dev.status.startsWith("connected");
          return (
            <div key={dev.id} className="bio-card p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-lg bg-slate-900 border border-slate-700">
                      <Cpu className="w-4 h-4 text-cyan-400" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-white">{dev.name}</h3>
                      <p className="text-[11px] text-slate-400">
                        {dev.manufacturer} · {dev.model}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono shrink-0 ${
                      isConn
                        ? dev.is_simulated
                          ? "bio-badge-sim"
                          : "bio-badge-live"
                        : "bg-slate-800 text-slate-400 border border-slate-700"
                    }`}
                  >
                    {isConn ? (dev.is_simulated ? "DEMO LIVE" : "CONNECTED") : "DISCONNECTED"}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 mt-3 text-[11px] font-mono bg-[#08101F] p-2.5 rounded-lg border border-[#19263E]">
                  <div className="text-slate-400">Category: <span className="text-slate-200">{dev.category}</span></div>
                  <div className="text-slate-400">Rate: <span className="text-cyan-300">{dev.sampling_rate_hz} Hz</span></div>
                  <div className="text-slate-400">Channels: <span className="text-slate-200">{dev.channel_count}</span></div>
                  <div className="text-slate-400">Format: <span className="text-slate-200">{dev.data_format}</span></div>
                  <div className="text-slate-400 col-span-2">Protocol: <span className="text-slate-200">{dev.protocol} ({dev.connection_type})</span></div>
                </div>

                {dev.last_error && (
                  <div className="mt-2 text-[11px] text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded p-2">
                    {dev.last_error}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={async () => {
                    try {
                      const res = await apiFetch<{ reachable: boolean; message: string }>(`/api/devices/${dev.id}/test`, {
                        method: "POST",
                      });
                      setStatusMsg({ text: `${dev.name}: ${res.message}`, ok: res.reachable });
                    } catch (e) {
                      setStatusMsg({ text: e instanceof Error ? e.message : "Test failed", ok: false });
                    }
                  }}
                  className="flex-1 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-300 hover:border-cyan-400 inline-flex items-center justify-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" /> Test Stream
                </button>
                {isConn ? (
                  <button
                    onClick={() =>
                      handleAction(
                        () => apiFetch(`/api/devices/${dev.id}/disconnect`, { method: "POST" }),
                        `Disconnected ${dev.name}`
                      )
                    }
                    className="flex-1 py-1.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-300 font-medium"
                  >
                    Disconnect
                  </button>
                ) : (
                  <button
                    onClick={() =>
                      handleAction(
                        () => apiFetch(`/api/devices/${dev.id}/connect`, { method: "POST" }),
                        `Connected ${dev.name}`
                      )
                    }
                    className="flex-1 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-500/40 text-xs text-cyan-300 font-medium inline-flex items-center justify-center gap-1 hover:bg-cyan-500/30"
                  >
                    <Plug className="w-3 h-3" /> Connect
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
