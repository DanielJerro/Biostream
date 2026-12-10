"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Grid, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";

export const ANATOMICAL_REGIONS = [
  "Head", "Neck", "Shoulder", "Upper Arm", "Elbow", "Forearm", "Wrist",
  "Spine", "Pelvis", "Hip", "Thigh", "Knee", "Lower Leg", "Ankle", "Foot",
] as const;

export const BLENDER_MOVES = [
  "Stand",
  "Walk",
  "Run",
  "Sit",
  "Jump",
  "Turn",
  "Eat",
  "Comb",
  "Toilet",
] as const;

export type BlenderMove = (typeof BLENDER_MOVES)[number];
export type BodyRenderMode = "combined" | "skeleton" | "muscular";
export type CameraPreset = "iso" | "front" | "back" | "side";

const MODE_TO_MOVE: Record<"walking" | "standing" | "sitting", BlenderMove> = {
  walking: "Walk",
  standing: "Stand",
  sitting: "Sit",
};

const SKELETON_MATERIALS = new Set(["VC_Bone", "VC_Cartilage"]);
const MUSCULAR_MATERIALS = new Set([
  "Muscle_Red",
  "Tendon_Red",
  "VC_Tendon",
  "Hand_White",
  "VC_Bone",
  "VC_Cartilage",
]);

let cachedGltfPromise: Promise<GLTF> | null = null;

function loadAnatomyGLTF(): Promise<GLTF> {
  if (!cachedGltfPromise) {
    cachedGltfPromise = new Promise<GLTF>((resolve, reject) => {
      const draco = new DRACOLoader();
      draco.setDecoderPath("/draco/");
      const loader = new GLTFLoader();
      loader.setDRACOLoader(draco);
      loader.load(
        "/models/anatomy_web.glb",
        (gltf) => {
          resolve(gltf);
        },
        undefined,
        (err) => {
          cachedGltfPromise = null;
          reject(err);
        }
      );
    });
  }
  return cachedGltfPromise;
}

function inferRegionFromName(rawName: string): string {
  const n = rawName.toLowerCase();
  if (/femur|quadriceps|vastus|rectus femoris|hamstring|biceps femoris|semitendinosus|semimembranosus|sartorius|adductor|gracilis|thigh/.test(n)) return "Thigh";
  if (/patella|knee|meniscus|cruciate|poplite/.test(n)) return "Knee";
  if (/tibia|fibula|gastrocnemius|soleus|tibialis|peroneus|fibularis|achilles|calcaneal/.test(n)) return "Lower Leg";
  if (/talus|calcaneus|malleolus|ankle|tarsal/.test(n)) return "Ankle";
  if (/metatarsal|toe|halluc|plantar|foot|sesamoid/.test(n)) return "Foot";
  if (/hip|glute|iliac|acetabul|piriformis|psoas/.test(n)) return "Hip";
  if (/pelvis|sacrum|coccyx|pubic|ischium|ilium/.test(n)) return "Pelvis";
  if (/cervical|atlas|axis|neck|trachea|larynx|pharynx|thyroid|hyoid|sternocleido|esoph/.test(n)) return "Neck";
  if (/clavicle|scapula|deltoid|shoulder|acromion|rotator|supraspinatus|infraspinatus/.test(n)) return "Shoulder";
  if (/humerus|biceps brachii|triceps|brachialis|coracobrachialis|upper arm/.test(n)) return "Upper Arm";
  if (/elbow|olecranon|anconeus|cubital/.test(n)) return "Elbow";
  if (/radius|ulna|forearm|brachioradialis|pronator|supinator|flexor carpi|extensor carpi/.test(n)) return "Forearm";
  if (/carpal|metacarpal|wrist|hand|palmar|thenar|thumb|finger|phalanx.*hand/.test(n)) return "Wrist";
  if (/vertebra|spine|thoracic|lumbar|rib|sternum|pectoral|latissimus|trapezius|erector|abdomin|heart|lung|liver|stomach|kidney|gut|pancreas|spleen|diaphragm/.test(n)) return "Spine";
  if (/skull|frontal|parietal|occipital|temporal|mandible|maxilla|zygomatic|nasal|ethmoid|sphenoid|brain|gyrus|cerebell|eye|retina|cornea|tooth|incisor|canine|molar|premolar|masseter|temporalis/.test(n)) return "Head";
  return "Spine";
}

