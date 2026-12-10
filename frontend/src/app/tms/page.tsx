"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, Zap } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useBiostream } from "@/context/BiostreamContext";
import { LineSeriesPlot } from "@/components/charts/ScientificPlots";

interface TmsAnalysis {
  epoch_count: number;
  channel_label: string;
  time_axis_ms: number[];
  mean_epoch_uv: number[];
  itis_ms?: number[];
  artifact_window_ms: number[];
  artifact_notice?: string;
  warning?: string;
  events: { event_code: string; source: string; t_session_ns: number; iti_ms?: number; is_simulated?: boolean }[];
}

export default function TmsWorkspacePage() {
  const { triggerEvents } = useBiostream();
  const [preMs, setPreMs] = useState(200);
  const [postMs, setPostMs] = useState(500);
  const [blankMs, setBlankMs] = useState(15);
  const [chIdx, setChIdx] = useState(2);
  const [analysis, setAnalysis] = useState<TmsAnalysis | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const loadTms = async () => {
    try {
      const res = await apiFetch<TmsAnalysis>(
        `/api/analysis/tms?pre_ms=${preMs}&post_ms=${postMs}&artifact_blanking_ms=${blankMs}&channel_index=${chIdx}`
      );
      setAnalysis(res);
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "TMS/EEG alignment unavailable");
    }
  };

  useEffect(() => {
    loadTms();
    const id = setInterval(loadTms, 3000);
    return () => clearInterval(id);
  }, [preMs, postMs, blankMs, chIdx]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Zap className="w-5 h-5 text-rose-400" /> TMS Trigger Pulse &amp; EEG Synchronization
          </h1>
          <p className="text-xs text-slate-400">
            TTL event timestamps, inter-trigger intervals, event-related EEG epoching, and EM artifact window masking.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-1">
            Pre (ms):
            <input type="number" value={preMs} onChange={(e) => setPreMs(Number(e.target.value))} className="w-16 bg-slate-900 border border-slate-700 rounded px-1.5 py-1 font-mono" />
          </label>
          <label className="flex items-center gap-1">
            Post (ms):
            <input type="number" value={postMs} onChange={(e) => setPostMs(Number(e.target.value))} className="w-16 bg-slate-900 border border-slate-700 rounded px-1.5 py-1 font-mono" />
          </label>
          <label className="flex items-center gap-1">
            Artifact Window (ms):
            <input type="number" value={blankMs} onChange={(e) => setBlankMs(Number(e.target.value))} className="w-14 bg-slate-900 border border-slate-700 rounded px-1.5 py-1 font-mono" />
          </label>
          <select value={chIdx} onChange={(e) => setChIdx(Number(e.target.value))} className="bg-slate-900 border border-slate-700 rounded px-2 py-1">
            {["Fp1", "Fp2", "C3", "C4", "P3", "P4", "O1", "O2"].map((c, i) => (
              <option key={c} value={i}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
        <div>
          {analysis?.artifact_notice ||
            `TMS electromagnetic pulse and amplifier saturation occur between 0 and +${blankMs} ms. Artifact-contaminated samples must NOT be treated as cortical evoked activity.`}
        </div>
      </div>

      {err && (
        <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
          {err}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="bio-card p-3.5">
          <div className="text-[11px] text-slate-400">Live Triggers Captured</div>
          <div className="text-2xl font-bold font-mono text-rose-300 mt-1">{triggerEvents.length}</div>
        </div>
        <div className="bio-card p-3.5">
          <div className="text-[11px] text-slate-400">Aligned EEG Epochs</div>
          <div className="text-2xl font-bold font-mono text-cyan-300 mt-1">{analysis?.epoch_count ?? 0}</div>
        </div>
        <div className="bio-card p-3.5">
          <div className="text-[11px] text-slate-400">Artifact Blanking Window</div>
          <div className="text-2xl font-bold font-mono text-amber-300 mt-1">0 – +{blankMs} ms</div>
        </div>
      </div>

      {analysis && analysis.mean_epoch_uv.length > 1 ? (
        <LineSeriesPlot
          title={`Event-Related EEG Epoch Average (${analysis.channel_label}, -${preMs} to +${postMs} ms)`}
          series={[analysis.mean_epoch_uv]}
          labels={[`${analysis.channel_label} (uV)`]}
          xValues={analysis.time_axis_ms}
          yUnit="uV"
          colors={["#F43F5E"]}
        />
      ) : (
        <div className="bio-card p-6 text-center text-xs text-slate-400">
          {analysis?.warning || "Waiting for TMS trigger pulses aligned with EEG buffer (Demo TMS pulses fire every ~4.5 s when Demo Mode is active)."}
        </div>
      )}

      <div className="bio-card p-4">
        <div className="text-xs font-semibold text-slate-200 mb-2">Trigger Event Timeline Log</div>
        <div className="max-h-56 overflow-y-auto">
          <table className="w-full text-xs font-mono text-left">
            <thead className="text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-1.5">Code</th>
                <th>Source</th>
                <th>ITI (ms)</th>
                <th>Origin</th>
              </tr>
            </thead>
            <tbody>
              {triggerEvents.slice(-20).reverse().map((ev, i) => (
                <tr key={i} className="border-b border-slate-900">
                  <td className="py-1.5 text-rose-300">{ev.event_code}</td>
                  <td>{ev.source}</td>
                  <td>{ev.iti_ms ? `${ev.iti_ms} ms` : "—"}</td>
                  <td>{ev.is_simulated ? "SIMULATED / DEMO" : "HARDWARE TTL"}</td>
                </tr>
              ))}
              {triggerEvents.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-4 text-center text-slate-500">
                    No trigger events recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
