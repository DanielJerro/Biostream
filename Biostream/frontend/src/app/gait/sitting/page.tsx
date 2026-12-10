"use client";

import React, { useEffect, useState } from "react";
import { Armchair } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useBiostream } from "@/context/BiostreamContext";
import { HumanBody3D } from "@/components/three/HumanBody3D";
import { LineSeriesPlot } from "@/components/charts/ScientificPlots";

interface SittingAnalysis {
  parameters: Record<string, { value: number; unit: string; estimated: boolean }>;
  timeline: { trunk_inclination: number[]; hip_l: number[]; knee_l: number[] };
  timestamps_sec: number[];
}

export default function SittingAnalysisPage() {
  const { latestPose, demoConnected } = useBiostream();
  const [data, setData] = useState<SittingAnalysis | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (demoConnected) {
      apiFetch("/api/devices/demo/gait-mode", { method: "POST", body: JSON.stringify({ mode: "sitting" }) }).catch(() => {});
    }
    const load = async () => {
      try {
        const res = await apiFetch<SittingAnalysis>("/api/analysis/biomechanics/sitting");
        setData(res);
        setErr(null);
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Sitting posture stream unavailable");
      }
    };
    load();
    const id = setInterval(load, 2500);
    return () => clearInterval(id);
  }, [demoConnected]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-[#1E293B] flex items-center gap-2">
          <Armchair className="w-5 h-5 text-[#0D9488]" /> Seated Posture &amp; Ergonomic Assessment
        </h1>
        <p className="text-xs text-slate-600">
          Cervical/trunk inclination, bilateral hip &amp; knee flexion, and seated posture stability timeline.
        </p>
      </div>

      {err && <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-[#B45309]">{err}</div>}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2">
          <HumanBody3D livePose={latestPose} mode="sitting" height={450} />
        </div>

        <div className="bio-card p-4 space-y-2">
          <div className="text-xs font-semibold text-[#1E293B]">Seated Kinematic Parameters</div>
          {data ? (
            <div className="space-y-1.5 text-xs font-mono">
              {Object.entries(data.parameters).map(([k, p]) => (
                <div key={k} className="flex justify-between py-1 border-b border-slate-200">
                  <span className="text-slate-600 capitalize">{k.replaceAll("_", " ")}</span>
                  <span className="text-[#0D9488]">
                    {p.value} {p.unit} <span className="text-[9px] text-[#D97706]">(est)</span>
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-xs text-slate-600">Connect motion capture or Demo Mode for seated posture metrics.</div>
          )}
        </div>
      </div>

      {data && (
        <LineSeriesPlot
          title="Sitting Posture Timeline (deg)"
          series={[data.timeline.trunk_inclination, data.timeline.hip_l, data.timeline.knee_l]}
          labels={["Trunk Inclination", "Hip L Flexion", "Knee L Flexion"]}
          xValues={data.timestamps_sec}
          yUnit="deg"
        />
      )}
    </div>
  );
}
