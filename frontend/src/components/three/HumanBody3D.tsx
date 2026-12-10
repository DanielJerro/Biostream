"use client";

import React, { useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Grid, Html, OrbitControls } from "@react-three/drei";
import * as THREE from "three";

export const ANATOMICAL_REGIONS = [
  "Head", "Neck", "Shoulder", "Upper Arm", "Elbow", "Forearm", "Wrist",
  "Spine", "Pelvis", "Hip", "Thigh", "Knee", "Lower Leg", "Ankle", "Foot",
] as const;

export type BodyRenderMode = "combined" | "skeleton" | "muscular";
export type CameraPreset = "iso" | "front" | "back" | "side";

const JOINT_NAMES = [
  "pelvis", "spine_mid", "neck", "head",
  "shoulder_l", "elbow_l", "wrist_l",
  "shoulder_r", "elbow_r", "wrist_r",
  "hip_l", "knee_l", "ankle_l", "foot_l",
  "hip_r", "knee_r", "ankle_r", "foot_r",
];

// Bone segment connections [idxA, idxB, anatomicalRegion, thickness]
const BONE_SEGMENTS: [number, number, string, number][] = [
  [0, 1, "Spine", 0.045],
  [1, 2, "Spine", 0.04],
  [2, 3, "Neck", 0.032],
  [2, 4, "Shoulder", 0.032],
  [2, 7, "Shoulder", 0.032],
  [4, 5, "Upper Arm", 0.034],
  [5, 6, "Forearm", 0.028],
  [7, 8, "Upper Arm", 0.034],
  [8, 9, "Forearm", 0.028],
  [0, 10, "Pelvis", 0.042],
  [0, 14, "Pelvis", 0.042],
  [10, 11, "Thigh", 0.052],
  [11, 12, "Lower Leg", 0.04],
  [12, 13, "Foot", 0.028],
  [14, 15, "Thigh", 0.052],
  [15, 16, "Lower Leg", 0.04],
  [16, 17, "Foot", 0.028],
];

const JOINT_TO_REGION: Record<string, string> = {
  pelvis: "Pelvis",
  spine_mid: "Spine",
  neck: "Neck",
  head: "Head",
  shoulder_l: "Shoulder",
  shoulder_r: "Shoulder",
  elbow_l: "Elbow",
  elbow_r: "Elbow",
  wrist_l: "Wrist",
  wrist_r: "Wrist",
  hip_l: "Hip",
  hip_r: "Hip",
  knee_l: "Knee",
  knee_r: "Knee",
  ankle_l: "Ankle",
  ankle_r: "Ankle",
  foot_l: "Foot",
  foot_r: "Foot",
};