function StudioEnvironment() {
  const { gl, scene } = useThree();
  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.08;
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    return () => {
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}

function CameraRig({
  preset,
  center,
  size,
}: {
  preset: CameraPreset;
  center: THREE.Vector3;
  size: number;
}) {
  const { camera } = useThree();
  useEffect(() => {
    const dist = Math.max(size, 1.2) * 1.45;
    const y = center.y + size * 0.04;
    if (preset === "front") camera.position.set(center.x, y, center.z + dist);
    else if (preset === "back") camera.position.set(center.x, y, center.z - dist);
    else if (preset === "side") camera.position.set(center.x + dist, y, center.z);
    else camera.position.set(center.x + dist * 0.65, y + size * 0.18, center.z + dist * 0.78);
    camera.lookAt(center);
  }, [preset, center, size, camera]);
  return null;
}

function BlenderAnatomyRig({
  activeMove,
  isPlaying,
  renderMode,
  showSkin,
  showOrgans,
  showAlignment,
  onLoadedBounds,
  onSelectRegion,
  onInspectPart,
}: {
  activeMove: BlenderMove;
  isPlaying: boolean;
  renderMode: BodyRenderMode;
  showSkin: boolean;
  showOrgans: boolean;
  showAlignment: boolean;
  onLoadedBounds: (center: THREE.Vector3, size: number) => void;
  onSelectRegion: (region: string) => void;
  onInspectPart: (info: string) => void;
}) {
  const [modelRoot, setModelRoot] = useState<THREE.Object3D | null>(null);
  const [clips, setClips] = useState<THREE.AnimationClip[]>([]);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionRef = useRef<THREE.AnimationAction | null>(null);
  const boundsReportedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    loadAnatomyGLTF()
      .then((gltf) => {
        if (cancelled) return;
        const cloned = SkeletonUtils.clone(gltf.scene);
        cloned.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;
          mesh.frustumCulled = false;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const mat of mats) {
            if (!mat) continue;
            if (mat.name === "Skin_Ghost" || mat.name === "VC_EyeGlass" || mat.transparent) {
              mat.transparent = true;
              mat.depthWrite = false;
              mesh.renderOrder = 10;
            }
          }
        });

        if (!boundsReportedRef.current) {
          const box = new THREE.Box3().setFromObject(cloned);
          const center = new THREE.Vector3();
          const sizeVec = new THREE.Vector3();
          box.getCenter(center);
          box.getSize(sizeVec);
          const maxDim = Math.max(sizeVec.x, sizeVec.y, sizeVec.z, 1.2);
          boundsReportedRef.current = true;
          onLoadedBounds(center, maxDim);
        }

        const mixer = new THREE.AnimationMixer(cloned);
        mixerRef.current = mixer;
        setClips(gltf.animations || []);
        setModelRoot(cloned);
      })
      .catch((err) => {
        if (!cancelled) {
          onInspectPart(`Failed to load 3D Blender model: ${err?.message || "Unknown error"}`);
        }
      });

    return () => {
      cancelled = true;
      mixerRef.current?.stopAllAction();
      mixerRef.current = null;
    };
  }, [onLoadedBounds, onInspectPart]);

  // Switch Blender animation move
  useEffect(() => {
    const mixer = mixerRef.current;
    if (!mixer || clips.length === 0) return;

    const clip =
      clips.find((c) => c.name.toLowerCase() === activeMove.toLowerCase()) || clips[0];
    if (!clip) return;

    if (actionRef.current) {
      actionRef.current.fadeOut(0.18);
    }
    const nextAction = mixer.clipAction(clip);
    nextAction.reset().fadeIn(0.18).play();
    nextAction.paused = !isPlaying;
    actionRef.current = nextAction;
  }, [activeMove, clips, isPlaying]);

  useEffect(() => {
    if (actionRef.current) {
      actionRef.current.paused = !isPlaying;
    }
  }, [isPlaying]);

  // Toggle visibility according to renderMode & layer flags
  useEffect(() => {
    if (!modelRoot) return;
    modelRoot.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const matName = mats[0]?.name || "";

      if (matName === "Skin_Ghost") {
        mesh.visible = renderMode === "combined" && showSkin;
        return;
      }
      if (renderMode === "skeleton") {
        mesh.visible = SKELETON_MATERIALS.has(matName);
        return;
      }
      if (renderMode === "muscular") {
        mesh.visible = MUSCULAR_MATERIALS.has(matName);
        return;
      }
      // combined mode
      if (!showOrgans && !SKELETON_MATERIALS.has(matName) && !MUSCULAR_MATERIALS.has(matName)) {
        mesh.visible = false;
        return;
      }
      mesh.visible = true;
    });
  }, [modelRoot, renderMode, showSkin, showOrgans]);

  useFrame((_, delta) => {
    if (mixerRef.current && isPlaying) {
      mixerRef.current.update(delta);
    }
  });

  const plumbArray = useMemo(() => new Float32Array([0, 0, 0, 0, 1.85, 0]), []);

  return (
    <group>
      {modelRoot && (
        <primitive
          object={modelRoot}
          onClick={(e: { stopPropagation: () => void; object: THREE.Object3D }) => {
            e.stopPropagation();
            const mesh = e.object as THREE.Mesh;
            if (!mesh.isMesh) return;
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            if (mats[0]?.name === "Skin_Ghost") return;
            const partName = (mesh.parent?.name || mesh.name || "Structure").replace(/_/g, " ");
            const matName = mats[0]?.name || "Standard";
            const inferred = inferRegionFromName(partName);
            onSelectRegion(inferred);
            onInspectPart(`${partName} (${matName}) · Region: ${inferred}`);
          }}
        />
      )}

      {showAlignment && (
        <line>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" count={2} array={plumbArray} itemSize={3} />
          </bufferGeometry>
          <lineBasicMaterial color="#0284C7" />
        </line>
      )}
    </group>
  );
}

