"use client";

import React from "react";

export function LineSeriesPlot({
  title,
  series,
  labels,
  xValues,
  yUnit = "",
  height = 190,
  colors = ["#22D3EE", "#14B8A6", "#F59E0B", "#FB7185"],
}: {
  title: string;
  series: number[][];
  labels: string[];
  xValues?: number[];
  yUnit?: string;
  height?: number;
  colors?: string[];
}) {
  const width = 560;
  const padL = 44;
  const padR = 14;
  const padT = 16;
  const padB = 24;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const flat = series.flat().filter((v) => Number.isFinite(v));
  const minY = flat.length ? Math.min(...flat) : 0;
  const maxY = flat.length ? Math.max(...flat) : 1;
  const spanY = Math.max(1e-6, maxY - minY);

  return (
    <div className="bio-card p-3.5">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold text-slate-200">{title}</span>
        <div className="flex items-center gap-3 text-[10px]">
          {labels.map((l, idx) => (
            <span key={l} className="flex items-center gap-1 text-slate-300">
              <span
                className="w-2 h-2 rounded-full inline-block"
                style={{ backgroundColor: colors[idx % colors.length] }}
              />
              {l}
            </span>
          ))}
        </div>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto bg-[#070D1A] rounded border border-[#1A2740]">
        {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
          const y = padT + frac * plotH;
          const val = maxY - frac * spanY;
          return (
            <g key={frac}>
              <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#152238" strokeWidth="1" />
              <text x={4} y={y + 3} fill="#64748B" fontSize="9" fontFamily="monospace">
                {val.toFixed(1)}
              </text>
            </g>
          );
        })}

        {series.map((arr, sIdx) => {
          if (!arr || arr.length < 2) return null;
          const pts = arr
            .map((v, i) => {
              const x = padL + (i / (arr.length - 1)) * plotW;
              const y = padT + ((maxY - v) / spanY) * plotH;
              return `${x.toFixed(1)},${y.toFixed(1)}`;
            })
            .join(" ");
          return (
            <polyline
              key={sIdx}
              fill="none"
              stroke={colors[sIdx % colors.length]}
              strokeWidth="1.75"
              points={pts}
            />
          );
        })}

        {yUnit && (
          <text x={width - padR - 45} y={padT + 10} fill="#64748B" fontSize="9" fontFamily="monospace">
            {yUnit}
          </text>
        )}
        {xValues && xValues.length > 1 && (
          <>
            <text x={padL} y={height - 6} fill="#64748B" fontSize="9" fontFamily="monospace">
              {xValues[0].toFixed(1)}
            </text>
            <text x={width - padR - 30} y={height - 6} fill="#64748B" fontSize="9" fontFamily="monospace">
              {xValues[xValues.length - 1].toFixed(1)}
            </text>
          </>
        )}
      </svg>
    </div>
  );
}

export function ScalpTopography2D({
  points,
  title = "10-20 Alpha Power Topography",
}: {
  points: { label: string; x: number; y: number; value: number }[];
  title?: string;
}) {
  const maxVal = Math.max(1e-6, ...points.map((p) => p.value));
  return (
    <div className="bio-card p-3.5">
      <div className="text-xs font-semibold text-slate-200 mb-2">{title}</div>
      <svg viewBox="-1.25 -1.25 2.5 2.5" className="w-full max-w-[260px] mx-auto block">
        {/* Head outline & nose */}
        <polygon points="-0.12,-1.0 0,-1.18 0.12,-1.0" fill="none" stroke="#475569" strokeWidth="0.035" />
        <circle cx="0" cy="0" r="1.0" fill="#070D1A" stroke="#334155" strokeWidth="0.04" />
        <line x1="-1" y1="0" x2="1" y2="0" stroke="#1E293B" strokeWidth="0.015" strokeDasharray="0.05" />
        <line x1="0" y1="-1" x2="0" y2="1" stroke="#1E293B" strokeWidth="0.015" strokeDasharray="0.05" />

        {points.map((pt) => {
          const norm = Math.min(1, pt.value / maxVal);
          const r = Math.round(34 + norm * 210);
          const g = Math.round(211 - norm * 110);
          const b = Math.round(238 - norm * 140);
          const fill = `rgb(${r},${g},${b})`;
          return (
            <g key={pt.label} transform={`translate(${pt.x}, ${-pt.y})`}>
              <circle r="0.14" fill={fill} opacity="0.88" stroke="#0F172A" strokeWidth="0.025" />
              <text
                y="0.035"
                textAnchor="middle"
                fill="#020617"
                fontSize="0.11"
                fontWeight="700"
                fontFamily="monospace"
              >
                {pt.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function SpectrogramHeatmap({
  freqs,
  times,
  powerDb,
}: {
  freqs: number[];
  times: number[];
  powerDb: number[][];
}) {
  if (!powerDb || powerDb.length === 0 || powerDb[0].length === 0) {
    return (
      <div className="bio-card p-4 text-xs text-slate-500">
        Spectrogram requires at least 1 second of EEG data.
      </div>
    );
  }
  const rows = powerDb.length;
  const cols = powerDb[0].length;
  const flat = powerDb.flat();
  const minP = Math.min(...flat);
  const maxP = Math.max(...flat);
  const span = Math.max(1e-3, maxP - minP);

  return (
    <div className="bio-card p-3.5">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold text-slate-200">STFT Spectrogram (0–45 Hz)</span>
        <span className="text-[10px] font-mono text-slate-400">
          {times[0]?.toFixed(1)}s – {times[times.length - 1]?.toFixed(1)}s | {freqs[0]?.toFixed(0)}–{freqs[freqs.length - 1]?.toFixed(0)} Hz
        </span>
      </div>
      <div
        className="grid w-full h-40 rounded overflow-hidden border border-[#1E2D47]"
        style={{
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
        }}
      >
        {[...powerDb].reverse().map((row, rIdx) =>
          row.map((val, cIdx) => {
            const norm = (val - minP) / span;
            const hue = Math.round(210 - norm * 175);
            const light = Math.round(12 + norm * 48);
            return (
              <div
                key={`${rIdx}-${cIdx}`}
                style={{ backgroundColor: `hsl(${hue}, 85%, ${light}%)` }}
              />
            );
          })
        )}
      </div>
    </div>
  );
}
