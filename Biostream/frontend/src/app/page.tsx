"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Brain,
  Cpu,
  Database,
  Eye,
  FileBarChart,
  Footprints,
  HeartPulse,
  PersonStanding,
  Play,
  Radio,
  Users,
  Video,
  Waves,
  Zap,
} from "lucide-react";
import { apiFetch, DeviceInfo } from "@/lib/api";
import { useBiostream } from "@/context/BiostreamContext";
import { WaveformCanvas } from "@/components/charts/WaveformCanvas";

interface OverviewData {
  metrics: {
    total_subjects: number;
    total_sessions: number;
    total_projects: number;
    connected_devices: number;
    active_streams: number;
    total_recording_duration_sec: number;
  };
  devices: DeviceInfo[];
  recent_sessions: {
    id: string;
    session_code: string;
    assessment_mode: string;
    status: string;
    started_at: string;
    duration_sec: number;
    is_simulated: number;
    subject_code: string;
    project_code: string;
  }[];
  recent_activity: {
    action: string;
    resource_type: string;
    resource_id: string;
    created_at: string;
  }[];
}

export default function OverviewDashboardPage() {
  const { streams, latestGaze, triggerEvents, demoConnected, connectAllDemo } = useBiostream();
  const [data, setData] = useState<OverviewData | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const loadOverview = async () => {
    try {
      const res = await apiFetch<OverviewData>("/api/dashboard/overview");
      setData(res);
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to load overview");
    }
  };

  useEffect(() => {
    loadOverview();
    const id = setInterval(loadOverview, 5000);
    return () => clearInterval(id);
  }, [demoConnected]);

  const byCat = (cat: string) => {
    const list = (data?.devices || []).filter((d) => d.category === cat);
    return list.find((d) => d.status.startsWith("connected")) || list[0];
  };

  const modalityCards = [
    {
      title: "EEG Amplifier",
      icon: Brain,
      href: "/eeg",
      dev: byCat("eeg"),
      metric: streams.eeg ? `${streams.eeg.sampling_rate_hz} Hz · ${streams.eeg.channel_labels.length} ch` : "Awaiting stream",
    },
    {
      title: "EMG Acquisition",
      icon: Waves,
      href: "/emg",
      dev: byCat("emg"),
      metric: streams.emg ? `${streams.emg.sampling_rate_hz} Hz · ${streams.emg.channel_labels.length} muscles` : "Awaiting stream",
    },
    {
      title: "ECG Telemetry",
      icon: HeartPulse,
      href: "/ecg",
      dev: byCat("ecg"),
      metric: streams.ecg ? `${streams.ecg.channel_labels.join(", ")} @ ${streams.ecg.sampling_rate_hz} Hz` : "Awaiting stream",
    },
    {
      title: "TMS Trigger Sync",
      icon: Zap,
      href: "/tms",
      dev: byCat("tms"),
      metric: `Events captured: ${triggerEvents.length}`,
    },
    {
      title: "Eye Tracker",
      icon: Eye,
      href: "/eye-tracking",
      dev: byCat("eye_tracker"),
      metric: latestGaze
        ? `Gaze (${latestGaze.x.toFixed(2)}, ${latestGaze.y.toFixed(2)}) · Conf ${(latestGaze.conf * 100).toFixed(0)}%`
        : "No gaze stream",
    },
    {
      title: "3D Human Motion",
      icon: PersonStanding,
      href: "/body-3d",
      dev: byCat("motion_capture"),
      metric: streams.motion_capture ? "18 anatomical joints @ 60 Hz" : "Static reference model",
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header & Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#1E293B] tracking-tight">Executive Biomedical Overview</h1>
          <p className="text-xs text-slate-600">
            Real-time multimodal acquisition, synchronization health, and research study telemetry.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!demoConnected && (
            <button
              onClick={connectAllDemo}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-300 text-[#B45309] text-xs font-semibold hover:bg-amber-100"
            >
              <Play className="w-3.5 h-3.5" /> Start Demo Mode
            </button>
          )}
          <Link
            href="/recorder"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0284C7] text-white text-xs font-semibold hover:bg-[#0369A1]"
          >
            <Video className="w-3.5 h-3.5" /> Start New Session
          </Link>
          <Link
            href="/devices"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-[#1E293B] text-xs font-semibold hover:border-[#0284C7]"
          >
            <Cpu className="w-3.5 h-3.5" /> Connect Device
          </Link>
          <Link
            href="/live"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-[#1E293B] text-xs font-semibold hover:border-[#0284C7]"
          >
            <Radio className="w-3.5 h-3.5" /> Live Monitoring
          </Link>
          <Link
            href="/gait/walking"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-[#1E293B] text-xs font-semibold hover:border-[#0284C7]"
          >
            <Footprints className="w-3.5 h-3.5" /> Gait Analysis
          </Link>
          <Link
            href="/reports"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-[#1E293B] text-xs font-semibold hover:border-[#0284C7]"
          >
            <FileBarChart className="w-3.5 h-3.5" /> Generate Report
          </Link>
        </div>
      </div>

      {err && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-[#DC2626]">
          {err}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: "Registered Subjects", value: data?.metrics.total_subjects ?? "—", icon: Users, color: "text-[#0284C7]" },
          { label: "Recorded Sessions", value: data?.metrics.total_sessions ?? "—", icon: Database, color: "text-[#0D9488]" },
          { label: "Research Projects", value: data?.metrics.total_projects ?? "—", icon: Activity, color: "text-[#0284C7]" },
          { label: "Connected Devices", value: data?.metrics.connected_devices ?? 0, icon: Cpu, color: "text-[#0D9488]" },
          { label: "Active Streams", value: Object.keys(streams).length, icon: Radio, color: "text-[#0284C7]" },
          { label: "Total Duration (s)", value: data?.metrics.total_recording_duration_sec ?? 0, icon: Video, color: "text-[#0D9488]" },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="bio-card p-3.5">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-medium text-slate-600">{kpi.label}</span>
                <Icon className={`w-4 h-4 ${kpi.color}`} />
              </div>
              <div className="text-2xl font-bold font-mono text-[#1E293B]">{kpi.value}</div>
            </div>
          );
        })}
      </div>

      {/* Modality Device Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {modalityCards.map((c) => {
          const Icon = c.icon;
          const isConn = c.dev?.status.startsWith("connected");
          const isSim = c.dev?.is_simulated;
          return (
            <Link key={c.title} href={c.href} className="bio-card p-4 hover:border-[#0284C7] transition block">
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-sky-50 border border-sky-200">
                    <Icon className="w-4 h-4 text-[#0284C7]" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-[#1E293B]">{c.title}</div>
                    <div className="text-[11px] text-slate-600 truncate max-w-[200px]">
                      {c.dev?.name || "No device configured"}
                    </div>
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold ${
                    isConn
                      ? isSim
                        ? "bio-badge-sim"
                        : "bio-badge-live"
                      : "bg-slate-100 text-slate-600 border border-slate-300"
                  }`}
                >
                  {isConn ? (isSim ? "DEMO LIVE" : "CONNECTED") : "DISCONNECTED"}
                </span>
              </div>
              <div className="text-xs font-mono text-[#1E293B] mt-2">{c.metric}</div>
            </Link>
          );
        })}
      </div>

      {/* Live Preview + Recent Sessions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bio-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#1E293B]">Live Acquisition Preview (EEG 10-20)</h2>
              <p className="text-[11px] text-slate-600">
                {streams.eeg
                  ? `${streams.eeg.is_simulated ? "SIMULATED / DEMO" : "HARDWARE"} · ${streams.eeg.sampling_rate_hz} Hz`
                  : "Connect a hardware EEG device or activate Demo Mode to view real-time waveforms."}
              </p>
            </div>
            <Link href="/studio" className="text-xs font-semibold text-[#0284C7] hover:underline">
              Open Visualization Studio →
            </Link>
          </div>
          <WaveformCanvas
            channels={streams.eeg?.channels.slice(0, 4) || []}
            channelLabels={streams.eeg?.channel_labels.slice(0, 4) || ["Fp1", "Fp2", "C3", "C4"]}
            units="uV"
            timestamps={streams.eeg?.timestamps_sec}
            height={220}
          />
        </div>

        <div className="bio-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#1E293B]">Recent Sessions</h2>
            <Link href="/data-explorer" className="text-xs font-semibold text-[#0284C7] hover:underline">
              Explore All
            </Link>
          </div>
          {data?.recent_sessions?.length ? (
            <div className="space-y-2">
              {data.recent_sessions.slice(0, 5).map((s) => (
                <Link
                  key={s.id}
                  href={`/playback?session=${s.id}`}
                  className="block p-2.5 rounded-lg bg-slate-50 border border-slate-200 hover:border-[#0284C7]"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-[#0284C7]">{s.session_code}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                      {s.assessment_mode}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600 mt-1 flex justify-between">
                    <span>{s.subject_code} · {s.project_code}</span>
                    <span>{s.duration_sec}s</span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="p-6 text-center text-xs text-slate-500 border border-dashed border-slate-300 rounded-lg">
              No sessions recorded yet. Use Session Recorder to capture multimodal data.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
