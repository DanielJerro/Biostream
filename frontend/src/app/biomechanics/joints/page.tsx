"use client";

import React, { useEffect, useState } from "react";
import { Bone } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { LineSeriesPlot } from "@/components/charts/ScientificPlots";

interface JointResponse {
  fps: number;
  frame_count: number;
  timestamps_sec: number[];
  series: Record<string, number[]>;
  summary: Record<string, { min_deg: number; max_deg: number; rom_deg: number; mean_deg: number; is_estimated: boolean }>;
  coordinate_system: string;
}

export default function JointBiomechanicsPage() {
  const [data, setData] = useState<JointResponse | null>(null);
  const [selectedJoint, setSelectedJoint] = useState<"knee" | "hip" | "ankle" | "shoulder" | "elbow">("knee");
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await apiFetch<JointResponse>("/api/analysis/biomechanics/joints");
        setData(res);
        setErr(null);
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Motion stream unavailable");
      }
    };
    load();
    const id = setInterval(load, 2500);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Bone className="w-5 h-5 text-cyan-400" /> Joint Kinematics &amp; Range of Motion
          </h1>
          <p className="text-xs text-slate-400">
            Bilateral joint angles in degrees, peak flexion/extension, ROM, and documented coordinate conventions.
          </p>
        </div>

        <div className="flex gap-1.5 text-xs">
          {(["hip", "knee", "ankle", "shoulder", "elbow"] as const).map((j) => (
            <button
              key={j}
              onClick={() => setSelectedJoint(j)}
              className={`px-3 py-1 rounded-lg capitalize font-medium ${
                selectedJoint === j
                  ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
                  : "bg-slate-900 text-slate-400 border border-slate-800"
              }`}
            >
              {j}
            </button>
          ))}
        </div>
      </div>

      {err && <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">{err}</div>}

      {data && (
        <>
          <LineSeriesPlot
            title={`Left vs Right ${selectedJoint.toUpperCase()} Angle Trajectory (deg)`}
            series={[data.series[`${selectedJoint}_l`] || [], data.series[`${selectedJoint}_r`] || []]}
            labels={[`Left ${selectedJoint}`, `Right ${selectedJoint}`]}
            xValues={data.timestamps_sec}
            yUnit="deg"
          />

          <div className="bio-card p-4 overflow-x-auto">
            <div className="text-xs font-semibold text-white mb-2">Bilateral Joint ROM Summary</div>
            <table className="w-full text-xs font-mono text-left">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-1.5">Joint</th>
                  <th>Min (deg)</th>
                  <th>Max (deg)</th>
                  <th>Mean (deg)</th>
                  <th>ROM (deg)</th>
                  <th>Source</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(data.summary).map(([k, s]) => (
                  <tr key={k} className="border-b border-slate-900">
                    <td className="py-1.5 text-cyan-300 uppercase">{k}</td>
                    <td>{s.min_deg}°</td>
                    <td>{s.max_deg}°</td>
                    <td>{s.mean_deg}°</td>
                    <td className="text-teal-300 font-semibold">{s.rom_deg}°</td>
                    <td className="text-amber-300">{s.is_estimated ? "Estimated (3D Vector)" : "Direct"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-[11px] text-slate-500 mt-2">{data.coordinate_system}</p>
          </div>
        </>
      )}
    </div>
  );
}