function computeFallbackPose(t: number, mode: "walking" | "standing" | "sitting"): number[][] {
  if (mode === "sitting") {
    const sw = 0.008 * Math.sin(t * 1.5);
    return [
      [0, 0.52, 0], [0, 0.78, -0.02 + sw], [0, 1.02, -0.01 + sw], [0, 1.18, 0.01 + sw],
      [-0.2, 0.98, 0], [-0.23, 0.73, 0.12], [-0.19, 0.68, 0.34],
      [0.2, 0.98, 0], [0.23, 0.73, 0.12], [0.19, 0.68, 0.34],
      [-0.1, 0.5, 0.03], [-0.11, 0.48, 0.43], [-0.11, 0.07, 0.44], [-0.11, 0.02, 0.57],
      [0.1, 0.5, 0.03], [0.11, 0.48, 0.43], [0.11, 0.07, 0.44], [0.11, 0.02, 0.57],
    ];
  }
  if (mode === "standing") {
    const sx = 0.01 * Math.sin(t * 2.0);
    const sz = 0.012 * Math.cos(t * 1.6);
    return [
      [sx * 0.5, 0.93, sz * 0.5], [sx * 0.7, 1.19, sz * 0.7], [sx * 0.9, 1.44, sz * 0.9], [sx, 1.62, sz + 0.01],
      [-0.2 + sx * 0.8, 1.4, sz * 0.8], [-0.23 + sx * 0.8, 1.13, sz * 0.8], [-0.24 + sx * 0.8, 0.88, 0.03 + sz * 0.8],
      [0.2 + sx * 0.8, 1.4, sz * 0.8], [0.23 + sx * 0.8, 1.13, sz * 0.8], [0.24 + sx * 0.8, 0.88, 0.03 + sz * 0.8],
      [-0.1, 0.9, 0], [-0.1, 0.49, 0.02], [-0.1, 0.08, 0], [-0.1, 0.02, 0.14],
      [0.1, 0.9, 0], [0.1, 0.49, 0.02], [0.1, 0.08, 0], [0.1, 0.02, 0.14],
    ];
  }

  const w = 2 * Math.PI * 0.95 * t;
  const py = 0.92 + 0.022 * Math.abs(Math.sin(w));
  const px = 0.018 * Math.sin(w);
  const leg = (hx: number, ph: number) => {
    const ha = 0.42 * Math.sin(w + ph);
    const kf = Math.max(0.04, 0.62 * Math.sin(w + ph - 0.65) + 0.25);
    const hip = [hx, py - 0.03, 0];
    const kz = 0.42 * Math.sin(ha);
    const ky = hip[1] - 0.42 * Math.cos(ha);
    const sa = ha - kf;
    const az = kz + 0.41 * Math.sin(sa);
    const ay = Math.max(0.07, ky - 0.41 * Math.cos(sa));
    return [hip, [hx, ky, kz], [hx, ay, az], [hx, Math.max(0.02, ay - 0.05), az + 0.13]];
  };
  const [hl, kl, al, fl] = leg(-0.1, 0);
  const [hr, kr, ar, fr] = leg(0.1, Math.PI);
  const aL = 0.3 * Math.sin(w + Math.PI);
  const aR = 0.3 * Math.sin(w);
  return [
    [px, py, 0], [px * 0.7, py + 0.27, 0.02], [px * 0.4, py + 0.52, 0.03], [px * 0.3, py + 0.7, 0.04],
    [-0.2, py + 0.48, 0], [-0.22, py + 0.21, 0.26 * Math.sin(aL)], [-0.22, py - 0.03, 0.52 * Math.sin(aL) + 0.06],
    [0.2, py + 0.48, 0], [0.22, py + 0.21, 0.26 * Math.sin(aR)], [0.22, py - 0.03, 0.52 * Math.sin(aR) + 0.06],
    hl, kl, al, fl, hr, kr, ar, fr,
  ];
}

function LimbSegment({
  a,
  b,
  radius,
  color,
  opacity = 1,
}: {
  a: number[];
  b: number[];
  radius: number;
  color: string;
  opacity?: number;
}) {
  const va = new THREE.Vector3(a[0], a[1], a[2]);
  const vb = new THREE.Vector3(b[0], b[1], b[2]);
  const mid = va.clone().add(vb).multiplyScalar(0.5);
  const dir = vb.clone().sub(va);
  const len = Math.max(0.01, dir.length());
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.clone().normalize()
  );

  return (
    <mesh position={mid} quaternion={quat} castShadow>
      <capsuleGeometry args={[radius, Math.max(0.01, len - radius * 1.2), 8, 14]} />
      <meshStandardMaterial
        color={color}
        transparent={opacity < 1}
        opacity={opacity}
        roughness={0.38}
        metalness={0.18}
      />
    </mesh>
  );
}

function CameraRig({ preset }: { preset: CameraPreset }) {
  const { camera } = useThree();
  useMemo(() => {
    if (preset === "front") camera.position.set(0, 1.15, 2.5);
    else if (preset === "back") camera.position.set(0, 1.15, -2.5);
    else if (preset === "side") camera.position.set(2.5, 1.15, 0);
    else camera.position.set(1.8, 1.35, 2.2);
    camera.lookAt(0, 0.95, 0);
  }, [preset, camera]);
  return null;
}

