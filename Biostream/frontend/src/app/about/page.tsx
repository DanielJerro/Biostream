"use client";

import React from "react";
import { Activity, Building2, Info, ShieldCheck } from "lucide-react";

export default function AboutBiostreamPage() {
  return (
    <div className="space-y-5 max-w-4xl">
      <div className="bio-card p-6 flex items-center gap-4">
        <div className="w-14 h-14 rounded-2xl bg-[#0284C7] flex items-center justify-center shadow-sm shrink-0">
          <Activity className="w-8 h-8 text-white stroke-[2.5]" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-wider text-[#1E293B]">BIOSTREAM</h1>
          <p className="text-sm font-semibold text-[#0D9488]">One Platform. Every Signal. Complete Human Insight.</p>
          <p className="text-xs text-slate-600 mt-1">
            Real-Time Multimodal Biosignal Processing and 3D Human Biomechanics Platform · Version 1.0.0
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bio-card p-5 space-y-2">
          <h2 className="text-sm font-bold text-[#1E293B] flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#0284C7]" /> Developed By
          </h2>
          <div className="text-sm font-bold text-[#1E293B]">Strategic Ventures</div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Greams Road,
            <br />
            Chennai, Tamil Nadu 600006,
            <br />
            India.
          </p>
        </div>

        <div className="bio-card p-5 space-y-2">
          <h2 className="text-sm font-bold text-[#1E293B] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#0D9488]" /> Scientific &amp; Clinical Reliability
          </h2>
          <p className="text-xs text-slate-700 leading-relaxed">
            BIOSTREAM is an engineering and biomedical research platform. It is <strong>not</strong> a certified
            medical device and must not be used for clinical diagnosis. Automated EEG spectral metrics, ECG R-peak/HRV
            estimates, eye-tracking classifications, and landmark-derived joint angles are clearly marked as algorithmic
            or estimated outputs, and simulated DEMO streams are always separated from hardware recordings.
          </p>
        </div>
      </div>

      <div className="bio-card p-5 space-y-2 text-xs text-slate-700 leading-relaxed">
        <h2 className="text-sm font-bold text-[#1E293B] flex items-center gap-2">
          <Info className="w-4 h-4 text-[#0D9488]" /> Integrated Capabilities
        </h2>
        <ul className="list-disc list-inside space-y-1 text-slate-600">
          <li>Real-time multimodal acquisition engine with LSL (`pylsl`), g.tec SDK adapter interface, and realistic DEMO simulators.</li>
          <li>Multimodal synchronization preserving original device timestamps alongside normalized monotonic session timelines.</li>
          <li>EEG (10-20 montages, Welch PSD, band powers, spectrogram), sEMG (rectified, RMS, MDF/MNF), ECG (HR, HRV), TMS epoching, and I-VT eye tracking.</li>
          <li>Interactive 3D Blender Draco GLB anatomical human body viewer with 9 movement animations, Standing, Sitting, Walking 8-phase gait, and Joint ROM analytics.</li>
          <li>Non-destructive chunked HDF5 archival with SHA-256 checksums, EDF+ export, CSV export, and ReportLab PDF generation.</li>
        </ul>
      </div>
    </div>
  );
}
