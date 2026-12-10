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
        <h1 className="text-xl font-bold text-[#1E293B] flex items-center gap-2">
          <Video className="w-5 h-5 text-[#DC2626]" /> Multimodal Session Recorder
        </h1>
        <p className="text-xs text-slate-600">
          Non-destructive raw HDF5 capture preserving original device timestamps and normalized session timelines.
        </p>
      </div>

      {!demoConnected && connectedDevices.length === 0 && (
        <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-between text-xs text-[#B45309]">
          <span>No devices are currently streaming. Connect hardware or activate Demo Mode before recording.</span>
          <button onClick={connectAllDemo} className="px-3 py-1.5 rounded bg-[#D97706] text-white font-semibold">
            Connect Demo Streams
          </button>
        </div>
      )}

      <div className="bio-card p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block text-slate-600 mb-1">Research Subject</label>
            <select
              disabled={recording.state !== "idle"}
              value={subjectId}
              onChange={(e) => setSubjectId(Number(e.target.value))}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-[#1E293B]"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.subject_code} ({s.pseudonym})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-slate-600 mb-1">Research Project</label>
            <select
              disabled={recording.state !== "idle"}
              value={projectId}
              onChange={(e) => setProjectId(Number(e.target.value))}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-[#1E293B]"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-slate-600 mb-1">Assessment Mode</label>
            <select
              disabled={recording.state !== "idle"}
              value={mode}
              onChange={(e) => setMode(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-[#1E293B]"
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
          <label className="block text-slate-600 mb-1">Session Notes</label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Protocol remarks, calibration check, electrode impedance notes..."
            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-[#1E293B]"
          />
        </div>

        {/* Live Recording Status */}
        <div className="grid grid-cols-3 gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200 font-mono text-xs">
          <div>
            <span className="text-slate-600 block text-[10px]">STATE</span>
            <span className={recording.state === "recording" ? "text-[#DC2626] font-bold" : "text-[#0284C7] font-bold"}>
              {recording.state.toUpperCase()}
            </span>
          </div>
          <div>
            <span className="text-slate-600 block text-[10px]">DURATION</span>
            <span className="text-[#1E293B] font-bold">{recording.duration_sec.toFixed(1)} s</span>
          </div>
          <div>
            <span className="text-slate-600 block text-[10px]">SAMPLES CAPTURED</span>
            <span className="text-[#0D9488] font-bold">{recording.sample_count.toLocaleString()}</span>
          </div>
        </div>

        {/* Transport Controls */}
        <div className="flex flex-wrap items-center gap-3">
          {recording.state === "idle" && (
            <button
              onClick={startRec}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#DC2626] text-white text-xs font-semibold hover:bg-[#DC2626]"
            >
              <Video className="w-4 h-4" /> Start Recording
            </button>
          )}
          {recording.state === "recording" && (
            <button
              onClick={pauseRec}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D97706] text-white text-xs font-semibold"
            >
              <Pause className="w-4 h-4" /> Pause
            </button>
          )}
          {recording.state === "paused" && (
            <button
              onClick={resumeRec}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0D9488] text-white text-xs font-semibold"
            >
              <Play className="w-4 h-4" /> Resume
            </button>
          )}
          {recording.state !== "idle" && (
            <>
              <button
                onClick={() => stopRec(false)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0284C7] text-white text-xs font-semibold"
              >
                <Save className="w-4 h-4" /> Stop &amp; Save Session
              </button>
              {!confirmDiscard ? (
                <button
                  onClick={() => setConfirmDiscard(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-100 border border-slate-300 text-[#DC2626] text-xs"
                >
                  <Trash2 className="w-4 h-4" /> Discard
                </button>
              ) : (
                <button
                  onClick={() => stopRec(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#DC2626] text-white text-xs font-semibold"
                >
                  <Square className="w-4 h-4" /> Confirm Discard Session
                </button>
              )}
            </>
          )}
        </div>

        {resultMsg && (
          <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 text-xs text-[#0D9488]">
            {resultMsg}
          </div>
        )}
      </div>

      {/* Connected Streams Included */}
      <div className="bio-card p-4">
        <div className="text-xs font-semibold text-[#1E293B] mb-2">
          Active Acquisition Streams ({connectedDevices.length})
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs font-mono">
          {connectedDevices.map((d) => (
            <div key={d.id} className="p-2 rounded bg-slate-50 border border-slate-200 flex justify-between">
              <span className="text-[#0284C7]">{d.category.toUpperCase()}</span>
              <span className="text-slate-700">{d.channel_count} ch @ {d.sampling_rate_hz} Hz</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
