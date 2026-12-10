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
        <h1 className="text-xl font-bold text-[#1E293B] flex items-center gap-2">
          <Settings className="w-5 h-5 text-[#0284C7]" /> Application Settings &amp; Security Audit
        </h1>
        <p className="text-xs text-slate-600">
          Data retention configuration, regional powerline notch defaults, RBAC session status, and security audit trail.
        </p>
      </div>

      <div className="bio-card p-5 space-y-4 text-xs">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-slate-600 mb-1">Data Retention Policy (Days)</label>
            <input
              type="number"
              value={retentionDays}
              onChange={(e) => setRetentionDays(Number(e.target.value))}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-[#1E293B] font-mono"
            />
          </div>
          <div>
            <label className="block text-slate-600 mb-1">Default Mains Notch Frequency</label>
            <select
              value={lineFreq}
              onChange={(e) => setLineFreq(Number(e.target.value))}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-[#1E293B]"
            >
              <option value={50}>50 Hz (India / EMEA)</option>
              <option value={60}>60 Hz (Americas)</option>
            </select>
          </div>
        </div>
        <button onClick={savePrefs} className="px-4 py-2 rounded-lg bg-[#0284C7] text-white font-semibold">
          {saved ? "Preferences Saved" : "Save Application Preferences"}
        </button>
      </div>

      <div className="bio-card p-4 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[#1E293B] flex items-center gap-1.5">
            <Shield className="w-4 h-4 text-[#0D9488]" /> Security Audit Log
          </span>
          <span className="font-mono text-slate-600">Signed in as: {user?.username} ({user?.role})</span>
        </div>

        {audits.length > 0 ? (
          <div className="max-h-64 overflow-y-auto">
            <table className="w-full text-xs font-mono text-left">
              <thead className="text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-1.5">Timestamp</th>
                  <th>User</th>
                  <th>Action</th>
                  <th>Resource</th>
                </tr>
              </thead>
              <tbody>
                {audits.map((a) => (
                  <tr key={a.id} className="border-b border-slate-200">
                    <td className="py-1.5 text-slate-600">{a.created_at}</td>
                    <td className="text-[#0284C7]">{a.username || "system"}</td>
                    <td>{a.action}</td>
                    <td className="text-slate-700">{a.resource_type}:{a.resource_id}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-xs text-slate-600">
            Audit log inspection requires Administrator privileges.
          </div>
        )}
      </div>
    </div>
  );
}
