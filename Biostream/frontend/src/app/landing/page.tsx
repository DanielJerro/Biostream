"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Brain,
  CheckCircle2,
  Cpu,
  Database,
  Eye,
  FileBarChart,
  Footprints,
  HeartPulse,
  Layers,
  PersonStanding,
  ShieldCheck,
  Waves,
  Zap,
} from "lucide-react";

const MULTIMODAL_STACK = [
  {
    title: "EEG & 10-20 Neuronavigation",
    badge: "EEG · 250 Hz · 8-Ch 10-20",
    image: "/images/eeg-cap-digitizer.jpg",
    href: "/eeg",
    icon: Brain,
    description:
      "Multichannel scalp EEG acquisition with Welch PSD spectral estimation, Delta/Theta/Alpha/Beta/Gamma band power, and 10-20 topographic mapping.",
    params: ["Fp1–O2 10-20", "0.5–45 Hz Bandpass", "50/60 Hz Notch"],
  },
  {
    title: "Surface EMG & Muscle Activation",
    badge: "sEMG · 1000 Hz · Bilateral",
    image: "/images/wearable-body-sensors.jpg",
    href: "/emg",
    icon: Waves,
    description:
      "Lower-limb wearable sensor and surface EMG streaming capturing rectified activation bursts, moving RMS envelopes, iEMG, and median frequency (MDF).",
    params: ["Moving RMS", "Activation %", "MDF / MNF Hz"],
  },
  {
    title: "Eye Tracking & Pupillometry",
    badge: "EYE · 120 Hz · Gaze & Pupil",
    image: "/images/eye-tracking-hud.jpg",
    href: "/eye-tracking",
    icon: Eye,
    description:
      "Real-time optical gaze tracking with I-VT fixation, saccade, and blink classification, bilateral pupil diameter (mm), and 2D scanpath density maps.",
    params: ["Gaze (X, Y)", "Pupil L/R (mm)", "I-VT Scanpath"],
  },
  {
    title: "3D Blender Anatomy & Movements",
    badge: "3D BLENDER · 9 Moves · Draco GLB",
    image: "/images/human-anatomy-muscular.jpg",
    href: "/body-3d",
    icon: PersonStanding,
    description:
      "Interactive rigged 3D anatomical model exported from Blender featuring Skeleton, Muscular, and Combined layers across 15 selectable anatomical regions.",
    params: ["Stand / Walk / Sit", "Run / Jump / Turn", "15 Body Regions"],
  },
  {
    title: "Dynamic Gait & Joint Kinematics",
    badge: "GAIT · 60 Hz · 8 Phases",
    image: "/images/gait-muscle-skeleton.jpg",
    href: "/gait/walking",
    icon: Footprints,
    description:
      "Synchronized musculoskeletal walking, standing sway, and sitting ergonomics computing 8-phase gait segmentation, cadence, joint ROM, and Force Plate Fz.",
    params: ["8 Gait Phases", "Joint ROM (deg)", "Force Plate Fz"],
  },
  {
    title: "ECG Autonomic HRV & TMS-EEG",
    badge: "ECG 500 Hz · TMS TTL Sync",
    image: null,
    href: "/multimodal",
    icon: HeartPulse,
    description:
      "2-lead ECG R-peak detection with SDNN/RMSSD HRV metrics synchronized alongside TTL-locked TMS evoked potential epochs (-200 to +500 ms, 15 ms blanking).",
    params: ["R-Peak BPM", "SDNN / RMSSD", "15 ms TMS Blanking"],
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Synchronized Device Acquisition",
    detail:
      "Connect Lab Streaming Layer (LSL) outlets, g.tec hardware adapters, or validated DEMO streams over WebSockets with monotonic clock-drift tracking.",
    icon: Cpu,
  },
  {
    step: "02",
    title: "Real-Time DSP & 3D Biomechanics",
    detail:
      "Compute SciPy spectral, EMG, HRV, I-VT gaze, and 3D Blender musculoskeletal kinematics concurrently with transparent algorithmic labeling.",
    icon: Layers,
  },
  {
    step: "03",
    title: "Clinical Archival & Export",
    detail:
      "Record non-destructive chunked HDF5 sessions with SHA-256 verification and export directly to EDF+, CSV, or branded ReportLab PDF reports.",
    icon: FileBarChart,
  },
];

