"use client";

import React, { useEffect, useState } from "react";
import { Waves } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useBiostream } from "@/context/BiostreamContext";
import { WaveformCanvas } from "@/components/charts/WaveformCanvas";

interface EmgAnalysis {
  sampling_rate_hz: number;
  quality_score_pct: number;
  channels: {
    label: string;
    mean_rectified_uv: number;
    peak_rms_uv: number;
    iemg_uv_s: number;
    activation_duration_sec: number;
    activation_pct: number;
    mean_freq_hz: number;
    median_freq_hz: number;
  }[];
  raw_preview: number[][];
  rectified_preview: number[][];
  rms_envelope_preview: number[][];
  methodology: string;
  is_simulated: boolean;
}

export default function EmgWorkspacePage() {
  const { streams } = useBiostream();
  const [rmsWin, setRmsWin] = useState(100);
  const [viewMode, setViewMode] = useState<"raw" | "rectified" | "rms">("rms");
  const [analysis, setAnalysis] = useState<EmgAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadEmg = async () => {
    try {
      const res = await apiFetch<EmgAnalysis>(`/api/analysis/emg?rms_window_ms=${rmsWin}`);
      setAnalysis(res);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "EMG stream unavailable");
    }
  };

  useEffect(() => {
    loadEmg();
    const id = setInterval(loadEmg, 2500);
    return () => clearInterval(id);
  }, [rmsWin]);

  const live = streams.emg;
  const labels = live?.channel_labels || ["L_Tibialis", "L_Gastroc", "R_Tibialis", "R_Gastroc"];
  const preview =
    viewMode === "raw"
      ? analysis?.raw_preview || live?.channels || []
      : viewMode === "rectified"
      ? analysis?.rectified_preview || []
      : analysis?.rms_envelope_preview || [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#1E293B] flex items-center gap-2">
            <Waves className="w-5 h-5 text-[#0D9488]" /> Surface EMG Muscle Analytics
          </h1>
          <p className="text-xs text-slate-600">
            Raw, rectified, moving RMS envelope, iEMG, activation timing, and median/mean spectral frequency (MDF/MNF).
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {(["raw", "rectified", "rms"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setViewMode(m)}
              className={`px-3 py-1 rounded-lg uppercase font-mono ${
                viewMode === m
                  ? "bg-teal-50 text-[#0D9488] border border-teal-300"
                  : "bg-slate-50 text-slate-600 border border-slate-200"
              }`}
            >
              {m}
            </button>
          ))}
          <label className="flex items-center gap-1.5 ml-2">
            RMS Window (ms):
            <input
              type="number"
              min={20}
              max={500}
              value={rmsWin}
              onChange={(e) => setRmsWin(Number(e.target.value))}
              className="w-16 bg-slate-50 border border-slate-300 rounded px-2 py-1 font-mono"
            />
          </label>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-[#B45309]">
          {error}
        </div>
      )}

      <div className="bio-card p-3.5">
        <WaveformCanvas
          title={`EMG ${viewMode.toUpperCase()} Waveforms (${analysis?.is_simulated || live?.is_simulated ? "SIMULATED / DEMO" : "HARDWARE"})`}
          channels={preview}
          channelLabels={labels}
          units="uV"
          height={260}
          colors={["#14B8A6", "#22D3EE", "#34D399", "#FBBF24"]}
        />
      </div>

      {analysis && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {analysis.channels.map((ch) => (
            <div key={ch.label} className="bio-card p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold font-mono text-[#0D9488]">{ch.label}</span>
                <span className="text-[11px] font-mono text-slate-600">{ch.activation_pct}% active</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                <div><span className="text-slate-600 block text-[10px]">Peak RMS</span>{ch.peak_rms_uv} uV</div>
                <div><span className="text-slate-600 block text-[10px]">Mean Rect</span>{ch.mean_rectified_uv} uV</div>
                <div><span className="text-slate-600 block text-[10px]">iEMG</span>{ch.iemg_uv_s} uV·s</div>
                <div><span className="text-slate-600 block text-[10px]">MDF / MNF</span>{ch.median_freq_hz} / {ch.mean_freq_hz} Hz</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Wearable Body Sensors & Lower-Limb Exosuit Reference */}
      <div className="bio-card p-4 grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
        <img
          src="/images/wearable-body-sensors.jpg"
          alt="Wearable Lower-Limb Body Sensors and Exosuit"
          className="w-full h-44 object-cover rounded-lg border border-slate-200"
        />
        <div className="md:col-span-2 space-y-1.5 text-xs">
          <div className="font-semibold text-[#0D9488]">Wearable Lower-Limb Body Sensors &amp; Bilateral sEMG Telemetry</div>
          <p className="text-slate-600 leading-relaxed">
            Synchronized 1000 Hz surface EMG sensors across bilateral Tibialis Anterior and Gastrocnemius muscles capture dynamic burst timing, moving RMS envelopes, integrated EMG (`iEMG`), and spectral fatigue indicators (`MDF`/`MNF`) during locomotion.
          </p>
        </div>
      </div>
    </div>
  );
}
