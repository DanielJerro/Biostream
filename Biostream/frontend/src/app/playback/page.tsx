"use client";

import React, { useEffect, useState } from "react";
import { Pause, Play, PlayCircle, RotateCcw, SkipForward } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { WaveformCanvas } from "@/components/charts/WaveformCanvas";
import { HumanBody3D } from "@/components/three/HumanBody3D";

interface SessionSummary {
  id: string;
  session_code: string;
  assessment_mode: string;
  duration_sec: number;
  subject_code: string;
}

interface PlaybackWindow {
  channel_labels: string[];
  units: string;
  timestamps_sec: number[];
  data: number[][];
}

export default function SignalPlaybackPage() {
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [startSec, setStartSec] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [eegWin, setEegWin] = useState<PlaybackWindow | null>(null);
  const [emgWin, setEmgWin] = useState<PlaybackWindow | null>(null);
  const [motionWin, setMotionWin] = useState<PlaybackWindow | null>(null);
  const [cursorFrac, setCursorFrac] = useState(0);

  useEffect(() => {
    apiFetch<SessionSummary[]>("/api/sessions")
      .then((list) => {
        setSessions(list);
        const params = new URLSearchParams(window.location.search);
        const qId = params.get("session");
        setSelectedId(qId || list[0]?.id || "");
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    const loadStreams = async () => {
      const fetchMod = async (mod: string) => {
        try {
          return await apiFetch<PlaybackWindow>(
            `/api/sessions/${selectedId}/playback?stream_key=${mod}&start_sec=${startSec}&duration_sec=10`
          );
        } catch {
          return null;
        }
      };
      const [e, m, mo] = await Promise.all([fetchMod("eeg"), fetchMod("emg"), fetchMod("motion_capture")]);
      setEegWin(e);
      setEmgWin(m);
      setMotionWin(mo);
    };
    loadStreams();
  }, [selectedId, startSec]);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setCursorFrac((f) => (f >= 1 ? 0 : +(f + 0.02 * speed).toFixed(3)));
    }, 100);
    return () => clearInterval(id);
  }, [playing, speed]);

  // Extract 18x3 pose frame at current cursorFrac
  let poseFrame: number[][] | null = null;
  if (motionWin && motionWin.data.length >= 54 && motionWin.data[0].length > 0) {
    const idx = Math.min(
      motionWin.data[0].length - 1,
      Math.floor(cursorFrac * (motionWin.data[0].length - 1))
    );
    poseFrame = Array.from({ length: 18 }, (_, j) => [
      motionWin.data[j * 3][idx],
      motionWin.data[j * 3 + 1][idx],
      motionWin.data[j * 3 + 2][idx],
    ]);
  }

  const ts = eegWin?.timestamps_sec || emgWin?.timestamps_sec || [];
  const cursorSec = ts.length > 1 ? ts[0] + cursorFrac * (ts[ts.length - 1] - ts[0]) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#1E293B] flex items-center gap-2">
            <PlayCircle className="w-5 h-5 text-[#0284C7]" /> Synchronized Session Playback
          </h1>
          <p className="text-xs text-slate-600">
            Replay recorded HDF5 biosignals and 3D human motion frame-by-frame on a shared timeline.
          </p>
        </div>

        <select
          value={selectedId}
          onChange={(e) => {
            setSelectedId(e.target.value);
            setStartSec(0);
          }}
          className="bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-[#1E293B]"
        >
          {sessions.length === 0 && <option value="">No saved sessions yet</option>}
          {sessions.map((s) => (
            <option key={s.id} value={s.id}>
              {s.session_code} · {s.subject_code} ({s.duration_sec}s)
            </option>
          ))}
        </select>
      </div>

      {/* Transport Bar */}
      <div className="bio-card p-3 flex flex-wrap items-center gap-4 text-xs">
        <button
          onClick={() => setPlaying(!playing)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0284C7] text-white font-semibold"
        >
          {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          {playing ? "Pause" : "Play"}
        </button>
        <button
          onClick={() => {
            setPlaying(false);
            setCursorFrac(0);
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 border border-slate-300"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset
        </button>
        <button
          onClick={() => setStartSec((s) => s + 5)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 border border-slate-300"
        >
          <SkipForward className="w-3.5 h-3.5" /> +5s Window
        </button>
        <select
          value={speed}
          onChange={(e) => setSpeed(Number(e.target.value))}
          className="bg-slate-50 border border-slate-300 rounded px-2 py-1 font-mono"
        >
          <option value={0.5}>0.5x</option>
          <option value={1}>1.0x</option>
          <option value={2}>2.0x</option>
        </select>
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={cursorFrac}
          onChange={(e) => setCursorFrac(parseFloat(e.target.value))}
          className="flex-1 min-w-[160px]"
        />
        <span className="font-mono text-[#B45309]">{cursorSec !== null ? `${cursorSec.toFixed(2)}s` : "0.00s"}</span>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 space-y-3">
          <div className="bio-card p-3">
            <WaveformCanvas
              title="Recorded EEG Channels"
              channels={eegWin?.data || []}
              channelLabels={eegWin?.channel_labels || ["EEG"]}
              units={eegWin?.units || "uV"}
              timestamps={eegWin?.timestamps_sec}
              cursorSec={cursorSec}
              height={220}
            />
          </div>
          <div className="bio-card p-3">
            <WaveformCanvas
              title="Recorded EMG Channels"
              channels={emgWin?.data || []}
              channelLabels={emgWin?.channel_labels || ["EMG"]}
              units={emgWin?.units || "uV"}
              timestamps={emgWin?.timestamps_sec}
              cursorSec={cursorSec}
              height={180}
            />
          </div>
        </div>
        <div>
          <HumanBody3D livePose={poseFrame} animate={false} height={440} />
        </div>
      </div>
    </div>
  );
}
