"use client";

import React, { useState } from "react";
import { Layers, Maximize2, Minimize2, Plus, Save, Trash2 } from "lucide-react";
import { useBiostream } from "@/context/BiostreamContext";
import { WaveformCanvas } from "@/components/charts/WaveformCanvas";

type PanelModality = "eeg" | "emg" | "ecg" | "tms" | "eye_tracker" | "force_plate";

interface StudioPanel {
  id: string;
  modality: PanelModality;
  height: number;
  ampScale: number;
}

const DEFAULT_PANELS: StudioPanel[] = [
  { id: "p-eeg", modality: "eeg", height: 220, ampScale: 1.0 },
  { id: "p-emg", modality: "emg", height: 180, ampScale: 1.0 },
  { id: "p-ecg", modality: "ecg", height: 150, ampScale: 1.0 },
  { id: "p-tms", modality: "tms", height: 110, ampScale: 1.0 },
];

export default function BiosignalStudioPage() {
  const { streams, triggerEvents } = useBiostream();
  const [panels, setPanels] = useState<StudioPanel[]>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("biostream_studio_layout");
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch {
          // ignore
        }
      }
    }
    return DEFAULT_PANELS;
  });
  const [fullscreen, setFullscreen] = useState(false);
  const [globalZoom, setGlobalZoom] = useState(1.0);
  const [cursorFrac, setCursorFrac] = useState<number>(0.5);
  const [newMod, setNewMod] = useState<PanelModality>("eye_tracker");
  const [savedNotice, setSavedNotice] = useState(false);

  const addPanel = () => {
    setPanels((prev) => [
      ...prev,
      { id: `p-${Date.now()}`, modality: newMod, height: 170, ampScale: 1.0 },
    ]);
  };

  const saveLayout = () => {
    localStorage.setItem("biostream_studio_layout", JSON.stringify(panels));
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const refTimestamps = streams.eeg?.timestamps_sec || streams.ecg?.timestamps_sec || [];
  const cursorSec =
    refTimestamps.length > 1
      ? refTimestamps[0] + cursorFrac * (refTimestamps[refTimestamps.length - 1] - refTimestamps[0])
      : null;

  const eventTimes = triggerEvents.slice(-5).map((_, idx) => {
    if (refTimestamps.length < 2) return 0;
    return refTimestamps[Math.min(refTimestamps.length - 1, Math.floor((idx + 1) * (refTimestamps.length / 6)))];
  });

  return (
    <div className={fullscreen ? "fixed inset-0 z-50 bg-[#060B16] p-5 overflow-y-auto space-y-4" : "space-y-4"}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-cyan-400" /> Central Biosignal Visualization Studio
          </h1>
          <p className="text-xs text-slate-400">
            Synchronized common time-axis workspace with configurable, resizable panels and timeline cursor.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={newMod}
            onChange={(e) => setNewMod(e.target.value as PanelModality)}
            className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
          >
            <option value="eeg">EEG</option>
            <option value="emg">EMG</option>
            <option value="ecg">ECG</option>
            <option value="tms">TMS Triggers</option>
            <option value="eye_tracker">Eye Tracking</option>
            <option value="force_plate">Force Plate</option>
          </select>
          <button
            onClick={addPanel}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 text-xs font-medium"
          >
            <Plus className="w-3.5 h-3.5" /> Add Panel
          </button>
          <button
            onClick={saveLayout}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-xs"
          >
            <Save className="w-3.5 h-3.5" /> {savedNotice ? "Layout Saved" : "Save Layout"}
          </button>
          <button
            onClick={() => setFullscreen(!fullscreen)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-xs"
          >
            {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            {fullscreen ? "Exit Fullscreen" : "Fullscreen"}
          </button>
        </div>
      </div>

      {/* Shared Synchronized Timeline Controls */}
      <div className="bio-card p-3 flex flex-wrap items-center gap-6 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-slate-400">Synchronized Gain:</span>
          <input
            type="range"
            min="0.3"
            max="3.0"
            step="0.1"
            value={globalZoom}
            onChange={(e) => setGlobalZoom(parseFloat(e.target.value))}
          />
          <span className="font-mono text-cyan-300">{globalZoom.toFixed(1)}x</span>
        </div>
        <div className="flex items-center gap-2 flex-1 min-w-[220px]">
          <span className="text-slate-400">Shared Timeline Cursor:</span>
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={cursorFrac}
            onChange={(e) => setCursorFrac(parseFloat(e.target.value))}
            className="flex-1"
          />
          <span className="font-mono text-amber-300">
            {cursorSec !== null ? `${cursorSec.toFixed(2)}s` : "—"}
          </span>
        </div>
      </div>

      {/* Multi-Panel Synchronized Stack */}
      <div className="space-y-3">
        {panels.map((p) => {
          const ring = streams[p.modality];
          return (
            <div key={p.id} className="bio-card p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-semibold uppercase text-cyan-300 font-mono">{p.modality}</span>
                  {ring && (
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${ring.is_simulated ? "bio-badge-sim" : "bio-badge-live"}`}>
                      {ring.is_simulated ? "SIMULATED" : "LIVE"} · {ring.sampling_rate_hz} Hz
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <label className="text-[11px] text-slate-400 flex items-center gap-1">
                    Height
                    <input
                      type="range"
                      min="100"
                      max="380"
                      value={p.height}
                      onChange={(e) =>
                        setPanels((prev) =>
                          prev.map((x) => (x.id === p.id ? { ...x, height: Number(e.target.value) } : x))
                        )
                      }
                    />
                  </label>
                  <button
                    onClick={() => setPanels((prev) => prev.filter((x) => x.id !== p.id))}
                    className="p-1 text-slate-500 hover:text-rose-400"
                    title="Remove panel"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <WaveformCanvas
                channels={ring?.channels || []}
                channelLabels={ring?.channel_labels || [p.modality.toUpperCase()]}
                units={ring?.units || ""}
                timestamps={ring?.timestamps_sec}
                amplitudeScale={globalZoom * p.ampScale}
                height={p.height}
                eventTimestamps={eventTimes}
                cursorSec={cursorSec}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
