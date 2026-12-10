"use client";

import React, { useState } from "react";
import { Sliders } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useBiostream } from "@/context/BiostreamContext";

export default function DeviceConfigurePage() {
  const { devices, refreshDevices } = useBiostream();
  const [selectedId, setSelectedId] = useState("demo-eeg-01");
  const [presetName, setPresetName] = useState("Standard 10-20 Clinical Research");
  const [montage, setMontage] = useState("10-20");
  const [gain, setGain] = useState(1.0);
  const [notch, setNotch] = useState(50);
  const [msg, setMsg] = useState<string | null>(null);

  const selected = devices.find((d) => d.id === selectedId) || devices[0];

  const saveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    try {
      await apiFetch(`/api/devices/${selected.id}/configure`, {
        method: "POST",
        body: JSON.stringify({
          name: presetName,
          montage,
          gain,
          channels: selected.channel_labels,
          filter_preset: { notch_hz: notch },
        }),
      });
      setMsg(`Saved configuration preset for ${selected.name}`);
      refreshDevices();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Failed to save configuration");
    }
  };

  return (
    <div className="space-y-4 max-w-3xl">
      <div>
        <h1 className="text-xl font-bold text-[#1E293B] flex items-center gap-2">
          <Sliders className="w-5 h-5 text-[#0284C7]" /> Device &amp; Channel Configuration
        </h1>
        <p className="text-xs text-slate-600">
          Configure electrode montages, gain scaling, and acquisition filter presets per hardware or simulated adapter.
        </p>
      </div>

      <form onSubmit={saveConfig} className="bio-card p-5 space-y-4 text-xs">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-slate-600 mb-1">Target Device</label>
            <select
              value={selected?.id || ""}
              onChange={(e) => setSelectedId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-[#1E293B]"
            >
              {devices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.sampling_rate_hz} Hz)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-slate-600 mb-1">Configuration Preset Name</label>
            <input
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-[#1E293B]"
            />
          </div>

          <div>
            <label className="block text-slate-600 mb-1">Montage / Coordinate Convention</label>
            <select
              value={montage}
              onChange={(e) => setMontage(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-[#1E293B]"
            >
              <option value="10-20">International 10-20 EEG</option>
              <option value="bipolar">Bipolar Differential</option>
              <option value="average-ref">Common Average Reference</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-600 mb-1">Powerline Notch Frequency</label>
            <select
              value={notch}
              onChange={(e) => setNotch(Number(e.target.value))}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-[#1E293B]"
            >
              <option value={50}>50 Hz (India / Europe)</option>
              <option value={60}>60 Hz (North America)</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-slate-600 mb-1">Display Gain Multiplier: {gain.toFixed(1)}x</label>
          <input type="range" min="0.5" max="4" step="0.1" value={gain} onChange={(e) => setGain(Number(e.target.value))} />
        </div>

        {selected && (
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-slate-600 mb-1.5">Active Channel Map ({selected.channel_count} channels):</div>
            <div className="flex flex-wrap gap-1.5 font-mono">
              {selected.channel_labels.slice(0, 24).map((ch) => (
                <span key={ch} className="px-2 py-0.5 rounded bg-slate-50 border border-slate-300 text-[#0284C7] text-[11px]">
                  {ch}
                </span>
              ))}
              {selected.channel_labels.length > 24 && (
                <span className="text-slate-600">+{selected.channel_labels.length - 24} more</span>
              )}
            </div>
          </div>
        )}

        <button type="submit" className="px-4 py-2 rounded-lg bg-[#0284C7] text-white font-semibold">
          Save Device Configuration
        </button>

        {msg && <div className="p-2.5 rounded bg-teal-50 border border-teal-200 text-[#0D9488]">{msg}</div>}
      </form>
    </div>
  );
}
