"""EEG Signal Processing: Welch PSD, Band Power (Delta/Theta/Alpha/Beta/Gamma), STFT Spectrogram, and 10-20 Topographic Mapping."""
from __future__ import annotations

from typing import Any, Dict, List, Optional
import numpy as np
from scipy import signal

from app.dsp.filters import apply_pipeline_filters

EEG_BANDS = {
    "delta": (0.5, 4.0),
    "theta": (4.0, 8.0),
    "alpha": (8.0, 13.0),
    "beta": (13.0, 30.0),
    "gamma": (30.0, 45.0),
}

# Standard 2D normalized scalp coordinates (-1..1) for 10-20 electrodes
ELECTRODE_COORDS_2D: Dict[str, tuple[float, float]] = {
    "Fp1": (-0.31, 0.85), "Fp2": (0.31, 0.85),
    "F7": (-0.72, 0.52), "F3": (-0.38, 0.48), "Fz": (0.0, 0.48), "F4": (0.38, 0.48), "F8": (0.72, 0.52),
    "T3": (-0.88, 0.0), "C3": (-0.45, 0.0), "Cz": (0.0, 0.0), "C4": (0.45, 0.0), "T4": (0.88, 0.0),
    "T5": (-0.72, -0.52), "P3": (-0.38, -0.48), "Pz": (0.0, -0.48), "P4": (0.38, -0.48), "T6": (0.72, -0.52),
    "PO7": (-0.52, -0.72), "O1": (-0.31, -0.85), "Oz": (0.0, -0.88), "O2": (0.31, -0.85), "PO8": (0.52, -0.72),
}


def analyze_eeg(
    samples: np.ndarray,
    fs: float,
    channel_labels: List[str],
    highpass_hz: Optional[float] = 1.0,
    lowpass_hz: Optional[float] = 45.0,
    notch_hz: Optional[float] = 50.0,
    baseline_correct: bool = True,
) -> Dict[str, Any]:
    """Compute filtered EEG, Welch PSD, band powers, spectrogram, and 10-20 topographic values."""
    if samples.size == 0 or samples.shape[0] < 16:
        return {"error": "Insufficient EEG samples for spectral analysis"}

    res = apply_pipeline_filters(
        samples, fs,
        highpass_hz=highpass_hz,
        lowpass_hz=lowpass_hz,
        notch_hz=notch_hz,
        baseline_correct=baseline_correct,
        artifact_threshold_uv=150.0,
    )
    filt = res["filtered"]
    nperseg = min(int(fs * 2), filt.shape[0])
    freqs, psd = signal.welch(filt, fs=fs, nperseg=nperseg, axis=0)

    # Restrict frequencies to 0..50 Hz for UI plots
    freq_mask = freqs <= min(50.0, fs * 0.48)
    freqs_sub = freqs[freq_mask]
    psd_sub = psd[freq_mask, :]

    band_powers: Dict[str, Dict[str, float]] = {}
    mean_psd = np.mean(psd, axis=1)
    total_power = float(np.trapezoid(mean_psd[(freqs >= 0.5) & (freqs <= 45.0)], freqs[(freqs >= 0.5) & (freqs <= 45.0)])) + 1e-12

    for bname, (f_lo, f_hi) in EEG_BANDS.items():
        bmask = (freqs >= f_lo) & (freqs <= f_hi)
        if np.any(bmask):
            abs_p = float(np.trapezoid(mean_psd[bmask], freqs[bmask]))
            per_ch = [float(np.trapezoid(psd[bmask, c], freqs[bmask])) for c in range(filt.shape[1])]
        else:
            abs_p = 0.0
            per_ch = [0.0] * filt.shape[1]
        band_powers[bname] = {
            "absolute_uv2": round(abs_p, 3),
            "relative_pct": round((abs_p / total_power) * 100.0, 2),
            "per_channel_uv2": [round(x, 3) for x in per_ch],
        }

    # Spectrogram on average or first channel
    nperseg_sg = min(max(32, int(fs)), filt.shape[0])
    f_sg, t_sg, Sxx = signal.spectrogram(filt[:, 0], fs=fs, nperseg=nperseg_sg, noverlap=nperseg_sg // 2)
    sg_mask = f_sg <= 45.0

    # Channel quality & topographic alpha map
    channel_metrics = []
    topo_points = []
    alpha_mask = (freqs >= 8.0) & (freqs <= 13.0)
    for c, lbl in enumerate(channel_labels):
        rms_uv = float(np.sqrt(np.mean(filt[:, c] ** 2)))
        alpha_p = float(np.trapezoid(psd[alpha_mask, c], freqs[alpha_mask])) if np.any(alpha_mask) else 0.0
        quality = "good" if 2.0 <= rms_uv <= 95.0 else ("noisy" if rms_uv > 95.0 else "flat")
        channel_metrics.append({
            "label": lbl,
            "rms_uv": round(rms_uv, 2),
            "alpha_power_uv2": round(alpha_p, 3),
            "quality": quality,
        })
        if lbl in ELECTRODE_COORDS_2D:
            x, y = ELECTRODE_COORDS_2D[lbl]
            topo_points.append({"label": lbl, "x": x, "y": y, "value": round(alpha_p, 3)})

    return {
        "sampling_rate_hz": fs,
        "sample_count": int(filt.shape[0]),
        "quality_score_pct": res["quality_score"],
        "artifact_count": len(res["artifact_indices"]),
        "freqs_hz": [round(float(x), 2) for x in freqs_sub],
        "psd_mean_uv2_hz": [round(float(x), 4) for x in np.mean(psd_sub, axis=1)],
        "band_powers": band_powers,
        "channel_metrics": channel_metrics,
        "topography_alpha": topo_points,
        "spectrogram": {
            "freqs_hz": [round(float(x), 2) for x in f_sg[sg_mask]],
            "times_sec": [round(float(x), 3) for x in t_sg],
            "power_db": np.round(10.0 * np.log10(Sxx[sg_mask, :] + 1e-12), 2).tolist(),
        },
        "raw_preview": np.round(samples[-min(500, samples.shape[0]):, :].T, 3).tolist(),
        "filtered_preview": np.round(filt[-min(500, filt.shape[0]):, :].T, 3).tolist(),
        "methodology": "4th-order zero-phase Butterworth bandpass + IIR notch + Welch PSD (Hann window). Metrics are quantitative signal descriptors, not clinical diagnoses.",
    }
