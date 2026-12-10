"""EMG Signal Processing: Rectification, Moving RMS, iEMG, Activation Timing, Median/Mean Frequency."""
from __future__ import annotations

from typing import Any, Dict, List
import numpy as np
from scipy import signal

from app.dsp.filters import apply_pipeline_filters


def analyze_emg(
    samples: np.ndarray,
    fs: float,
    channel_labels: List[str],
    highpass_hz: float = 20.0,
    lowpass_hz: float = 450.0,
    notch_hz: float = 50.0,
    rms_window_ms: float = 100.0,
) -> Dict[str, Any]:
    """Compute EMG envelope, iEMG, burst onset/duration, and spectral MDF/MNF."""
    if samples.size == 0 or samples.shape[0] < 32:
        return {"error": "Insufficient EMG samples for analysis"}

    res = apply_pipeline_filters(
        samples, fs,
        highpass_hz=highpass_hz,
        lowpass_hz=min(lowpass_hz, fs * 0.45),
        notch_hz=notch_hz,
        baseline_correct=True,
        artifact_threshold_uv=1200.0,
    )
    filt = res["filtered"]
    rectified = np.abs(filt)

    win_n = max(3, int((rms_window_ms / 1000.0) * fs))
    kernel = np.ones(win_n, dtype=np.float64) / win_n
    rms_env = np.zeros_like(rectified)
    for c in range(rectified.shape[1]):
        rms_env[:, c] = np.sqrt(np.convolve(filt[:, c] ** 2, kernel, mode="same"))

    channel_stats = []
    for c, lbl in enumerate(channel_labels):
        ch_rect = rectified[:, c]
        ch_rms = rms_env[:, c]
        iemg = float(np.trapezoid(ch_rect, dx=1.0 / fs))
        mean_amp = float(np.mean(ch_rect))
        peak_amp = float(np.max(ch_rms))

        # Muscle activation threshold = mean + 1.5 * std of baseline floor
        thresh = float(np.percentile(ch_rms, 25) + 0.25 * (peak_amp - np.percentile(ch_rms, 25)))
        active_mask = ch_rms > max(thresh, 10.0)
        act_duration_s = float(np.sum(active_mask) / fs)

        # Welch PSD for Median Frequency (MDF) & Mean Frequency (MNF)
        nperseg = min(int(fs), filt.shape[0])
        freqs, psd = signal.welch(filt[:, c], fs=fs, nperseg=nperseg)
        valid = (freqs >= 10.0) & (freqs <= min(450.0, fs * 0.45))
        f_v, p_v = freqs[valid], psd[valid]
        total_p = float(np.sum(p_v)) + 1e-12
        mnf = float(np.sum(f_v * p_v) / total_p)
        cum_p = np.cumsum(p_v)
        mdf_idx = int(np.searchsorted(cum_p, cum_p[-1] * 0.5)) if len(cum_p) > 0 else 0
        mdf = float(f_v[min(mdf_idx, len(f_v) - 1)]) if len(f_v) > 0 else 0.0

        channel_stats.append({
            "label": lbl,
            "mean_rectified_uv": round(mean_amp, 2),
            "peak_rms_uv": round(peak_amp, 2),
            "iemg_uv_s": round(iemg, 2),
            "activation_duration_sec": round(act_duration_s, 3),
            "activation_pct": round(float(np.mean(active_mask) * 100.0), 1),
            "mean_freq_hz": round(mnf, 2),
            "median_freq_hz": round(mdf, 2),
        })

    step = max(1, filt.shape[0] // 400)
    return {
        "sampling_rate_hz": fs,
        "quality_score_pct": res["quality_score"],
        "channels": channel_stats,
        "raw_preview": np.round(samples[::step, :].T, 2).tolist(),
        "rectified_preview": np.round(rectified[::step, :].T, 2).tolist(),
        "rms_envelope_preview": np.round(rms_env[::step, :].T, 2).tolist(),
        "methodology": "Bandpass (20-450 Hz) + 50 Hz notch + full-wave rectification + moving RMS envelope + Welch MDF/MNF.",
    }
