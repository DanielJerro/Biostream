"use client";

import React, { useEffect, useState } from "react";
import { FlaskConical, Plus } from "lucide-react";
import { apiFetch } from "@/lib/api";

interface ProjectRow {
  id: number;
  code: string;
  title: string;
  objectives: string;
  protocol_summary: string;
  status: string;
  session_count: number;
}

export default function ResearchProjectsPage() {
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [objectives, setObjectives] = useState("");
  const [protocol, setProtocol] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const load = () => apiFetch<ProjectRow[]>("/api/projects").then(setProjects).catch(() => {});
  useEffect(() => {
    load();
  }, []);

  const createProject = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/api/projects", {
        method: "POST",
        body: JSON.stringify({ code, title, objectives, protocol_summary: protocol }),
      });
      setCode("");
      setTitle("");
      setObjectives("");
      setProtocol("");
      setMsg("Research project created.");
      load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Failed to create project");
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <FlaskConical className="w-5 h-5 text-indigo-400" /> Research Projects &amp; Study Protocols
        </h1>
        <p className="text-xs text-slate-400">
          Organize multimodal sessions, assessment protocols, and reproducible analysis configurations by research study.
        </p>
      </div>

      <form onSubmit={createProject} className="bio-card p-4 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs items-end">
        <div>
          <label className="block text-slate-400 mb-1">Project Code</label>
          <input required value={code} onChange={(e) => setCode(e.target.value)} placeholder="SV-REHAB-04" className="w-full bg-[#08101F] border border-[#1E2D47] rounded px-2.5 py-1.5" />
        </div>
        <div>
          <label className="block text-slate-400 mb-1">Project Title</label>
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Post-Stroke Gait Symmetry" className="w-full bg-[#08101F] border border-[#1E2D47] rounded px-2.5 py-1.5" />
        </div>
        <div>
          <label className="block text-slate-400 mb-1">Protocol Summary</label>
          <input value={protocol} onChange={(e) => setProtocol(e.target.value)} placeholder="EEG + EMG + 3D Walking" className="w-full bg-[#08101F] border border-[#1E2D47] rounded px-2.5 py-1.5" />
        </div>
        <button type="submit" className="py-2 px-3 rounded-lg bg-cyan-500 text-slate-950 font-semibold inline-flex items-center justify-center gap-1">
          <Plus className="w-3.5 h-3.5" /> Create Project
        </button>
      </form>

      {msg && <div className="p-2.5 rounded-lg bg-cyan-500/10 border border-cyan-500/30 text-xs text-cyan-300">{msg}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {projects.map((p) => (
          <div key={p.id} className="bio-card p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-cyan-300">{p.code}</span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 text-[10px] uppercase">{p.status}</span>
            </div>
            <h3 className="text-sm font-semibold text-white">{p.title}</h3>
            <p className="text-xs text-slate-400">{p.objectives}</p>
            <div className="p-2 rounded bg-[#08101F] border border-[#1B2942] text-[11px] text-slate-300">
              {p.protocol_summary}
            </div>
            <div className="text-[11px] font-mono text-slate-400 pt-1">Sessions logged: {p.session_count}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
