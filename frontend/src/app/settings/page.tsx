"use client";

import React, { useEffect, useState } from "react";
import { Settings, Shield } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useBiostream } from "@/context/BiostreamContext";

interface AuditRow {
  id: number;
  username: string;
  action: string;
  resource_type: string;
  resource_id: string;
  created_at: string;
}

export default function SettingsPage() {
  const { user } = useBiostream();
  const [retentionDays, setRetentionDays] = useState(365);
  const [lineFreq, setLineFreq] = useState(50);
  const [audits, setAudits] = useState<AuditRow[]>([]);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    apiFetch<AuditRow[]>("/api/auth/audit-logs?limit=20")
      .then(setAudits)
      .catch(() => {});
  }, []);

  const savePrefs = () => {
    localStorage.setItem("biostream_settings", JSON.stringify({ retentionDays, lineFreq }));
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <Settings className="w-5 h-5 text-cyan-400" /> Application Settings &amp; Security Audit
        </h1>
        <p className="text-xs text-slate-400">
          Data retention configuration, regional powerline notch defaults, RBAC session status, and security audit trail.
        </p>
      </div>

      <div className="bio-card p-5 space-y-4 text-xs">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-slate-400 mb-1">Data Retention Policy (Days)</label>
            <input
              type="number"
              value={retentionDays}
              onChange={(e) => setRetentionDays(Number(e.target.value))}
              className="w-full bg-[#08101F] border border-[#1E2D47] rounded-lg px-3 py-2 text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Default Mains Notch Frequency</label>
            <select
              value={lineFreq}
              onChange={(e) => setLineFreq(Number(e.target.value))}
              className="w-full bg-[#08101F] border border-[#1E2D47] rounded-lg px-3 py-2 text-white"
            >
              <option value={50}>50 Hz (India / EMEA)</option>
              <option value={60}>60 Hz (Americas)</option>
            </select>
          </div>
        </div>
        <button onClick={savePrefs} className="px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold">
          {saved ? "Preferences Saved" : "Save Application Preferences"}
        </button>
      </div>

      <div className="bio-card p-4 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-white flex items-center gap-1.5">
            <Shield className="w-4 h-4 text-teal-400" /> Security Audit Log
          </span>
          <span className="font-mono text-slate-400">Signed in as: {user?.username} ({user?.role})</span>
        </div>

        {audits.length > 0 ? (
          <div className="max-h-64 overflow-y-auto">
            <table className="w-full text-xs font-mono text-left">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-1.5">Timestamp</th>
                  <th>User</th>
                  <th>Action</th>
                  <th>Resource</th>
                </tr>
              </thead>
              <tbody>
                {audits.map((a) => (
                  <tr key={a.id} className="border-b border-slate-900">
                    <td className="py-1.5 text-slate-400">{a.created_at}</td>
                    <td className="text-cyan-300">{a.username || "system"}</td>
                    <td>{a.action}</td>
                    <td className="text-slate-300">{a.resource_type}:{a.resource_id}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-xs text-slate-500">
            Audit log inspection requires Administrator privileges.
          </div>
        )}
      </div>
    </div>
  );
}