export function HumanBody3D({
  livePose = null,
  mode = "walking",
  move,
  animate = true,
  height = 460,
  selectedRegion,
  onSelectRegion,
}: {
  livePose?: number[][] | null;
  mode?: "walking" | "standing" | "sitting";
  move?: BlenderMove;
  animate?: boolean;
  height?: number;
  selectedRegion?: string;
  onSelectRegion?: (region: string) => void;
}) {
  const [internalRegion, setInternalRegion] = useState<string>("Knee");
  const activeRegion = selectedRegion ?? internalRegion;
  const setRegion = onSelectRegion ?? setInternalRegion;

  const [selectedMove, setSelectedMove] = useState<BlenderMove>(move ?? MODE_TO_MOVE[mode]);
  const [isPlaying, setIsPlaying] = useState<boolean>(animate);
  const [renderMode, setRenderMode] = useState<BodyRenderMode>("combined");
  const [preset, setPreset] = useState<CameraPreset>("iso");
  const [showGrid, setShowGrid] = useState(true);
  const [showSkin, setShowSkin] = useState(true);
  const [showOrgans, setShowOrgans] = useState(true);
  const [showAlignment, setShowAlignment] = useState(true);
  const [modelCenter, setModelCenter] = useState<THREE.Vector3>(() => new THREE.Vector3(0, 0.88, 0));
  const [modelSize, setModelSize] = useState<number>(1.8);
  const [isModelReady, setIsModelReady] = useState(false);
  const [inspectedPart, setInspectedPart] = useState<string>(
    "Click any anatomical structure on the 3D Blender model to inspect"
  );

  useEffect(() => {
    setSelectedMove(move ?? MODE_TO_MOVE[mode]);
  }, [mode, move]);

  useEffect(() => {
    setIsPlaying(animate);
  }, [animate]);

  const handleLoadedBounds = useMemo(
    () => (center: THREE.Vector3, size: number) => {
      setModelCenter(center);
      setModelSize(size);
      setIsModelReady(true);
    },
    []
  );

  return (
    <div className="bio-card overflow-hidden">
      {/* 3D Viewport Toolbar */}
      <div className="px-3.5 py-2.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(["combined", "skeleton", "muscular"] as BodyRenderMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setRenderMode(m)}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold capitalize transition ${
                renderMode === m
                  ? "bg-[#0284C7] text-white shadow-sm"
                  : "bg-white text-slate-700 border border-slate-300 hover:border-[#0284C7]"
              }`}
            >
              {m}
            </button>
          ))}

          <div className="h-4 w-px bg-slate-300 mx-1" />

          <label className="text-[11px] font-semibold text-slate-600" htmlFor="blender-move-select">
            Move:
          </label>
          <select
            id="blender-move-select"
            value={selectedMove}
            onChange={(e) => setSelectedMove(e.target.value as BlenderMove)}
            className="px-2 py-1 rounded-md text-xs font-semibold bg-white text-[#1E293B] border border-slate-300 focus:outline-none focus:border-[#0284C7]"
          >
            {BLENDER_MOVES.map((mv) => (
              <option key={mv} value={mv}>
                {mv}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="px-2.5 py-1 rounded-md text-xs font-semibold bg-white text-[#0284C7] border border-[#0284C7]/40 hover:bg-sky-50"
          >
            {isPlaying ? "Pause" : "Play"}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(["iso", "front", "back", "side"] as CameraPreset[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPreset(p)}
              className={`px-2 py-1 rounded-md text-[11px] uppercase font-semibold transition ${
                preset === p
                  ? "bg-[#0D9488] text-white"
                  : "bg-white text-slate-600 border border-slate-300 hover:border-[#0D9488]"
              }`}
            >
              {p}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-700">
          <label className="flex items-center gap-1 cursor-pointer">
            <input
              type="checkbox"
              className="accent-[#0284C7]"
              checked={showSkin}
              onChange={(e) => setShowSkin(e.target.checked)}
            />
            Skin
          </label>
          <label className="flex items-center gap-1 cursor-pointer">
            <input
              type="checkbox"
              className="accent-[#0284C7]"
              checked={showOrgans}
              onChange={(e) => setShowOrgans(e.target.checked)}
            />
            Organs
          </label>
          <label className="flex items-center gap-1 cursor-pointer">
            <input
              type="checkbox"
              className="accent-[#0284C7]"
              checked={showGrid}
              onChange={(e) => setShowGrid(e.target.checked)}
            />
            Grid
          </label>
          <label className="flex items-center gap-1 cursor-pointer">
            <input
              type="checkbox"
              className="accent-[#0284C7]"
              checked={showAlignment}
              onChange={(e) => setShowAlignment(e.target.checked)}
            />
            Plumb
          </label>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
              livePose ? "bio-badge-sim" : "bio-badge-live"
            }`}
          >
            {livePose ? `LIVE POSE · ${selectedMove.toUpperCase()}` : `BLENDER 3D · ${selectedMove.toUpperCase()}`}
          </span>
        </div>
      </div>

      {/* WebGL Canvas */}
      <div style={{ height: `${height}px` }} className="relative w-full bg-[#F1F5F9]">
        {!isModelReady && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#F8FAFC]/90 text-slate-700 text-xs gap-2">
            <div className="w-7 h-7 rounded-full border-2 border-slate-300 border-t-[#0284C7] animate-spin" />
            <span className="font-medium">Loading 3D Blender Anatomy Model (Draco GLB)...</span>
          </div>
        )}

        <Canvas camera={{ position: [1.4, 1.2, 2.0], fov: 42 }}>
          <color attach="background" args={["#F1F5F9"]} />
          <StudioEnvironment />
          <ambientLight intensity={0.4} />
          <directionalLight position={[2.5, 4, 3]} intensity={1.35} />
          <directionalLight position={[-2.5, 2.5, -3]} intensity={0.6} color="#bae6fd" />
          <CameraRig preset={preset} center={modelCenter} size={modelSize} />
          <OrbitControls target={[modelCenter.x, modelCenter.y, modelCenter.z]} enableDamping />
          {showGrid && (
            <Grid
              args={[8, 8]}
              cellSize={0.25}
              cellThickness={0.6}
              cellColor="#CBD5E1"
              sectionSize={1}
              sectionThickness={1}
              sectionColor="#94A3B8"
              fadeDistance={8}
            />
          )}
          <BlenderAnatomyRig
            activeMove={selectedMove}
            isPlaying={isPlaying}
            renderMode={renderMode}
            showSkin={showSkin}
            showOrgans={showOrgans}
            showAlignment={showAlignment}
            onLoadedBounds={handleLoadedBounds}
            onSelectRegion={setRegion}
            onInspectPart={setInspectedPart}
          />
        </Canvas>
      </div>

      {/* Part Inspector Bar */}
      <div className="px-3.5 py-2 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-[#1E293B] font-medium">{inspectedPart}</span>
        <span className="text-[#0284C7] font-semibold">Selected Region: {activeRegion}</span>
      </div>
    </div>
  );
}
