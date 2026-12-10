"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Database, Download, FileSpreadsheet } from "lucide-react";
import { apiFetch, downloadWithAuth } from "@/lib/api";

interface SessionRow {
  id: string;
  session_code: string;
  subject_code: string;
  pseudonym: string;
  project_code: string;
  assessment_mode: string;
  status: string;
  duration_sec: number;
  started_at: string;
  is_simulated: number;
}

export default function DataExplorerPage() {
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [modeFilter, setModeFilter] = useState("");
  const [statusText, setStatusText] = useState<string | null>(null);

  const loadSessions = async () => {
    const q = modeFilter ? `?assessment_mode=${encodeURIComponent(modeFilter)}` : "";
    const rows = await apiFetch<SessionRow[]>(`/api/sessions${q}`);
    setSessions(rows);
  };

  useEffect(() => {
    loadSessions().catch(() => {});
  }, [modeFilter]);

  const handleExport = async (sessionId: string, code: string, streamKey: string, fmt: "csv" | "edf") => {
    try {
      setStatusText(`Preparing ${fmt.toUpperCase()} export for ${code}...`);
      await downloadWithAuth(
        `/api/reports/export/${sessionId}?stream_key=${streamKey}&fmt=${fmt}`,
        `${code}_${streamKey}.${fmt}`
      );
      setStatusText(`Exported ${code}_${streamKey}.${fmt}`);
    } catch (e) {
      setStatusText(e instanceof Error ? e.message : "Export failed");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Database className="w-5 h-5 text-cyan-400" /> Unified Data Explorer &amp; Export
          </h1>
          <p className="text-xs text-slate-400">
            Browse recorded HDF5 sessions, inspect metadata, and export timestamped CSV or standard EDF+ EEG files.
          </p>
        </div>

        <select
          value={modeFilter}
          onChange={(e) => setModeFilter(e.target.value)}
          className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200"
        >
          <option value="">All Assessment Modes</option>
          <option value="multimodal">Multimodal</option>
          <option value="walking">Walking</option>
          <option value="standing">Standing</option>
          <option value="sitting">Sitting</option>
        </select>
      </div>

      {statusText && (
        <div className="p-2.5 rounded-lg bg-cyan-500/10 border border-cyan-500/30 text-xs text-cyan-300">
          {statusText}
        </div>
      )}

      <div className="bio-card p-4 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="text-slate-400 border-b border-slate-800">
            <tr>
              <th className="py-2">Session Code</th>
              <th>Subject</th>
              <th>Project</th>
              <th>Mode</th>
              <th>Duration</th>
              <th>Origin</th>
              <th>Actions &amp; Export</th>
            </tr>
          </thead>
          <tbody>
            {sessions.map((s) => (
              <tr key={s.id} className="border-b border-slate-900">
                <td className="py-2.5 font-mono text-cyan-300 font-semibold">{s.session_code}</td>
                <td className="font-mono">{s.subject_code}</td>
                <td className="font-mono">{s.project_code}</td>
                <td className="capitalize">{s.assessment_mode}</td>
                <td className="font-mono">{s.duration_sec}s</td>
                <td>
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${s.is_simulated ? "bio-badge-sim" : "bio-badge-live"}`}>
                    {s.is_simulated ? "DEMO" : "HARDWARE"}
                  </span>
                </td>
                <td className="flex flex-wrap items-center gap-1.5 py-2">
                  <Link
                    href={`/playback?session=${s.id}`}
                    className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
                  >
                    Playback
                  </Link>
                  <button
                    onClick={() => handleExport(s.id, s.session_code, "eeg", "csv")}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-cyan-500/15 border border-cyan-500/30 text-cyan-300"
                  >
                    <FileSpreadsheet className="w-3 h-3" /> EEG CSV
                  </button>
                  <button
                    onClick={() => handleExport(s.id, s.session_code, "eeg", "edf")}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-teal-500/15 border border-teal-500/30 text-teal-300"
                  >
                    <Download className="w-3 h-3" /> EEG EDF+
                  </button>
                </td>
              </tr>
            ))}
            {sessions.length === 0 && (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate-500">
                  No recorded sessions found. Record a session first in Session Recorder.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
