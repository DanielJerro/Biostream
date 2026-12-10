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
          <h1 className="text-xl font-bold text-[#1E293B] flex items-center gap-2">
            <PersonStanding className="w-5 h-5 text-[#0284C7]" /> 3D Anatomical Human Body Viewer
          </h1>
          <p className="text-xs text-slate-600">
            Interactive Blender Draco GLB skeletal &amp; muscular model with 9 movement animations, 15 selectable anatomical regions, and live motion mapping.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {(["walking", "standing", "sitting"] as const).map((m) => (
            <button
              key={m}
              onClick={() => switchMode(m)}
              className={`px-3 py-1.5 rounded-lg capitalize font-semibold ${
                mode === m
                  ? "bg-[#0284C7] text-white"
                  : "bg-white border border-slate-300 text-[#1E293B] hover:border-[#0284C7]"
              }`}
            >
              {m}
            </button>
          ))}
          <button
            onClick={() => setAnimate(!animate)}
            className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-[#1E293B] font-semibold hover:border-[#0D9488]"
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
            <div className="text-xs font-bold text-[#1E293B]">Selectable Anatomical Regions</div>
            <div className="flex flex-wrap gap-1.5">
              {ANATOMICAL_REGIONS.map((reg) => (
                <button
                  key={reg}
                  onClick={() => setSelectedRegion(reg)}
                  className={`px-2 py-1 rounded text-[11px] font-semibold ${
                    selectedRegion === reg
                      ? "bg-[#0284C7] text-white"
                      : "bg-slate-100 text-slate-700 border border-slate-200 hover:border-[#0284C7]"
                  }`}
                >
                  {reg}
                </button>
              ))}
            </div>
          </div>

          <div className="bio-card p-4 space-y-2 text-xs">
            <div className="font-bold text-[#0284C7]">Region Inspector: {selectedRegion}</div>
            {keys.length > 0 && Object.keys(jointSummary).length > 0 ? (
              keys.map((k) => {
                const st = jointSummary[k];
                if (!st) return null;
                return (
                  <div key={k} className="p-2.5 rounded bg-slate-50 border border-slate-200 font-mono space-y-1">
                    <div className="text-[#1E293B] font-bold uppercase">{k}</div>
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-600">Mean:</span>
                      <span className="text-[#1E293B]">{st.mean_deg}°</span>
                    </div>
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-600">ROM:</span>
                      <span className="text-[#0D9488] font-semibold">{st.rom_deg}°</span>
                    </div>
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-600">Min / Max:</span>
                      <span className="text-[#1E293B]">{st.min_deg}° / {st.max_deg}°</span>
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Click any anatomical structure on the 3D Blender model or select a region above. Activate Demo Mode for live joint angle computation.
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
          className="w-full h-44 object-contain bg-white rounded-lg p-1 border border-slate-200"
        />
        <div className="md:col-span-3 space-y-1.5 text-xs">
          <div className="font-bold text-[#0284C7]">Anatomical Proportion &amp; Blender 3D Rig Reference</div>
          <p className="text-slate-600 leading-relaxed">
            The interactive WebGL human model loads the rigged Blender Draco GLB asset (`anatomy_web.glb`) with 9 movement animations (Stand, Walk, Run, Sit, Jump, Turn, Eat, Comb, Toilet) and 15 selectable anatomical regions across Skeleton, Muscular, and Combined visualization modes.
          </p>
        </div>
      </div>
    </div>
  );
}
