"use client";

import React, { useEffect, useState } from "react";
import { Pause, Play, Save, Square, Trash2, Video } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useBiostream } from "@/context/BiostreamContext";

interface SubjectItem {
  id: number;
  subject_code: string;
  pseudonym: string;
}

interface ProjectItem {
  id: number;
  code: string;
  title: string;
}

export default function SessionRecorderPage() {
  const { recording, refreshRecording, devices, demoConnected, connectAllDemo } = useBiostream();
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [subjectId, setSubjectId] = useState<number>(1);
  const [projectId, setProjectId] = useState<number>(1);
  const [mode, setMode] = useState<string>("walking");
  const [notes, setNotes] = useState<string>("");
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  useEffect(() => {
    Promise.all([
      apiFetch<SubjectItem[]>("/api/subjects"),
      apiFetch<ProjectItem[]>("/api/projects"),
    ])
      .then(([subs, projs]) => {
        setSubjects(subs);
        setProjects(projs);
        if (subs[0]) setSubjectId(subs[0].id);
        if (projs[0]) setProjectId(projs[0].id);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const id = setInterval(refreshRecording, 1000);
    return () => clearInterval(id);
  }, [refreshRecording]);

  const startRec = async () => {
    setResultMsg(null);
    const res = await apiFetch<{ session_code: string }>("/api/sessions/recording/start", {
      method: "POST",
      body: JSON.stringify({ subject_id: subjectId, project_id: projectId, assessment_mode: mode, notes }),
    });
    setResultMsg(`Started recording session ${res.session_code}`);
    await refreshRecording();
  };

  const pauseRec = async () => {
    await apiFetch("/api/sessions/recording/pause", { method: "POST" });
    await refreshRecording();
  };

  const resumeRec = async () => {
    await apiFetch("/api/sessions/recording/resume", { method: "POST" });
    await refreshRecording();
  };

  const stopRec = async (discard: boolean) => {
    const res = await apiFetch<{ session_code: string; status: string; sample_count: number }>(
      "/api/sessions/recording/stop",
      {
        method: "POST",
        body: JSON.stringify({ discard }),
      }
    );
    setConfirmDiscard(false);
    setResultMsg(
      discard
        ? `Session ${res.session_code} discarded.`
        : `Saved ${res.session_code} to HDF5 archive (${res.sample_count} samples).`
    );
    await refreshRecording();
  };

  const connectedDevices = devices.filter((d) => d.status.startsWith("connected"));

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <Video className="w-5 h-5 text-rose-400" /> Multimodal Session Recorder
        </h1>
        <p className="text-xs text-slate-400">
          Non-destructive raw HDF5 capture preserving original device timestamps and normalized session timelines.
        </p>
      </div>

      {!demoConnected && connectedDevices.length === 0 && (
        <div className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-between text-xs text-amber-200">
          <span>No devices are currently streaming. Connect hardware or activate Demo Mode before recording.</span>
          <button onClick={connectAllDemo} className="px-3 py-1.5 rounded bg-amber-400 text-slate-950 font-semibold">
            Connect Demo Streams
          </button>
        </div>
      )}

      <div className="bio-card p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block text-slate-400 mb-1">Research Subject</label>
            <select
              disabled={recording.state !== "idle"}
              value={subjectId}
              onChange={(e) => setSubjectId(Number(e.target.value))}
              className="w-full bg-[#08101F] border border-[#1E2D47] rounded-lg px-3 py-2 text-white"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.subject_code} ({s.pseudonym})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Research Project</label>
            <select
              disabled={recording.state !== "idle"}
              value={projectId}
              onChange={(e) => setProjectId(Number(e.target.value))}
              className="w-full bg-[#08101F] border border-[#1E2D47] rounded-lg px-3 py-2 text-white"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Assessment Mode</label>
            <select
              disabled={recording.state !== "idle"}
              value={mode}
              onChange={(e) => setMode(e.target.value)}
              className="w-full bg-[#08101F] border border-[#1E2D47] rounded-lg px-3 py-2 text-white"
            >
              <option value="multimodal">Multimodal Integrated</option>
              <option value="walking">Walking / Gait Analysis</option>
              <option value="standing">Standing Posture</option>
              <option value="sitting">Sitting Posture</option>
              <option value="tms_eeg">TMS-EEG Event Protocol</option>
            </select>
          </div>
        </div>

        <div className="text-xs">
          <label className="block text-slate-400 mb-1">Session Notes</label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Protocol remarks, calibration check, electrode impedance notes..."
            className="w-full bg-[#08101F] border border-[#1E2D47] rounded-lg px-3 py-2 text-white"
          />
        </div>

        {/* Live Recording Status */}
        <div className="grid grid-cols-3 gap-3 p-3.5 rounded-lg bg-[#070D1A] border border-[#1A2740] font-mono text-xs">
          <div>
            <span className="text-slate-400 block text-[10px]">STATE</span>
            <span className={recording.state === "recording" ? "text-rose-400 font-bold" : "text-cyan-300 font-bold"}>
              {recording.state.toUpperCase()}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block text-[10px]">DURATION</span>
            <span className="text-white font-bold">{recording.duration_sec.toFixed(1)} s</span>
          </div>
          <div>
            <span className="text-slate-400 block text-[10px]">SAMPLES CAPTURED</span>
            <span className="text-teal-300 font-bold">{recording.sample_count.toLocaleString()}</span>
          </div>
        </div>

        {/* Transport Controls */}
        <div className="flex flex-wrap items-center gap-3">
          {recording.state === "idle" && (
            <button
              onClick={startRec}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-500 text-white text-xs font-semibold hover:bg-rose-400"
            >
              <Video className="w-4 h-4" /> Start Recording
            </button>
          )}
          {recording.state === "recording" && (
            <button
              onClick={pauseRec}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-semibold"
            >
              <Pause className="w-4 h-4" /> Pause
            </button>
          )}
          {recording.state === "paused" && (
            <button
              onClick={resumeRec}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold"
            >
              <Play className="w-4 h-4" /> Resume
            </button>
          )}
          {recording.state !== "idle" && (
            <>
              <button
                onClick={() => stopRec(false)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 text-xs font-semibold"
              >
                <Save className="w-4 h-4" /> Stop &amp; Save Session
              </button>
              {!confirmDiscard ? (
                <button
                  onClick={() => setConfirmDiscard(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-rose-300 text-xs"
                >
                  <Trash2 className="w-4 h-4" /> Discard
                </button>
              ) : (
                <button
                  onClick={() => stopRec(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold"
                >
                  <Square className="w-4 h-4" /> Confirm Discard Session
                </button>
              )}
            </>
          )}
        </div>

        {resultMsg && (
          <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
            {resultMsg}
          </div>
        )}
      </div>

      {/* Connected Streams Included */}
      <div className="bio-card p-4">
        <div className="text-xs font-semibold text-slate-200 mb-2">
          Active Acquisition Streams ({connectedDevices.length})
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs font-mono">
          {connectedDevices.map((d) => (
            <div key={d.id} className="p-2 rounded bg-[#08101F] border border-[#1B2942] flex justify-between">
              <span className="text-cyan-300">{d.category.toUpperCase()}</span>
              <span className="text-slate-300">{d.channel_count} ch @ {d.sampling_rate_hz} Hz</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
