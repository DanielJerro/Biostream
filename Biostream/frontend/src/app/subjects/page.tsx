"use client";

import React, { useEffect, useState } from "react";
import { Plus, Users } from "lucide-react";
import { apiFetch } from "@/lib/api";

interface SubjectRow {
  id: number;
  subject_code: string;
  pseudonym: string;
  age_years: number | null;
  sex: string | null;
  height_cm: number | null;
  weight_kg: number | null;
  dominant_side: string;
  notes: string;
  session_count: number;
}

export default function SubjectsPage() {
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const [code, setCode] = useState("");
  const [pseudonym, setPseudonym] = useState("");
  const [age, setAge] = useState("29");
  const [height, setHeight] = useState("170");
  const [weight, setWeight] = useState("65");
  const [notes, setNotes] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const load = () => apiFetch<SubjectRow[]>("/api/subjects").then(setSubjects).catch(() => {});
  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/api/subjects", {
        method: "POST",
        body: JSON.stringify({
          subject_code: code,
          pseudonym,
          age_years: age ? Number(age) : null,
          height_cm: height ? Number(height) : null,
          weight_kg: weight ? Number(weight) : null,
          notes,
        }),
      });
      setCode("");
      setPseudonym("");
      setNotes("");
      setMsg("Subject enrolled with pseudonymized identifier.");
      load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Failed to create subject");
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-[#1E293B] flex items-center gap-2">
          <Users className="w-5 h-5 text-[#0284C7]" /> Research Subject Management
        </h1>
        <p className="text-xs text-slate-600">
          Privacy-conscious participant registry using pseudonymized codes (no personal names or PII exposed in URLs).
        </p>
      </div>

      <form onSubmit={handleCreate} className="bio-card p-4 grid grid-cols-1 md:grid-cols-6 gap-3 text-xs items-end">
        <div>
          <label className="block text-slate-600 mb-1">Subject Code</label>
          <input required value={code} onChange={(e) => setCode(e.target.value)} placeholder="SUB-004" className="w-full bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5" />
        </div>
        <div>
          <label className="block text-slate-600 mb-1">Pseudonym</label>
          <input required value={pseudonym} onChange={(e) => setPseudonym(e.target.value)} placeholder="P-DELTA-04" className="w-full bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5" />
        </div>
        <div>
          <label className="block text-slate-600 mb-1">Age (yrs)</label>
          <input type="number" value={age} onChange={(e) => setAge(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5" />
        </div>
        <div>
          <label className="block text-slate-600 mb-1">Height (cm)</label>
          <input type="number" value={height} onChange={(e) => setHeight(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5" />
        </div>
        <div>
          <label className="block text-slate-600 mb-1">Notes</label>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Cohort / dominant side" className="w-full bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5" />
        </div>
        <button type="submit" className="py-2 px-3 rounded-lg bg-[#0284C7] text-white font-semibold inline-flex items-center justify-center gap-1">
          <Plus className="w-3.5 h-3.5" /> Enroll Subject
        </button>
      </form>

      {msg && <div className="p-2.5 rounded-lg bg-sky-50 border border-sky-200 text-xs text-[#0284C7]">{msg}</div>}

      <div className="bio-card p-4 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="text-slate-600 border-b border-slate-200">
            <tr>
              <th className="py-2">Code</th>
              <th>Pseudonym</th>
              <th>Age</th>
              <th>Anthropometry</th>
              <th>Sessions</th>
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            {subjects.map((s) => (
              <tr key={s.id} className="border-b border-slate-200">
                <td className="py-2 font-mono text-[#0284C7] font-semibold">{s.subject_code}</td>
                <td className="font-mono">{s.pseudonym}</td>
                <td>{s.age_years ?? "—"}</td>
                <td className="font-mono text-slate-700">{s.height_cm ?? "—"} cm / {s.weight_kg ?? "—"} kg</td>
                <td className="font-mono">{s.session_count}</td>
                <td className="text-slate-600">{s.notes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