function ArticulatedHuman({
  livePose,
  fallbackMode,
  animateFallback,
  renderMode,
  selectedRegion,
  onSelectRegion,
  showLandmarks,
  showAlignmentLines,
}: {
  livePose: number[][] | null;
  fallbackMode: "walking" | "standing" | "sitting";
  animateFallback: boolean;
  renderMode: BodyRenderMode;
  selectedRegion: string;
  onSelectRegion: (r: string) => void;
  showLandmarks: boolean;
  showAlignmentLines: boolean;
}) {
  const [simPose, setSimPose] = useState<number[][]>(() => computeFallbackPose(0, fallbackMode));
  const clockRef = useRef(0);

  useFrame((_, delta) => {
    if (!livePose && animateFallback) {
      clockRef.current += delta;
      setSimPose(computeFallbackPose(clockRef.current, fallbackMode));
    }
  });

  const pose = livePose && livePose.length >= 18 ? livePose : simPose;
  const pelvis = pose[0];
  const spineMid = pose[1];
  const neck = pose[2];
  const head = pose[3];

  const showMuscle = renderMode === "combined" || renderMode === "muscular";
  const showBone = renderMode === "combined" || renderMode === "skeleton";

  return (
    <group>
      {/* Anatomical Head Cranium & Jaw */}
      <group
        position={[head[0], head[1] + 0.04, head[2]]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectRegion("Head");
        }}
      >
        <mesh castShadow>
          <sphereGeometry args={[0.095, 20, 20]} />
          <meshStandardMaterial
            color={selectedRegion === "Head" ? "#22D3EE" : "#94A3B8"}
            transparent={renderMode === "combined"}
            opacity={renderMode === "combined" ? 0.55 : 0.92}
            roughness={0.4}
          />
        </mesh>
      </group>

      {/* Ribcage & Pelvis Anatomical Volume (when muscular/combined) */}
      {showMuscle && (
        <>
          <LimbSegment
            a={spineMid}
            b={neck}
            radius={0.11}
            color={selectedRegion === "Spine" ? "#22D3EE" : "#0F766E"}
            opacity={renderMode === "combined" ? 0.35 : 0.78}
          />
          <LimbSegment
            a={pelvis}
            b={spineMid}
            radius={0.1}
            color={selectedRegion === "Pelvis" ? "#22D3EE" : "#0E7490"}
            opacity={renderMode === "combined" ? 0.35 : 0.78}
          />
        </>
      )}

      {/* Muscular Outer Envelopes */}
      {showMuscle &&
        BONE_SEGMENTS.map(([aIdx, bIdx, region, thick], i) => (
          <group
            key={`m-${i}`}
            onClick={(e) => {
              e.stopPropagation();
              onSelectRegion(region);
            }}
          >
            <LimbSegment
              a={pose[aIdx]}
              b={pose[bIdx]}
              radius={thick * 1.25}
              color={selectedRegion === region ? "#22D3EE" : "#155E75"}
              opacity={renderMode === "combined" ? 0.36 : 0.84}
            />
          </group>
        ))}

      {/* Internal Skeletal Bones & Articulated Joints */}
      {showBone &&
        BONE_SEGMENTS.map(([aIdx, bIdx, region, thick], i) => (
          <group
            key={`b-${i}`}
            onClick={(e) => {
              e.stopPropagation();
              onSelectRegion(region);
            }}
          >
            <LimbSegment
              a={pose[aIdx]}
              b={pose[bIdx]}
              radius={thick * 0.48}
              color={selectedRegion === region ? "#22D3EE" : "#E2E8F0"}
              opacity={0.95}
            />
          </group>
        ))}

      {JOINT_NAMES.map((jName, idx) => {
        const reg = JOINT_TO_REGION[jName] || "Spine";
        const isSel = selectedRegion === reg;
        const pos = pose[idx];
        return (
          <group key={jName} position={[pos[0], pos[1], pos[2]]}>
            <mesh
              onClick={(e) => {
                e.stopPropagation();
                onSelectRegion(reg);
              }}
            >
              <sphereGeometry args={[isSel ? 0.036 : 0.025, 14, 14]} />
              <meshStandardMaterial
                color={isSel ? "#22D3EE" : "#14B8A6"}
                emissive={isSel ? "#0891B2" : "#000000"}
                emissiveIntensity={0.8}
              />
            </mesh>
            {showLandmarks && isSel && (
              <Html distanceFactor={3}>
                <div className="px-1.5 py-0.5 rounded bg-slate-950/90 border border-cyan-400 text-[10px] font-mono text-cyan-300 whitespace-nowrap">
                  {jName} ({pos[1].toFixed(2)}m)
                </div>
              </Html>
            )}
          </group>
        );
      })}

      {/* Anatomical Plumb Alignment Line */}
      {showAlignmentLines && (
        <line>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              count={2}
              array={new Float32Array([pelvis[0], 0, pelvis[2], pelvis[0], 1.85, pelvis[2]])}
              itemSize={3}
            />
          </bufferGeometry>
          <lineBasicMaterial color="#F59E0B" />
        </line>
      )}
    </group>
  );
}