const FAQ_ITEMS = [
  {
    q: "How is clinical data protected inside BIOSTREAM?",
    a: "All workspace endpoints enforce signed bearer-token authentication with role-based access control (Admin, Researcher, Clinician), pseudonymized subject IDs, immutable audit logs, and SHA-256 checksummed HDF5 storage.",
  },
  {
    q: "How does BIOSTREAM synchronize heterogeneous sampling rates?",
    a: "The multimodal sync engine preserves each hardware device's native timestamps alongside a unified monotonic session timeline, continuously monitoring clock offset (ms), drift (ppm), and packet loss across 60 Hz–1000 Hz streams.",
  },
  {
    q: "Are automated metrics distinguished from simulated or diagnostic outputs?",
    a: "Yes. BIOSTREAM is a research and engineering platform (non-diagnostic). Simulated DEMO streams are always labeled in Amber, and algorithmic signal estimates clearly state their methodology.",
  },
  {
    q: "What export formats and 3D visualization capabilities are built in?",
    a: "Sessions export to standard EDF+ and CSV alongside PDF clinical summaries, while the 3D biomechanics workspace renders the rigged Blender Draco GLB anatomy model with 9 selectable movement animations.",
  },
];

export default function BiostreamLandingPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#1E293B]">
      {/* Sticky Clinical Navigation */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/landing" className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#0284C7] flex items-center justify-center shadow-sm">
              <Activity className="w-5 h-5 text-white stroke-[2.5]" />
            </div>
            <div>
              <div className="text-base font-bold tracking-wider text-[#1E293B] leading-tight">
                BIOSTREAM
              </div>
              <div className="text-[11px] font-medium text-[#0D9488] leading-tight">
                Clinical &amp; Biomechanical Research Suite
              </div>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-semibold text-slate-600">
            <a href="#stack" className="hover:text-[#0284C7] transition-colors">
              Physiological Stack
            </a>
            <a href="#workflow" className="hover:text-[#0284C7] transition-colors">
              How It Works
            </a>
            <a href="#faq" className="hover:text-[#0284C7] transition-colors">
              FAQ
            </a>
            <Link href="/body-3d" className="hover:text-[#0284C7] transition-colors">
              3D Anatomy
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="px-4 py-2 rounded-lg text-sm font-semibold text-[#1E293B] border border-slate-300 bg-white hover:border-[#0284C7] hover:text-[#0284C7] transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-[#0284C7] text-white hover:bg-[#0369A1] shadow-sm transition-colors"
            >
              Open Workspace <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-16 md:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-xs font-semibold text-[#0D9488]">
              <ShieldCheck className="w-4 h-4" />
              One Platform. Every Signal. Complete Human Insight.
            </div>

            <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-[#1E293B] leading-[1.15]">
              BIOSTREAM Multimodal Physiological &amp; 3D Biomechanics Platform
            </h1>

            <p className="text-base md:text-lg text-slate-600 leading-relaxed max-w-2xl">
              Acquire, synchronize, and analyze EEG, sEMG, ECG, TMS evoked potentials, optical eye
              tracking, and rigged 3D Blender musculoskeletal kinematics in a single hygienic,
              auditable research environment.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold shadow-sm transition-colors"
              >
                Launch Clinical Workspace <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#stack"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#F8FAFC] hover:bg-slate-100 text-[#1E293B] border border-slate-300 text-sm font-semibold transition-colors"
              >
                Explore Multimodal Stack
              </a>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-200">
              {[
                { label: "Modalities", value: "6 Synchronized" },
                { label: "Sampling", value: "60 – 1000 Hz" },
                { label: "3D Rig Moves", value: "9 Blender Clips" },
                { label: "Exports", value: "HDF5 · EDF+ · PDF" },
              ].map((stat) => (
                <div key={stat.label}>
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {stat.label}
                  </div>
                  <div className="text-sm font-bold text-[#0284C7] mt-0.5">{stat.value}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bio-card p-5 space-y-4 bg-[#F8FAFC]">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#0D9488]">
                    System Architecture
                  </div>
                  <div className="text-base font-bold text-[#1E293B]">
                    Core Clinical Capabilities
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bio-badge-live">
                  Ready
                </span>
              </div>

              <ul className="space-y-3 text-sm text-[#1E293B]">
                {[
                  "Real-time WebSocket streaming for EEG, sEMG, ECG, Eye Gaze & 3D Motion",
                  "Interactive Blender Draco GLB human anatomy with Stand, Walk, Sit, Run & Jump moves",
                  "Automated Welch PSD, RMS muscle fatigue, HRV & 8-phase gait segmentation",
                  "Non-destructive HDF5 archival with SHA-256 verification & PDF reporting",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#0D9488] shrink-0 mt-0.5" />
                    <span className="text-slate-700 leading-snug">{item}</span>
                  </li>
                ))}
              </ul>

              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                <strong className="font-semibold text-[#D97706]">Research Notice:</strong> BIOSTREAM
                is an engineering and biomedical research platform (non-diagnostic) that clearly
                separates simulated DEMO signals from physical hardware streams.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Action: Multimodal Physiological & Biomechanical Stack */}
      <section id="stack" className="py-16 px-6 max-w-7xl mx-auto">
        <div className="max-w-3xl mb-10 space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-50 border border-sky-200 text-xs font-semibold text-[#0284C7]">
            <Zap className="w-3.5 h-3.5" />
            Multimodal Physiological &amp; Biomechanical Stack
          </div>
          <h2 className="text-3xl font-bold text-[#1E293B] tracking-tight">
            Integrated Signal Acquisition &amp; 3D Kinematic Modules
          </h2>
          <p className="text-sm md:text-base text-slate-600 leading-relaxed">
            Select any physiological or biomechanical module below to inspect live telemetry, run
            signal processing pipelines, or interact with the 3D Blender anatomical model.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {MULTIMODAL_STACK.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link
                key={mod.title}
                href={mod.href}
                className="group bio-card overflow-hidden flex flex-col justify-between hover:border-[#0284C7] hover:shadow-md transition-all"
              >
                <div>
                  <div className="relative h-48 bg-slate-100 border-b border-slate-200 overflow-hidden">
                    {mod.image ? (
                      <img
                        src={mod.image}
                        alt={mod.title}
                        className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-sky-50 to-teal-50 gap-2 p-6 text-center">
                        <div className="w-12 h-12 rounded-xl bg-white border border-sky-200 flex items-center justify-center shadow-sm">
                          <Icon className="w-6 h-6 text-[#0284C7]" />
                        </div>
                        <span className="text-xs font-semibold text-[#0D9488]">
                          Synchronized Cardiac &amp; Cortical Evoked Pipeline
                        </span>
                      </div>
                    )}
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-white/95 border border-slate-200 text-[11px] font-semibold text-[#1E293B] shadow-sm">
                      {mod.badge}
                    </span>
                  </div>

                  <div className="p-5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-[#1E293B] group-hover:text-[#0284C7] transition-colors">
                        {mod.title}
                      </h3>
                      <Icon className="w-4 h-4 text-[#0D9488] shrink-0" />
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{mod.description}</p>
                  </div>
                </div>

                <div className="px-5 pb-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {mod.params.map((p) => (
                      <span
                        key={p}
                        className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[11px] font-medium text-slate-700"
                      >
                        {p}
                      </span>
                    ))}
                  </div>
                  <span className="text-xs font-semibold text-[#0284C7] inline-flex items-center gap-1">
                    Open <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* End-to-End Working Architecture */}
      <section id="workflow" className="py-14 px-6 bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-2xl mb-8 space-y-1.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#0D9488]">
              Application Workflow
            </div>
            <h2 className="text-2xl md:text-3xl font-bold text-[#1E293B]">
              How BIOSTREAM Operates End-to-End
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {WORKFLOW_STEPS.map((w) => {
              const Icon = w.icon;
              return (
                <div key={w.step} className="bio-card p-6 bg-[#F8FAFC] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold px-2.5 py-1 rounded-md bg-[#0284C7] text-white">
                      Step {w.step}
                    </span>
                    <Icon className="w-5 h-5 text-[#0D9488]" />
                  </div>
                  <h3 className="text-base font-bold text-[#1E293B]">{w.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{w.detail}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-16 px-6 max-w-4xl mx-auto">
        <div className="text-center mb-10 space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#0284C7]">
            Platform Documentation
          </div>
          <h2 className="text-3xl font-bold text-[#1E293B]">Frequently Asked Questions</h2>
        </div>

        <div className="bio-card divide-y divide-slate-200 overflow-hidden">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between gap-4 py-5 px-6 text-left hover:bg-slate-50 transition-colors"
                >
                  <span className="text-sm md:text-base font-semibold text-[#1E293B]">{item.q}</span>
                  <span className="text-lg font-bold text-[#0284C7] shrink-0">
                    {isOpen ? "−" : "+"}
                  </span>
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-sm text-slate-600 leading-relaxed">{item.a}</div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-10 px-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-md bg-[#0284C7] flex items-center justify-center">
                <Activity className="w-4 h-4 text-white stroke-[2.5]" />
              </div>
              <span className="text-base font-bold text-[#1E293B]">BIOSTREAM</span>
            </div>
            <p className="text-xs text-slate-600">
              Strategic Ventures · Greams Road, Chennai, Tamil Nadu 600006, India
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs font-semibold text-slate-600">
            <Link href="/" className="hover:text-[#0284C7]">
              Dashboard
            </Link>
            <Link href="/body-3d" className="hover:text-[#0284C7]">
              3D Blender Viewer
            </Link>
            <Link href="/multimodal" className="hover:text-[#0284C7]">
              Multimodal Analytics
            </Link>
            <Link href="/about" className="hover:text-[#0284C7]">
              About
            </Link>
            <span className="text-slate-400 font-normal">
              © 2026 Strategic Ventures · Research Platform
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
