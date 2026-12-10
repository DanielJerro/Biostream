"use client";

import React, { useEffect, useState } from "react";
import { HeartPulse } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useBiostream } from "@/context/BiostreamContext";
import { WaveformCanvas } from "@/components/charts/WaveformCanvas";
import { LineSeriesPlot } from "@/components/charts/ScientificPlots";

interface EcgAnalysis {
  sampling_rate_hz: number;
  r_peak_count: number;
  heart_rate_bpm: number;
  mean_rr_ms: number;
  rr_intervals_ms: number[];
  hrv_time_domain: { sdnn_ms: number; rmssd_ms: number; pnn50_pct: number };
  hrv_frequency_domain: { lf_ms2: number; hf_ms2: number; lf_hf_ratio: number };
  waveform_mv: number[];
  timestamps_sec: number[];
  disclaimer: string;
  is_simulated: boolean;
}

export default function EcgWorkspacePage() {
  const { streams } = useBiostream();
  const [leadIdx, setLeadIdx] = useState(0);
  const [analysis, setAnalysis] = useState<EcgAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadEcg = async () => {
    try {
      const res = await apiFetch<EcgAnalysis>(`/api/analysis/ecg?lead_index=${leadIdx}`);
      setAnalysis(res);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "ECG stream unavailable");
    }
  };

  useEffect(() => {
    loadEcg();
    const id = setInterval(loadEcg, 3000);
    return () => clearInterval(id);
  }, [leadIdx]);

  const live = streams.ecg;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <HeartPulse className="w-5 h-5 text-emerald-400" /> ECG &amp; Heart Rate Variability (HRV)
          </h1>
          <p className="text-xs text-slate-400">
            Baseline wander removal, algorithmic R-peak detection, RR tachogram, and time/frequency-domain HRV.
          </p>
        </div>
        <select
          value={leadIdx}
          onChange={(e) => setLeadIdx(Number(e.target.value))}
          className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs"
        >
          <option value={0}>Lead I</option>
          <option value={1}>Lead II</option>
        </select>
      </div>

      {analysis && (
        <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200">
          {analysis.disclaimer}
        </div>
      )}

      {error && (
        <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
          {error}
        </div>
      )}

      <div className="bio-card p-3.5">
        <WaveformCanvas
          title={`Live ECG Telemetry (${analysis?.is_simulated || live?.is_simulated ? "SIMULATED / DEMO" : "HARDWARE"})`}
          channels={live?.channels || (analysis ? [analysis.waveform_mv] : [])}
          channelLabels={live?.channel_labels || [`Lead_${leadIdx + 1}`]}
          units="mV"
          height={210}
          colors={["#10B981", "#22D3EE"]}
        />
      </div>

      {analysis && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
            {[
              { label: "Heart Rate (Algo)", value: `${analysis.heart_rate_bpm} BPM` },
              { label: "Mean RR Interval", value: `${analysis.mean_rr_ms} ms` },
              { label: "SDNN", value: `${analysis.hrv_time_domain.sdnn_ms} ms` },
              { label: "RMSSD", value: `${analysis.hrv_time_domain.rmssd_ms} ms` },
              { label: "pNN50", value: `${analysis.hrv_time_domain.pnn50_pct}%` },
              { label: "LF / HF Ratio", value: `${analysis.hrv_frequency_domain.lf_hf_ratio}` },
            ].map((m) => (
              <div key={m.label} className="bio-card p-3">
                <div className="text-[11px] text-slate-400">{m.label}</div>
                <div className="text-lg font-bold font-mono text-emerald-300 mt-1">{m.value}</div>
              </div>
            ))}
          </div>

          <LineSeriesPlot
            title="RR Interval Tachogram (ms)"
            series={[analysis.rr_intervals_ms]}
            labels={["RR Interval (ms)"]}
            yUnit="ms"
            colors={["#10B981"]}
          />
        </>
      )}
    </div>
  );
}
