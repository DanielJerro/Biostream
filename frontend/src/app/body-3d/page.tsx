"use client";

import React, { useEffect, useState } from "react";
import { PersonStanding } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useBiostream } from "@/context/BiostreamContext";
import { ANATOMICAL_REGIONS, HumanBody3D } from "@/components/three/HumanBody3D";

export default function Body3DViewerPage() {
  const { latestPose, demoConnected } = useBiostream();
  const [selectedRegion, setSelectedRegion] = useState<string>("Knee");
  const [mode, setMode] = useState<"walking" | "standing" | "sitting">("walking");
  const [animate, setAnimate] = useState(true);
  const [jointSummary, setJointSummary] = useState<Record<string, { min_deg: number; max_deg: number; rom_deg: number; mean_deg: number }>>({});

  const switchMode = async (next: "walking" | "standing" | "sitting") => {
    setMode(next);
    if (demoConnected) {
      try {
        await apiFetch("/api/devices/demo/gait-mode", {
          method: "POST",
          body: JSON.stringify({ mode: next }),
        });
      } catch {
        // ignore
      }
    }
  };

  useEffect(() => {
    const loadJoints = async () => {
      try {
        const res = await apiFetch<{ summary: Record<string, { min_deg: number; max_deg: number; rom_deg: number; mean_deg: number }> }>(
          "/api/analysis/biomechanics/joints"
        );
        setJointSummary(res.summary || {});
      } catch {
        // ignore when stream not connected
      }
    };
    loadJoints();
    const id = setInterval(loadJoints, 3000);
    return () => clearInterval(id);
  }, []);

  const regionKeyMap: Record<string, string[]> = {
    Hip: ["hip_l", "hip_r"],
    Knee: ["knee_l", "knee_r"],
    Ankle: ["ankle_l", "ankle_r"],
    Shoulder: ["shoulder_l", "shoulder_r"],
    Elbow: ["elbow_l", "elbow_r"],
    Spine: ["trunk_inclination"],
  };

  const keys = regionKeyMap[selectedRegion] || [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <PersonStanding className="w-5 h-5 text-cyan-400" /> 3D Anatomical Human Body Viewer
          </h1>
          <p className="text-xs text-slate-400">
            Interactive WebGL skeletal &amp; muscular model with 15 selectable anatomical regions and live motion capture mapping.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {(["walking", "standing", "sitting"] as const).map((m) => (
            <button
              key={m}
              onClick={() => switchMode(m)}
              className={`px-3 py-1.5 rounded-lg capitalize font-medium ${
                mode === m
                  ? "bg-cyan-500 text-slate-950 font-semibold"
                  : "bg-slate-900 border border-slate-700 text-slate-300"
              }`}
            >
              {m}
            </button>
          ))}
          <button
            onClick={() => setAnimate(!animate)}
            className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200"
          >
            {animate ? "Pause Motion" : "Play Motion"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-4">
        <div className="xl:col-span-3">
          <HumanBody3D
            livePose={latestPose}
            mode={mode}
            animate={animate}
            height={520}
            selectedRegion={selectedRegion}
            onSelectRegion={setSelectedRegion}
          />
        </div>

        <div className="space-y-3">
          <div className="bio-card p-4 space-y-2.5">
            <div className="text-xs font-semibold text-white">Selectable Anatomical Regions</div>
            <div className="flex flex-wrap gap-1.5">
              {ANATOMICAL_REGIONS.map((reg) => (
                <button
                  key={reg}
                  onClick={() => setSelectedRegion(reg)}
                  className={`px-2 py-1 rounded text-[11px] font-medium ${
                    selectedRegion === reg
                      ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
                      : "bg-slate-900 text-slate-400 border border-slate-800 hover:text-white"
                  }`}
                >
                  {reg}
                </button>
              ))}
            </div>
          </div>

          <div className="bio-card p-4 space-y-2 text-xs">
            <div className="font-semibold text-cyan-300">Region Inspector: {selectedRegion}</div>
            {keys.length > 0 && Object.keys(jointSummary).length > 0 ? (
              keys.map((k) => {
                const st = jointSummary[k];
                if (!st) return null;
                return (
                  <div key={k} className="p-2.5 rounded bg-[#08101F] border border-[#1B2942] font-mono space-y-1">
                    <div className="text-slate-200 font-semibold uppercase">{k}</div>
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-400">Mean:</span>
                      <span>{st.mean_deg}°</span>
                    </div>
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-400">ROM:</span>
                      <span className="text-teal-300">{st.rom_deg}°</span>
                    </div>
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-400">Min / Max:</span>
                      <span>{st.min_deg}° / {st.max_deg}°</span>
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-[11px] text-slate-400">
                Click any joint on the 3D skeleton or select a region above. Activate Demo Mode for live joint angle computation.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Anatomical Reference Plate */}
      <div className="bio-card p-4 grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
        <img
          src="/images/human-anatomy-muscular.jpg"
          alt="Full-Body Anatomical Muscular Reference Model"
          className="w-full h-44 object-contain bg-white rounded-lg p-1"
        />
        <div className="md:col-span-3 space-y-1.5 text-xs">
          <div className="font-semibold text-cyan-300">Anatomical Proportion &amp; Muscular Region Reference</div>
          <p className="text-slate-400 leading-relaxed">
            The interactive WebGL human model maps 18 skeletal joints and 15 selectable anatomical regions (Head, Neck, Shoulder, Upper Arm, Elbow, Forearm, Wrist, Spine, Pelvis, Hip, Thigh, Knee, Lower Leg, Ankle, Foot) across Skeleton, Muscular, and Combined visualization modes.
          </p>
        </div>
      </div>
    </div>
  );
}
