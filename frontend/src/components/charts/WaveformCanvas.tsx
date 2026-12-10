"use client";

import React, { useEffect, useRef } from "react";

interface WaveformCanvasProps {
  title?: string;
  channels: number[][]; // [ch][samples]
  channelLabels: string[];
  units?: string;
  timestamps?: number[];
  visibleChannels?: boolean[];
  amplitudeScale?: number;
  height?: number;
  colors?: string[];
  eventTimestamps?: number[];
  cursorSec?: number | null;
}

const DEFAULT_COLORS = [
  "#22D3EE", "#14B8A6", "#38BDF8", "#818CF8",
  "#34D399", "#FBBF24", "#FB7185", "#A78BFA",
];

export function WaveformCanvas({
  title,
  channels,
  channelLabels,
  units = "uV",
  timestamps,
  visibleChannels,
  amplitudeScale = 1.0,
  height = 280,
  colors = DEFAULT_COLORS,
  eventTimestamps = [],
  cursorSec = null,
}: WaveformCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(300, rect.width);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Clear deep navy scientific grid
    ctx.fillStyle = "#070D1A";
    ctx.fillRect(0, 0, width, height);

    // Subtle scientific gridlines
    ctx.strokeStyle = "#132038";
    ctx.lineWidth = 1;
    const vLines = 10;
    for (let i = 1; i < vLines; i++) {
      const x = (width / vLines) * i;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }

    const activeIndices = channelLabels
      .map((_, i) => i)
      .filter((i) => !visibleChannels || visibleChannels[i] !== false);

    if (activeIndices.length === 0 || channels.length === 0) {
      ctx.fillStyle = "#64748B";
      ctx.font = "12px Inter, sans-serif";
      ctx.fillText("No active signal channels selected or stream inactive.", 16, height / 2);
      return;
    }

    const laneH = height / activeIndices.length;
    const leftPad = 74;
    const plotW = width - leftPad - 12;

    activeIndices.forEach((chIdx, laneIdx) => {
      const data = channels[chIdx] || [];
      const cy = laneH * laneIdx + laneH / 2;

      // Lane separator & baseline
      ctx.strokeStyle = "#172540";
      ctx.beginPath();
      ctx.moveTo(leftPad, cy);
      ctx.lineTo(width - 12, cy);
      ctx.stroke();

      // Label
      ctx.fillStyle = colors[chIdx % colors.length];
      ctx.font = "600 11px JetBrains Mono, monospace";
      ctx.fillText(channelLabels[chIdx] || `CH${chIdx + 1}`, 8, cy + 4);

      if (data.length < 2) return;

      // Auto-range per lane normalized with user amplitudeScale
      let minV = Infinity;
      let maxV = -Infinity;
      for (let i = 0; i < data.length; i++) {
        if (data[i] < minV) minV = data[i];
        if (data[i] > maxV) maxV = data[i];
      }
      const meanV = (minV + maxV) / 2;
      const halfSpan = Math.max(1e-6, (maxV - minV) / 2);
      const scaleY = ((laneH * 0.4) / halfSpan) * amplitudeScale;

      ctx.strokeStyle = colors[chIdx % colors.length];
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < data.length; i++) {
        const x = leftPad + (i / (data.length - 1)) * plotW;
        const y = cy - (data[i] - meanV) * scaleY;
        const clampedY = Math.max(laneH * laneIdx + 2, Math.min(laneH * (laneIdx + 1) - 2, y));
        if (i === 0) ctx.moveTo(x, clampedY);
        else ctx.lineTo(x, clampedY);
      }
      ctx.stroke();
    });

    // Event markers (e.g., TMS trigger pulses)
    if (timestamps && timestamps.length > 1 && eventTimestamps.length > 0) {
      const t0 = timestamps[0];
      const t1 = timestamps[timestamps.length - 1];
      const span = Math.max(1e-6, t1 - t0);
      eventTimestamps.forEach((et) => {
        if (et >= t0 && et <= t1) {
          const x = leftPad + ((et - t0) / span) * plotW;
          ctx.strokeStyle = "#F43F5E";
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, height);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      });
    }

    // Playback / inspection cursor
    if (cursorSec !== null && timestamps && timestamps.length > 1) {
      const t0 = timestamps[0];
      const t1 = timestamps[timestamps.length - 1];
      const span = Math.max(1e-6, t1 - t0);
      if (cursorSec >= t0 && cursorSec <= t1) {
        const x = leftPad + ((cursorSec - t0) / span) * plotW;
        ctx.strokeStyle = "#FBBF24";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
    }

    // Units tag
    ctx.fillStyle = "#64748B";
    ctx.font = "10px JetBrains Mono, monospace";
    ctx.fillText(`Units: ${units}`, width - 85, 14);
  }, [channels, channelLabels, units, timestamps, visibleChannels, amplitudeScale, height, colors, eventTimestamps, cursorSec]);

  return (
    <div className="w-full">
      {title && (
        <div className="text-xs font-semibold text-slate-300 mb-1.5 flex items-center justify-between">
          <span>{title}</span>
        </div>
      )}
      <canvas
        ref={canvasRef}
        style={{ width: "100%", height: `${height}px` }}
        className="rounded-lg border border-[#1E2D47] block"
      />
    </div>
  );
}
