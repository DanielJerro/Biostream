"use client";

import React from "react";
import { Radio } from "lucide-react";
import { useBiostream } from "@/context/BiostreamContext";
import { WaveformCanvas } from "@/components/charts/WaveformCanvas";
import { HumanBody3D } from "@/components/three/HumanBody3D";

export default function LiveMonitoringPage() {
  const { streams, latestPose, latestGaze, triggerEvents, demoConnected, connectAllDemo } = useBiostream();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#1E293B] flex items-center gap-2">
            <Radio className="w-5 h-5 text-[#0284C7]" /> Multimodal Live Monitoring
          </h1>
          <p className="text-xs text-slate-600">
            Synchronized real-time EEG, EMG, ECG, TMS triggers, Eye Gaze, and 3D Human Motion.
          </p>
        </div>
        {!demoConnected && Object.keys(streams).length === 0 && (
          <button
            onClick={connectAllDemo}
            className="px-3 py-1.5 rounded-lg bg-[#0284C7] text-white text-xs font-semibold"
          >
            Activate Demo Multimodal Streams
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 space-y-3">
          <div className="bio-card p-3">
            <WaveformCanvas
              title={`EEG 10-20 (${streams.eeg?.is_simulated ? "SIMULATED" : "LIVE"})`}
              channels={streams.eeg?.channels || []}
              channelLabels={streams.eeg?.channel_labels || ["Fp1", "Fp2", "C3", "C4", "P3", "P4", "O1", "O2"]}
              units="uV"
              timestamps={streams.eeg?.timestamps_sec}
              height={230}
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bio-card p-3">
              <WaveformCanvas
                title="sEMG Muscle Channels (uV)"
                channels={streams.emg?.channels || []}
                channelLabels={streams.emg?.channel_labels || ["L_Tibialis", "L_Gastroc", "R_Tibialis", "R_Gastroc"]}
                units="uV"
                timestamps={streams.emg?.timestamps_sec}
                height={180}
              />
            </div>
            <div className="bio-card p-3">
              <WaveformCanvas
                title="ECG Leads (mV)"
                channels={streams.ecg?.channels || []}
                channelLabels={streams.ecg?.channel_labels || ["Lead_I", "Lead_II"]}
                units="mV"
                timestamps={streams.ecg?.timestamps_sec}
                height={180}
                colors={["#10B981", "#22D3EE"]}
              />
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <HumanBody3D livePose={latestPose} height={330} />
          <div className="bio-card p-3.5 space-y-2 text-xs">
            <div className="font-semibold text-[#1E293B]">Eye Tracking &amp; TMS Telemetry</div>
            <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
              <div className="p-2 rounded bg-slate-50 border border-slate-200">
                <div className="text-slate-600">Gaze (X, Y)</div>
                <div className="text-[#0284C7]">
                  {latestGaze ? `${latestGaze.x.toFixed(3)}, ${latestGaze.y.toFixed(3)}` : "—"}
                </div>
              </div>
              <div className="p-2 rounded bg-slate-50 border border-slate-200">
                <div className="text-slate-600">Pupil L / R (mm)</div>
                <div className="text-[#0D9488]">
                  {latestGaze ? `${latestGaze.pupilL.toFixed(2)} / ${latestGaze.pupilR.toFixed(2)}` : "—"}
                </div>
              </div>
              <div className="p-2 rounded bg-slate-50 border border-slate-200 col-span-2 flex justify-between">
                <span className="text-slate-600">TMS Triggers Captured</span>
                <span className="text-[#DC2626] font-semibold">{triggerEvents.length}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
