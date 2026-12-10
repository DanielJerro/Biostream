"use client";

import React, { useEffect, useState } from "react";
import { Activity, AlertCircle } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useBiostream } from "@/context/BiostreamContext";
import { WaveformCanvas } from "@/components/charts/WaveformCanvas";

interface MultimodalResp {
  note: string;
  modalities: {
    eeg?: { is_simulated?: boolean; data?: { band_powers?: Record<string, { relative_pct: number }> } };
    emg?: { is_simulated?: boolean; data?: { channels?: { label: string; peak_rms_uv: number; activation_pct: number }[] } };
    ecg?: { is_simulated?: boolean; data?: { heart_rate_bpm?: number; hrv_time_domain?: { rmssd_ms: number } } };
    walking?: { is_simulated?: boolean; data?: { spatiotemporal?: { walking_speed_mps: number; cadence_spm: number; gait_symmetry_pct: number } } };
  };
}

export default function MultimodalAnalysisPage() {
  const { streams } = useBiostream();
  const [data, setData] = useState<MultimodalResp | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await apiFetch<MultimodalResp>("/api/analysis/multimodal");
        setData(res);
      } catch {
        // ignore
      }
    };
    load();
    const id = setInterval(load, 4000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <Activity className="w-5 h-5 text-cyan-400" /> Multimodal Human Performance Analytics
        </h1>
        <p className="text-xs text-slate-400">
          Synchronized physiological-biomechanical cross-domain view (EEG + EMG + ECG + Gait Kinematics).
        </p>
      </div>

      <div className="p-3 rounded-lg bg-cyan-500/10 border border-cyan-500/30 text-xs text-cyan-200 flex items-center gap-2">
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span>{data?.note || "Observed statistical co-variation across synchronized streams; correlation does not imply causation."}</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="bio-card p-3.5">
          <div className="text-[11px] text-slate-400">EEG Alpha Share</div>
          <div className="text-xl font-bold font-mono text-cyan-300 mt-1">
            {data?.modalities.eeg?.data?.band_powers?.alpha?.relative_pct ?? "—"}%
          </div>
        </div>
        <div className="bio-card p-3.5">
          <div className="text-[11px] text-slate-400">EMG Peak Activation</div>
          <div className="text-xl font-bold font-mono text-teal-300 mt-1">
            {data?.modalities.emg?.data?.channels?.[0]?.peak_rms_uv ?? "—"} uV
          </div>
        </div>
        <div className="bio-card p-3.5">
          <div className="text-[11px] text-slate-400">ECG Heart Rate / RMSSD</div>
          <div className="text-xl font-bold font-mono text-emerald-300 mt-1">
            {data?.modalities.ecg?.data?.heart_rate_bpm ?? "—"} BPM
          </div>
        </div>
        <div className="bio-card p-3.5">
          <div className="text-[11px] text-slate-400">Gait Speed / Cadence</div>
          <div className="text-xl font-bold font-mono text-amber-300 mt-1">
            {data?.modalities.walking?.data?.spatiotemporal?.walking_speed_mps ?? "—"} m/s
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bio-card p-3.5">
          <WaveformCanvas
            title="Cortical EEG (C3, C4, O1, O2)"
            channels={streams.eeg?.channels.slice(2, 6) || []}
            channelLabels={streams.eeg?.channel_labels.slice(2, 6) || ["C3", "C4", "O1", "O2"]}
            units="uV"
            height={200}
          />
        </div>
        <div className="bio-card p-3.5">
          <WaveformCanvas
            title="Lower-Limb Muscle Activation (sEMG)"
            channels={streams.emg?.channels || []}
            channelLabels={streams.emg?.channel_labels || ["L_Tibialis", "L_Gastroc", "R_Tibialis", "R_Gastroc"]}
            units="uV"
            height={200}
            colors={["#14B8A6", "#34D399", "#F59E0B", "#38BDF8"]}
          />
        </div>
      </div>
    </div>
  );
}
