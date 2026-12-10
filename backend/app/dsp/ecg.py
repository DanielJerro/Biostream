"""ECG Signal Processing: Baseline Wander Removal, R-Peak Detection, HR, RR Intervals, Time/Frequency HRV."""
from __future__ import annotations

from typing import Any, Dict
import numpy as np
from scipy import signal

from app.dsp.filters import apply_pipeline_filters


def analyze_ecg(samples: np.ndarray, fs: float, lead_index: int = 0) -> Dict[str, Any]:
    """Perform algorithmic R-peak detection and HRV extraction (non-diagnostic)."""
    if samples.size == 0 or samples.shape[0] < int(fs * 1.5):
        return {"error": "Need at least 1.5 seconds of ECG data for R-peak & HRV analysis"}

    sig = samples[:, min(lead_index, samples.shape[1] - 1) : min(lead_index, samples.shape[1] - 1) + 1]
    res = apply_pipeline_filters(
        sig, fs,
        highpass_hz=0.5,
        lowpass_hz=min(40.0, fs * 0.45),
        notch_hz=50.0,
        baseline_correct=True,
    )
    clean = res["filtered"][:, 0]

    # QRS enhancement (bandpass 5-18 Hz + squared derivative)
    nyq = 0.5 * fs
    sos_qrs = signal.butter(2, [5.0 / nyq, min(18.0, nyq * 0.9) / nyq], btype="bandpass", output="sos")
    qrs = signal.sosfiltfilt(sos_qrs, clean)
    energy = np.diff(qrs, prepend=qrs[0]) ** 2
    win = max(3, int(0.12 * fs))
    mwi = np.convolve(energy, np.ones(win) / win, mode="same")

    min_dist = max(1, int(0.32 * fs))  # max ~187 BPM physiological refractory guard
    prom = float(np.mean(mwi) + 0.5 * np.std(mwi))
    peaks, _ = signal.find_peaks(mwi, distance=min_dist, prominence=max(prom, 1e-6))

    # Refine peaks to local maximum of clean ECG within +/- 40 ms
    refine_r = max(1, int(0.04 * fs))
    r_peaks = []
    for p in peaks:
        lo, hi = max(0, p - refine_r), min(len(clean), p + refine_r + 1)
        r_peaks.append(int(lo + np.argmax(clean[lo:hi])))

    rr_ms = (np.diff(r_peaks) / fs) * 1000.0 if len(r_peaks) >= 2 else np.array([])
    # Filter ectopic/outlier jumps for clean HRV summary
    valid_rr = rr_ms[(rr_ms >= 300.0) & (rr_ms <= 2000.0)]

    hr_bpm = float(60000.0 / np.mean(valid_rr)) if len(valid_rr) > 0 else 0.0
    sdnn_ms = float(np.std(valid_rr, ddof=1)) if len(valid_rr) >= 2 else 0.0
    diff_rr = np.diff(valid_rr) if len(valid_rr) >= 2 else np.array([])
    rmssd_ms = float(np.sqrt(np.mean(diff_rr ** 2))) if len(diff_rr) > 0 else 0.0
    pnn50_pct = float(np.mean(np.abs(diff_rr) > 50.0) * 100.0) if len(diff_rr) > 0 else 0.0

    # Frequency-domain HRV (interpolated RR series at 4 Hz)
    lf_power, hf_power, lf_hf = 0.0, 0.0, 0.0
    if len(valid_rr) >= 6:
        t_rr = np.cumsum(valid_rr) / 1000.0
        t_interp = np.arange(t_rr[0], t_rr[-1], 0.25)
        if len(t_interp) >= 16:
            rr_interp = np.interp(t_interp, t_rr, valid_rr) - np.mean(valid_rr)
            f_hrv, p_hrv = signal.welch(rr_interp, fs=4.0, nperseg=min(len(rr_interp), 64))
            lf_mask = (f_hrv >= 0.04) & (f_hrv < 0.15)
            hf_mask = (f_hrv >= 0.15) & (f_hrv <= 0.40)
            lf_power = float(np.trapezoid(p_hrv[lf_mask], f_hrv[lf_mask])) if np.any(lf_mask) else 0.0
            hf_power = float(np.trapezoid(p_hrv[hf_mask], f_hrv[hf_mask])) if np.any(hf_mask) else 0.0
            lf_hf = lf_power / hf_power if hf_power > 1e-9 else 0.0

    step = max(1, len(clean) // 600)
    return {
        "sampling_rate_hz": fs,
        "r_peak_count": len(r_peaks),
        "r_peak_indices": r_peaks,
        "heart_rate_bpm": round(hr_bpm, 1),
        "mean_rr_ms": round(float(np.mean(valid_rr)), 1) if len(valid_rr) else 0.0,
        "rr_intervals_ms": [round(float(x), 1) for x in valid_rr],
        "hrv_time_domain": {
            "sdnn_ms": round(sdnn_ms, 2),
            "rmssd_ms": round(rmssd_ms, 2),
            "pnn50_pct": round(pnn50_pct, 2),
        },
        "hrv_frequency_domain": {
            "lf_ms2": round(lf_power, 2),
            "hf_ms2": round(hf_power, 2),
            "lf_hf_ratio": round(lf_hf, 2),
        },
        "waveform_mv": [round(float(x), 4) for x in clean[::step]],
        "timestamps_sec": [round(float(i / fs), 4) for i in range(0, len(clean), step)],
        "disclaimer": "ALGORITHMIC ESTIMATE ONLY — Automated R-peak and HRV metrics are research computations, not confirmed clinical diagnoses.",
    }
