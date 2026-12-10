"use client";

import React, { useEffect, useState } from "react";
import { Footprints } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useBiostream } from "@/context/BiostreamContext";
import { HumanBody3D } from "@/components/three/HumanBody3D";
import { LineSeriesPlot } from "@/components/charts/ScientificPlots";

interface WalkingAnalysis {
  spatiotemporal: Record<string, number>;
  gait_phases: { phase: string; pct_range: number[]; description: string }[];
  joint_curves: { knee_l: number[]; knee_r: number[]; hip_l: number[]; hip_r: number[]; ankle_l: number[]; ankle_r: number[] };
  timestamps_sec: number[];
  force_plate?: { peak_fz_left_n: number; peak_fz_right_n: number; fz_left_n: number[]; fz_right_n: number[] } | null;
  normative_reference: { source: string; walking_speed_mps: number[]; cadence_spm: number[]; knee_rom_deg: number[] };
}

export default function WalkingAnalysisPage() {
  const { latestPose, demoConnected } = useBiostream();
  const [data, setData] = useState<WalkingAnalysis | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (demoConnected) {
      apiFetch("/api/devices/demo/gait-mode", { method: "POST", body: JSON.stringify({ mode: "walking" }) }).catch(() => {});
    }
    const load = async () => {
      try {
        const res = await apiFetch<WalkingAnalysis>("/api/analysis/biomechanics/walking");
        setData(res);
        setErr(null);
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Walking gait stream unavailable");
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
          <Footprints className="w-5 h-5 text-[#0284C7]" /> Dynamic Walking &amp; 8-Phase Gait Cycle Analysis
        </h1>
        <p className="text-xs text-slate-600">
          Spatiotemporal gait metrics, bilateral hip/knee/ankle kinematics, vertical GRF, and documented normative comparisons.
        </p>
      </div>

      {err && <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-[#B45309]">{err}</div>}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2">
          <HumanBody3D livePose={latestPose} mode="walking" height={440} />
        </div>

        <div className="space-y-3">
          <div className="bio-card p-4 space-y-2">
            <div className="text-xs font-semibold text-[#1E293B]">Spatiotemporal Gait Parameters</div>
            {data ? (
              <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                {Object.entries(data.spatiotemporal).map(([k, v]) => (
                  <div key={k} className="p-2 rounded bg-slate-50 border border-slate-200">
                    <div className="text-[10px] text-slate-600 capitalize">{k.replaceAll("_", " ")}</div>
                    <div className="text-[#0284C7] font-bold">{v}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-xs text-slate-600">Activate Demo Mode or connect Motion Capture to compute gait parameters.</div>
            )}
          </div>

          {data && (
            <div className="bio-card p-3.5 text-[11px] space-y-1">
              <div className="font-semibold text-[#0D9488]">Documented Normative Reference</div>
              <div className="text-slate-600">{data.normative_reference.source}</div>
              <div className="font-mono text-slate-700">
                Speed: {data.normative_reference.walking_speed_mps.join("–")} m/s · Cadence: {data.normative_reference.cadence_spm.join("–")} spm
              </div>
            </div>
          )}
        </div>
      </div>

      {data && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <LineSeriesPlot
              title="Bilateral Knee Flexion / Extension Cycle (deg)"
              series={[data.joint_curves.knee_l, data.joint_curves.knee_r]}
              labels={["Left Knee", "Right Knee"]}
              xValues={data.timestamps_sec}
              yUnit="deg"
            />
            <LineSeriesPlot
              title="Bilateral Hip Flexion / Extension Cycle (deg)"
              series={[data.joint_curves.hip_l, data.joint_curves.hip_r]}
              labels={["Left Hip", "Right Hip"]}
              xValues={data.timestamps_sec}
              yUnit="deg"
              colors={["#14B8A6", "#F59E0B"]}
            />
          </div>

          {data.force_plate && (
            <LineSeriesPlot
              title={`Vertical Ground Reaction Force (Fz) — Peak L: ${data.force_plate.peak_fz_left_n} N / R: ${data.force_plate.peak_fz_right_n} N`}
              series={[data.force_plate.fz_left_n, data.force_plate.fz_right_n]}
              labels={["Left Plate Fz (N)", "Right Plate Fz (N)"]}
              yUnit="N"
              colors={["#38BDF8", "#34D399"]}
            />
          )}

          {/* 8 Gait Phases */}
          <div className="bio-card p-4">
            <div className="text-xs font-semibold text-[#1E293B] mb-3">8-Phase Gait Cycle Segmentation</div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
              {data.gait_phases.map((gp) => (
                <div key={gp.phase} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                  <div className="font-semibold text-[#0284C7]">{gp.phase}</div>
                  <div className="text-[10px] font-mono text-[#0D9488]">
                    {gp.pct_range[0]}% – {gp.pct_range[1]}% cycle
                  </div>
                  <div className="text-[11px] text-slate-600 mt-1">{gp.description}</div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Musculoskeletal Gait Layer Reference */}
      <div className="bio-card p-4 grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
        <img
          src="/images/gait-muscle-skeleton.jpg"
          alt="Dynamic Musculoskeletal & Skeletal Locomotion Layers"
          className="w-full h-44 object-contain bg-white rounded-lg p-1"
        />
        <div className="md:col-span-2 space-y-1.5 text-xs">
          <div className="font-semibold text-[#0284C7]">Multi-Layer Musculoskeletal Locomotion Model</div>
          <p className="text-slate-600 leading-relaxed">
            Integrates surface muscular envelopes, internal skeletal bone chains, bilateral hip/knee/ankle angular kinematics, and dual force-plate vertical ground reaction forces (`Fz`) across all 8 phases of the gait cycle.
          </p>
        </div>
      </div>
    </div>
  );
}
