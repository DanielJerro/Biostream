"use client";

import React, { useEffect, useState } from "react";
import { PersonStanding } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useBiostream } from "@/context/BiostreamContext";
import { HumanBody3D } from "@/components/three/HumanBody3D";

interface StandingAnalysis {
  frame_count: number;
  parameters: Record<string, { value: number; unit: string; estimated: boolean }>;
  weight_distribution: { left_pct: number; right_pct: number; source: string };
  sway_trajectory_cm: { x: number; z: number }[];
  is_simulated: boolean;
}

export default function StandingAnalysisPage() {
  const { latestPose, demoConnected } = useBiostream();
  const [data, setData] = useState<StandingAnalysis | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (demoConnected) {
      apiFetch("/api/devices/demo/gait-mode", { method: "POST", body: JSON.stringify({ mode: "standing" }) }).catch(() => {});
    }
    const load = async () => {
      try {
        const res = await apiFetch<StandingAnalysis>("/api/analysis/biomechanics/standing");
        setData(res);
        setErr(null);
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Standing motion data unavailable");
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
          <PersonStanding className="w-5 h-5 text-[#0284C7]" /> Static Standing Posture Assessment
        </h1>
        <p className="text-xs text-slate-600">
          Frontal/sagittal/posterior postural alignment, Center of Mass sway ellipse, and bilateral weight distribution.
        </p>
      </div>

      {err && <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-[#B45309]">{err}</div>}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2">
          <HumanBody3D livePose={latestPose} mode="standing" height={470} />
        </div>

        <div className="space-y-3">
          <div className="bio-card p-4 space-y-2.5">
            <div className="text-xs font-semibold text-[#1E293B]">Measured &amp; Estimated Postural Metrics</div>
            {data ? (
              <div className="space-y-1.5 text-xs font-mono">
                {Object.entries(data.parameters).map(([k, p]) => (
                  <div key={k} className="flex items-center justify-between py-1 border-b border-slate-200">
                    <span className="text-slate-600 capitalize">{k.replaceAll("_", " ")}</span>
                    <span className="text-[#0284C7]">
                      {p.value} {p.unit} {p.estimated && <span className="text-[9px] text-[#D97706]">(est)</span>}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-xs text-slate-600">Connect motion capture or Demo Mode to inspect live standing metrics.</div>
            )}
          </div>

          {data && (
            <div className="bio-card p-4 space-y-2 text-xs">
              <div className="font-semibold text-[#1E293B]">Weight Distribution ({data.weight_distribution.source})</div>
              <div className="flex justify-between font-mono text-[#0284C7]">
                <span>Left: {data.weight_distribution.left_pct}%</span>
                <span>Right: {data.weight_distribution.right_pct}%</span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden flex">
                <div className="bg-[#0284C7] h-full" style={{ width: `${data.weight_distribution.left_pct}%` }} />
                <div className="bg-[#0D9488] h-full" style={{ width: `${data.weight_distribution.right_pct}%` }} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
