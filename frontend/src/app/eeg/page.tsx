"use client";

import React, { useEffect, useState } from "react";
import { Brain, RefreshCw, Sliders } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useBiostream } from "@/context/BiostreamContext";
import { WaveformCanvas } from "@/components/charts/WaveformCanvas";
import { LineSeriesPlot, ScalpTopography2D, SpectrogramHeatmap } from "@/components/charts/ScientificPlots";

interface EegAnalysis {
  sampling_rate_hz: number;
  quality_score_pct: number;
  artifact_count: number;
  freqs_hz: number[];
  psd_mean_uv2_hz: number[];
  band_powers: Record<string, { absolute_uv2: number; relative_pct: number }>;
  channel_metrics: { label: string; rms_uv: number; alpha_power_uv2: number; quality: string }[];
  topography_alpha: { label: string; x: number; y: number; value: number }[];
  spectrogram: { freqs_hz: number[]; times_sec: number[]; power_db: number[][] };
  raw_preview: number[][];
  filtered_preview: number[][];
  methodology: string;
  is_simulated: boolean;
}

export default function EegWorkspacePage() {
  const { streams } = useBiostream();
  const [highpass, setHighpass] = useState(1.0);
  const [lowpass, setLowpass] = useState(45.0);
  const [notch, setNotch] = useState(50.0);
  const [ampScale, setAmpScale] = useState(1.0);
  const [showFiltered, setShowFiltered] = useState(true);
  const [visibleCh, setVisibleCh] = useState<boolean[]>(Array(8).fill(true));
  const [analysis, setAnalysis] = useState<EegAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runAnalysis = async () => {
    try {
      const res = await apiFetch<EegAnalysis>(
        `/api/analysis/eeg?highpass_hz=${highpass}&lowpass_hz=${lowpass}&notch_hz=${notch}`
      );
      setAnalysis(res);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "EEG analysis unavailable");
    }
  };

  useEffect(() => {
    runAnalysis();
    const id = setInterval(runAnalysis, 3000);
    return () => clearInterval(id);
  }, [highpass, lowpass, notch]);

  const live = streams.eeg;
  const labels = live?.channel_labels || ["Fp1", "Fp2", "C3", "C4", "P3", "P4", "O1", "O2"];
  const displayChannels = showFiltered && analysis?.filtered_preview?.length
    ? analysis.filtered_preview
    : live?.channels || [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Brain className="w-5 h-5 text-cyan-400" /> EEG Analytics Workspace (10-20 System)
          </h1>
          <p className="text-xs text-slate-400">
            Multichannel scalp EEG filtering, Welch PSD, Delta/Theta/Alpha/Beta/Gamma band power, STFT spectrogram, and 2D topography.
          </p>
        </div>
        <button
          onClick={runAnalysis}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 text-xs font-medium"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Recompute DSP
        </button>
      </div>

      {/* Filter & Channel Controls */}
      <div className="bio-card p-3.5 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1 text-cyan-300 font-semibold">
            <Sliders className="w-3.5 h-3.5" /> DSP Pipeline:
          </span>
          <label className="flex items-center gap-1.5">
            HP (Hz):
            <input type="number" step="0.5" value={highpass} onChange={(e) => setHighpass(Number(e.target.value))} className="w-16 bg-slate-900 border border-slate-700 rounded px-1.5 py-1 font-mono" />
          </label>
          <label className="flex items-center gap-1.5">
            LP (Hz):
            <input type="number" step="1" value={lowpass} onChange={(e) => setLowpass(Number(e.target.value))} className="w-16 bg-slate-900 border border-slate-700 rounded px-1.5 py-1 font-mono" />
          </label>
          <label className="flex items-center gap-1.5">
            Notch:
            <select value={notch} onChange={(e) => setNotch(Number(e.target.value))} className="bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono">
              <option value={50}>50 Hz</option>
              <option value={60}>60 Hz</option>
            </select>
          </label>
          <label className="flex items-center gap-1.5">
            Gain:
            <input type="range" min="0.4" max="3.0" step="0.1" value={ampScale} onChange={(e) => setAmpScale(Number(e.target.value))} />
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={showFiltered} onChange={(e) => setShowFiltered(e.target.checked)} />
            Show Filtered Output
          </label>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {labels.map((lbl, idx) => (
            <button
              key={lbl}
              onClick={() =>
                setVisibleCh((prev) => prev.map((v, i) => (i === idx ? !v : v)))
              }
              className={`px-2 py-0.5 rounded font-mono text-[11px] ${
                visibleCh[idx] !== false
                  ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
                  : "bg-slate-900 text-slate-500 border border-slate-800"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
          {error} — Activate Demo Mode or connect an EEG amplifier in Device Manager.
        </div>
      )}

      <div className="bio-card p-3.5">
        <WaveformCanvas
          title={`${showFiltered ? "Filtered" : "Raw"} Multichannel EEG (${analysis?.is_simulated || live?.is_simulated ? "SIMULATED / DEMO" : "HARDWARE"})`}
          channels={displayChannels}
          channelLabels={labels}
          units="uV"
          timestamps={live?.timestamps_sec}
          visibleChannels={visibleCh}
          amplitudeScale={ampScale}
          height={290}
        />
      </div>

      {analysis && (
        <>
          {/* Frequency Band Powers */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {Object.entries(analysis.band_powers).map(([band, val]) => (
              <div key={band} className="bio-card p-3.5">
                <div className="text-xs uppercase font-semibold text-slate-400">{band} Band</div>
                <div className="text-xl font-bold font-mono text-cyan-300 mt-1">{val.relative_pct}%</div>
                <div className="text-[11px] font-mono text-slate-400">{val.absolute_uv2} uV²</div>
              </div>
            ))}
          </div>

          {/* PSD, Topography, Spectrogram */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <LineSeriesPlot
              title="Welch Power Spectral Density (uV²/Hz)"
              series={[analysis.psd_mean_uv2_hz]}
              labels={["Mean PSD"]}
              xValues={analysis.freqs_hz}
              yUnit="uV²/Hz"
            />
            <ScalpTopography2D points={analysis.topography_alpha} />
            <SpectrogramHeatmap
              freqs={analysis.spectrogram.freqs_hz}
              times={analysis.spectrogram.times_sec}
              powerDb={analysis.spectrogram.power_db}
            />
          </div>

          {/* Channel Quality Table */}
          <div className="bio-card p-4 overflow-x-auto">
            <div className="text-xs font-semibold text-slate-200 mb-2">
              Electrode Quality &amp; Signal Metrics (Quality Score: {analysis.quality_score_pct}% · Artifacts: {analysis.artifact_count})
            </div>
            <table className="w-full text-xs text-left font-mono">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-1.5">Channel</th>
                  <th>RMS (uV)</th>
                  <th>Alpha Power (uV²)</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {analysis.channel_metrics.map((m) => (
                  <tr key={m.label} className="border-b border-slate-900">
                    <td className="py-1.5 text-cyan-300">{m.label}</td>
                    <td>{m.rms_uv}</td>
                    <td>{m.alpha_power_uv2}</td>
                    <td className={m.quality === "good" ? "text-emerald-400" : "text-amber-400"}>{m.quality.toUpperCase()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-[11px] text-slate-500 mt-2">{analysis.methodology}</p>
          </div>
        </>
      )}

      {/* EEG Digitization & Hardware Reference */}
      <div className="bio-card p-4 grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
        <img
          src="/images/eeg-cap-digitizer.jpg"
          alt="EEG Electrode Cap 3D Digitization & Neuronavigation"
          className="w-full h-44 object-cover rounded-lg border border-[#1E2D47]"
        />
        <div className="md:col-span-2 space-y-2 text-xs">
          <div className="font-semibold text-cyan-300">EEG 10-20 Electrode Digitization &amp; Cortical Mapping Reference</div>
          <p className="text-slate-400 leading-relaxed">
            Optical/electromagnetic electrode digitization aligns 10-20 scalp sensor coordinates (`Fp1, Fp2, C3, C4, P3, P4, O1, O2`) with structural scalp geometry for topographic alpha power mapping and TMS-EEG co-registration.
          </p>
        </div>
      </div>
    </div>
  );
}
