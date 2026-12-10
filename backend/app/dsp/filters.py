"""Shared scientific signal filtering, baseline removal, and artifact flagging."""
from __future__ import annotations

from typing import Any, Dict, List, Optional
import numpy as np
from scipy import signal


def apply_pipeline_filters(
    data: np.ndarray,
    fs: float,
    highpass_hz: Optional[float] = None,
    lowpass_hz: Optional[float] = None,
    notch_hz: Optional[float] = None,
    baseline_correct: bool = True,
    artifact_threshold_uv: Optional[float] = None,
) -> Dict[str, Any]:
    """Apply configurable Butterworth & IIR notch filters along axis=0 (samples x channels)."""
    if data.size == 0:
        return {"filtered": data, "artifact_indices": [], "quality_score": 0.0}

    nyq = 0.5 * fs
    out = data.astype(np.float64, copy=True)

    if baseline_correct:
        out = out - np.mean(out, axis=0, keepdims=True)

    # Validate cutoffs safely against Nyquist
    if highpass_hz is not None and 0 < highpass_hz < nyq * 0.95:
        if lowpass_hz is not None and highpass_hz < lowpass_hz < nyq * 0.95:
            sos = signal.butter(4, [highpass_hz / nyq, lowpass_hz / nyq], btype="bandpass", output="sos")
        else:
            sos = signal.butter(4, highpass_hz / nyq, btype="highpass", output="sos")
        if out.shape[0] > 15:
            out = signal.sosfiltfilt(sos, out, axis=0)
    elif lowpass_hz is not None and 0 < lowpass_hz < nyq * 0.95:
        sos = signal.butter(4, lowpass_hz / nyq, btype="lowpass", output="sos")
        if out.shape[0] > 15:
            out = signal.sosfiltfilt(sos, out, axis=0)

    if notch_hz is not None and 0 < notch_hz < nyq * 0.95 and out.shape[0] > 15:
        b, a = signal.iirnotch(notch_hz / nyq, Q=30.0)
        out = signal.filtfilt(b, a, out, axis=0)

    artifact_indices: List[int] = []
    if artifact_threshold_uv is not None and artifact_threshold_uv > 0:
        mask = np.any(np.abs(out) > artifact_threshold_uv, axis=1)
        artifact_indices = np.where(mask)[0].tolist()

    clean_ratio = 1.0 - (len(artifact_indices) / max(1, out.shape[0]))
    return {
        "filtered": out,
        "artifact_indices": artifact_indices,
        "quality_score": round(float(clean_ratio * 100.0), 1),
    }
