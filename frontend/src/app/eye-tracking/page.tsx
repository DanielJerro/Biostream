"use client";

import React, { useEffect, useState } from "react";
import { Eye } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useBiostream } from "@/context/BiostreamContext";

interface EyeAnalysis {
  sampling_rate_hz: number;
  mean_confidence: number;
  mean_pupil_l_mm: number;
  mean_pupil_r_mm: number;
  fixation_count: number;
  saccade_count: number;
  blink_count: number;
  mean_fixation_ms: number;
  fixations: { start_sec: number; duration_ms: number; gaze_x: number; gaze_y: number }[];
  heatmap_12x8: number[][];
  scanpath: { x: number; y: number }[];
  is_simulated: boolean;
}

export default function EyeTrackingPage() {
  const { latestGaze } = useBiostream();
  const [analysis, setAnalysis] = useState<EyeAnalysis | null>(null);
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const loadEye = async () => {
    try {
      const res = await apiFetch<EyeAnalysis>("/api/analysis/eye");
      setAnalysis(res);
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Eye tracker stream unavailable");
    }
  };

  useEffect(() => {
    loadEye();
    const id = setInterval(loadEye, 2500);
    return () => clearInterval(id);
  }, []);

  const maxHeat = analysis ? Math.max(1, ...analysis.heatmap_12x8.flat()) : 1;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Eye className="w-5 h-5 text-cyan-400" /> Eye Tracking &amp; Pupillometry
          </h1>
          <p className="text-xs text-slate-400">
            Real-time 2D gaze coordinates, scanpath, fixation/saccade/blink I-VT events, and gaze density heatmap.
          </p>
        </div>
        <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
          <input type="checkbox" checked={showHeatmap} onChange={(e) => setShowHeatmap(e.target.checked)} />
          Overlay Gaze Heatmap
        </label>
      </div>

      {err && (
        <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">{err}</div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        {[
          { label: "Live Gaze (X, Y)", value: latestGaze ? `${latestGaze.x.toFixed(2)}, ${latestGaze.y.toFixed(2)}` : "—" },
          { label: "Pupil L / R", value: analysis ? `${analysis.mean_pupil_l_mm} / ${analysis.mean_pupil_r_mm} mm` : "—" },
          { label: "Confidence", value: analysis ? `${(analysis.mean_confidence * 100).toFixed(0)}%` : "—" },
          { label: "Fixations", value: analysis?.fixation_count ?? 0 },
          { label: "Saccades", value: analysis?.saccade_count ?? 0 },
          { label: "Blinks", value: analysis?.blink_count ?? 0 },
        ].map((m) => (
          <div key={m.label} className="bio-card p-3">
            <div className="text-[11px] text-slate-400">{m.label}</div>
            <div className="text-lg font-bold font-mono text-cyan-300 mt-1">{m.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* 2D Gaze Plane + Heatmap + Scanpath */}
        <div className="bio-card p-4 space-y-2">
          <div className="flex justify-between text-xs font-semibold text-slate-200">
            <span>2D Gaze Scanpath &amp; Fixation Plane</span>
            <span className="font-mono text-[10px] text-slate-400">
              {analysis?.is_simulated ? "SIMULATED / DEMO 120 Hz" : "EYE TRACKER"}
            </span>
          </div>
          <svg viewBox="0 0 600 400" className="w-full h-auto bg-[#070D1A] rounded-lg border border-[#1E2D47]">
            {showHeatmap &&
              analysis?.heatmap_12x8.map((row, r) =>
                row.map((val, c) => {
                  if (val === 0) return null;
                  const alpha = Math.min(0.65, (val / maxHeat) * 0.65);
                  return (
                    <rect
                      key={`${r}-${c}`}
                      x={c * 50}
                      y={r * 50}
                      width={50}
                      height={50}
                      fill={`rgba(34, 211, 238, ${alpha})`}
                    />
                  );
                })
              )}

            {analysis && analysis.scanpath.length > 1 && (
              <polyline
                fill="none"
                stroke="#14B8A6"
                strokeWidth="1.5"
                opacity="0.7"
                points={analysis.scanpath.map((p) => `${p.x * 600},${p.y * 400}`).join(" ")}
              />
            )}

            {analysis?.fixations.map((f, idx) => (
              <circle
                key={idx}
                cx={f.gaze_x * 600}
                cy={f.gaze_y * 400}
                r={Math.min(18, Math.max(5, f.duration_ms / 60))}
                fill="rgba(251, 191, 36, 0.25)"
                stroke="#FBBF24"
                strokeWidth="1.5"
              />
            ))}

            {latestGaze && (
              <circle cx={latestGaze.x * 600} cy={latestGaze.y * 400} r={7} fill="#F43F5E" stroke="#FFFFFF" strokeWidth="2" />
            )}
          </svg>
        </div>

        {/* Event Log */}
        <div className="bio-card p-4 space-y-2">
          <div className="text-xs font-semibold text-slate-200">Detected Fixation Events (I-VT)</div>
          <div className="max-h-[340px] overflow-y-auto">
            <table className="w-full text-xs font-mono text-left">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-1.5">Start (s)</th>
                  <th>Duration (ms)</th>
                  <th>Gaze (X, Y)</th>
                </tr>
              </thead>
              <tbody>
                {analysis?.fixations.slice().reverse().map((f, i) => (
                  <tr key={i} className="border-b border-slate-900">
                    <td className="py-1.5 text-cyan-300">{f.start_sec}</td>
                    <td>{f.duration_ms}</td>
                    <td>({f.gaze_x.toFixed(2)}, {f.gaze_y.toFixed(2)})</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Optical Eye Tracking Sensor Reference */}
      <div className="bio-card p-4 grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
        <img
          src="/images/eye-tracking-hud.jpg"
          alt="Optical Gaze & Pupillometry Sensor Tracking"
          className="w-full h-40 object-cover rounded-lg border border-[#1E2D47]"
        />
        <div className="md:col-span-2 space-y-1.5 text-xs">
          <div className="font-semibold text-cyan-300">120 Hz Infrared Pupillometry &amp; I-VT Gaze Classification</div>
          <p className="text-slate-400 leading-relaxed">
            Tracks normalized corneal reflection gaze coordinates (`Gaze_X`, `Gaze_Y`), bilateral pupil diameter (`mm`), and tracking confidence (`0–1`) to classify fixations, saccades (`&ge; 35°/s`), and blink intervals.
          </p>
        </div>
      </div>
    </div>
  );
}
