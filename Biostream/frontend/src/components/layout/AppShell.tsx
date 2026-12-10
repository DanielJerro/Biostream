"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Armchair,
  Bone,
  Brain,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Cpu,
  Database,
  Eye,
  FileBarChart,
  FlaskConical,
  Footprints,
  HeartPulse,
  Info,
  LayoutDashboard,
  Layers,
  LogOut,
  PersonStanding,
  PlayCircle,
  Radio,
  Settings,
  Sliders,
  Users,
  Video,
  Waves,
  Zap,
} from "lucide-react";
import { useBiostream } from "@/context/BiostreamContext";
import { getToken } from "@/lib/api";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  group: string;
}

const NAV_ITEMS: NavItem[] = [
  { group: "Platform", label: "Overview", href: "/", icon: LayoutDashboard },
  { group: "Platform", label: "Platform Showcase", href: "/landing", icon: Layers },
  { group: "Platform", label: "Live Monitoring", href: "/live", icon: Radio },
  { group: "Platform", label: "Device Manager", href: "/devices", icon: Cpu },
  { group: "Platform", label: "Biosignal Studio", href: "/studio", icon: Layers },

  { group: "Modalities", label: "EEG Analytics", href: "/eeg", icon: Brain },
  { group: "Modalities", label: "EMG Analytics", href: "/emg", icon: Waves },
  { group: "Modalities", label: "ECG Analytics", href: "/ecg", icon: HeartPulse },
  { group: "Modalities", label: "TMS Integration", href: "/tms", icon: Zap },
  { group: "Modalities", label: "Eye Tracking", href: "/eye-tracking", icon: Eye },

  { group: "Biomechanics", label: "Human Body 3D", href: "/body-3d", icon: PersonStanding },
  { group: "Biomechanics", label: "Standing Analysis", href: "/gait/standing", icon: PersonStanding },
  { group: "Biomechanics", label: "Sitting Analysis", href: "/gait/sitting", icon: Armchair },
  { group: "Biomechanics", label: "Walking / Gait", href: "/gait/walking", icon: Footprints },
  { group: "Biomechanics", label: "Joint Biomechanics", href: "/biomechanics/joints", icon: Bone },
  { group: "Biomechanics", label: "Multimodal Analytics", href: "/multimodal", icon: Activity },

  { group: "Data & Studies", label: "Session Recorder", href: "/recorder", icon: Video },
  { group: "Data & Studies", label: "Signal Playback", href: "/playback", icon: PlayCircle },
  { group: "Data & Studies", label: "Data Explorer", href: "/data-explorer", icon: Database },
  { group: "Data & Studies", label: "Reports", href: "/reports", icon: FileBarChart },
  { group: "Data & Studies", label: "Subjects", href: "/subjects", icon: Users },
  { group: "Data & Studies", label: "Research Projects", href: "/projects", icon: FlaskConical },

  { group: "System", label: "Device Config", href: "/devices/configure", icon: Sliders },
  { group: "System", label: "Settings", href: "/settings", icon: Settings },
  { group: "System", label: "About BIOSTREAM", href: "/about", icon: Info },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout, wsConnected, devices, recording, demoConnected, connectAllDemo, disconnectAllDemo } =
    useBiostream();
  const [collapsed, setCollapsed] = useState(false);

  const isPublicLanding =
    pathname.startsWith("/login") ||
    pathname.startsWith("/plety") ||
    pathname.startsWith("/landing");

  useEffect(() => {
    if (!isPublicLanding && !getToken()) {
      router.replace("/login");
    }
  }, [isPublicLanding, router]);

  if (isPublicLanding) {
    return <>{children}</>;
  }

  const connectedCount = devices.filter((d) => d.status.startsWith("connected")).length;
  const groups = ["Platform", "Modalities", "Biomechanics", "Data & Studies", "System"];

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#1E293B]">
      {/* Collapsible Clinical Sidebar */}
      <aside
        className={`${
          collapsed ? "w-16" : "w-64"
        } shrink-0 border-r border-slate-200 bg-white flex flex-col transition-all duration-200 select-none`}
      >
        <div className="h-14 px-3 border-b border-slate-200 flex items-center justify-between">
          {!collapsed && (
            <Link href="/" className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#0284C7] flex items-center justify-center shadow-sm">
                <Activity className="w-5 h-5 text-white stroke-[2.5]" />
              </div>
              <div>
                <div className="text-sm font-bold tracking-wider text-[#1E293B]">BIOSTREAM</div>
                <div className="text-[10px] font-semibold text-[#0D9488] tracking-wide">
                  STRATEGIC VENTURES
                </div>
              </div>
            </Link>
          )}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="p-1.5 rounded-md hover:bg-slate-100 text-slate-500 hover:text-[#1E293B]"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-4">
          {groups.map((grp) => (
            <div key={grp}>
              {!collapsed && (
                <div className="px-2.5 mb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                  {grp}
                </div>
              )}
              <div className="space-y-0.5">
                {NAV_ITEMS.filter((i) => i.group === grp).map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.href === "/" ? pathname === "/" : pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      title={collapsed ? item.label : undefined}
                      className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                        active
                          ? "bg-sky-50 text-[#0284C7] border border-sky-200"
                          : "text-slate-600 hover:text-[#1E293B] hover:bg-slate-100"
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${active ? "text-[#0284C7]" : "text-slate-500"}`} />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {!collapsed && (
          <div className="p-3 border-t border-slate-200 text-[10px] text-slate-500 leading-relaxed bg-slate-50">
            <div className="font-semibold text-[#1E293B]">Strategic Ventures</div>
            <div>Greams Road, Chennai</div>
            <div>Tamil Nadu 600006, India</div>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Clinical Telemetry Bar */}
        <header className="h-14 border-b border-slate-200 bg-white px-5 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 flex-wrap">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                wsConnected
                  ? "bio-badge-live"
                  : "bg-slate-100 text-slate-600 border border-slate-300"
              }`}
            >
              <CircleDot className="w-3 h-3" />
              {wsConnected ? "Stream Engine Live" : "Stream Idle"}
            </span>

            <span className="px-2.5 py-1 rounded-full text-[11px] font-mono bg-slate-100 border border-slate-200 text-[#1E293B]">
              Devices: {connectedCount}/{devices.length}
            </span>

            {demoConnected ? (
              <button
                onClick={disconnectAllDemo}
                className="px-2.5 py-1 rounded-full text-[11px] font-semibold bio-badge-sim hover:opacity-90 transition"
                title="Click to deactivate simulated demonstration streams"
              >
                SIMULATED / DEMO ACTIVE (Stop)
              </button>
            ) : (
              <button
                onClick={connectAllDemo}
                className="px-3 py-1 rounded-full text-[11px] font-semibold bg-[#0284C7] text-white hover:bg-[#0369A1] transition"
              >
                Activate Demo Streams
              </button>
            )}

            {recording.state !== "idle" && (
              <Link
                href="/recorder"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono bio-badge-alert animate-pulse"
              >
                <span className="w-2 h-2 rounded-full bg-[#DC2626]" />
                REC {recording.session_code} ({recording.state.toUpperCase()})
              </Link>
            )}
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden md:block text-right">
              <div className="text-xs font-semibold text-[#1E293B]">{user?.full_name || "Researcher"}</div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#0284C7]">
                {user?.role || "guest"}
              </div>
            </div>
            <button
              onClick={logout}
              className="p-2 rounded-lg bg-white border border-slate-300 text-slate-600 hover:text-[#DC2626] hover:border-red-300 transition"
              title="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6">{children}</main>

        <footer className="border-t border-slate-200 bg-white px-5 py-2.5 text-[11px] text-slate-600 flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[#1E293B] font-bold">BIOSTREAM</span> — &ldquo;One Platform. Every Signal. Complete Human Insight.&rdquo;
          </div>
          <div>
            Strategic Ventures · Greams Road, Chennai, Tamil Nadu 600006, India · Research &amp; Engineering Platform (Non-Diagnostic)
          </div>
        </footer>
      </div>
    </div>
  );
}