export function HumanBody3D({
  livePose = null,
  mode = "walking",
  animate = true,
  height = 460,
  selectedRegion,
  onSelectRegion,
}: {
  livePose?: number[][] | null;
  mode?: "walking" | "standing" | "sitting";
  animate?: boolean;
  height?: number;
  selectedRegion?: string;
  onSelectRegion?: (region: string) => void;
}) {
  const [internalRegion, setInternalRegion] = useState<string>("Knee");
  const activeRegion = selectedRegion ?? internalRegion;
  const setRegion = onSelectRegion ?? setInternalRegion;

  const [renderMode, setRenderMode] = useState<BodyRenderMode>("combined");
  const [preset, setPreset] = useState<CameraPreset>("iso");
  const [showGrid, setShowGrid] = useState(true);
  const [showLandmarks, setShowLandmarks] = useState(true);
  const [showAlignment, setShowAlignment] = useState(true);

  return (
    <div className="bio-card overflow-hidden">
      {/* 3D Viewport Toolbar */}
      <div className="px-3 py-2 border-b border-[#1E2D47] bg-[#0B1323] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {(["combined", "skeleton", "muscular"] as BodyRenderMode[]).map((m) => (
            <button
              key={m}
              onClick={() => setRenderMode(m)}
              className={`px-2 py-1 rounded text-[11px] font-medium capitalize ${
                renderMode === m
                  ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
                  : "text-slate-400 hover:text-white bg-slate-900"
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {(["iso", "front", "back", "side"] as CameraPreset[]).map((p) => (
            <button
              key={p}
              onClick={() => setPreset(p)}
              className={`px-2 py-1 rounded text-[11px] uppercase font-mono ${
                preset === p
                  ? "bg-teal-500/20 text-teal-300 border border-teal-500/40"
                  : "text-slate-400 hover:text-white bg-slate-900"
              }`}
            >
              {p}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-[11px]">
          <label className="flex items-center gap-1 text-slate-300 cursor-pointer">
            <input type="checkbox" checked={showGrid} onChange={(e) => setShowGrid(e.target.checked)} />
            Grid
          </label>
          <label className="flex items-center gap-1 text-slate-300 cursor-pointer">
            <input type="checkbox" checked={showLandmarks} onChange={(e) => setShowLandmarks(e.target.checked)} />
            Landmarks
          </label>
          <label className="flex items-center gap-1 text-slate-300 cursor-pointer">
            <input type="checkbox" checked={showAlignment} onChange={(e) => setShowAlignment(e.target.checked)} />
            Plumb Line
          </label>
          <span
            className={`px-2 py-0.5 rounded text-[10px] font-mono ${
              livePose ? "bio-badge-sim" : "bg-slate-800 text-slate-300"
            }`}
          >
            {livePose ? "STREAM POSE (SIM)" : `KINEMATIC PREVIEW (${mode.toUpperCase()})`}
          </span>
        </div>
      </div>

      {/* WebGL Canvas */}
      <div style={{ height: `${height}px` }} className="w-full bg-[#050A14]">
        <Canvas shadows camera={{ position: [1.8, 1.35, 2.2], fov: 45 }}>
          <color attach="background" args={["#050A14"]} />
          <ambientLight intensity={0.55} />
          <directionalLight position={[3, 5, 4]} intensity={1.2} castShadow />
          <directionalLight position={[-3, 2, -3]} intensity={0.45} color="#22D3EE" />
          <CameraRig preset={preset} />
          <OrbitControls target={[0, 0.95, 0]} enableDamping />
          {showGrid && (
            <Grid
              args={[8, 8]}
              cellSize={0.25}
              cellThickness={0.6}
              cellColor="#13223A"
              sectionSize={1}
              sectionThickness={1}
              sectionColor="#1E3A5F"
              fadeDistance={8}
            />
          )}
          <ArticulatedHuman
            livePose={livePose}
            fallbackMode={mode}
            animateFallback={animate}
            renderMode={renderMode}
            selectedRegion={activeRegion}
            onSelectRegion={setRegion}
            showLandmarks={showLandmarks}
            showAlignmentLines={showAlignment}
          />
        </Canvas>
      </div>
    </div>
  );
}
