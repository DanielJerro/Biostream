"""TMS Trigger Synchronization & Event-Related EEG Epoching (with explicit EM artifact flagging)."""
from __future__ import annotations

from typing import Any, Dict, List
import numpy as np


def compute_tms_erp_epoch(
    eeg_samples: np.ndarray,
    eeg_fs: float,
    eeg_t_session_ns: np.ndarray,
    trigger_events: List[Dict[str, Any]],
    pre_ms: float = 200.0,
    post_ms: float = 500.0,
    artifact_blanking_ms: float = 15.0,
    channel_index: int = 2,  # C3 default
) -> Dict[str, Any]:
    """Extract event-locked EEG epochs around real or DEMO TMS trigger timestamps."""
    pre_n = int((pre_ms / 1000.0) * eeg_fs)
    post_n = int((post_ms / 1000.0) * eeg_fs)
    epoch_len = pre_n + post_n
    time_axis_ms = [round(((i - pre_n) / eeg_fs) * 1000.0, 2) for i in range(epoch_len)]

    if eeg_samples.size == 0 or len(eeg_t_session_ns) < epoch_len or not trigger_events:
        return {
            "epoch_count": 0,
            "time_axis_ms": time_axis_ms,
            "mean_epoch_uv": [],
            "artifact_window_ms": [0.0, artifact_blanking_ms],
            "warning": "No aligned TMS trigger events within current EEG buffer.",
        }

    ch = eeg_samples[:, min(channel_index, eeg_samples.shape[1] - 1)]
    epochs = []
    itis = []
    prev_ns = None

    for ev in trigger_events:
        t_ev = int(ev.get("t_session_ns", 0))
        if prev_ns is not None:
            itis.append(round((t_ev - prev_ns) / 1e6, 2))
        prev_ns = t_ev

        idx = int(np.searchsorted(eeg_t_session_ns, t_ev))
        if idx - pre_n >= 0 and idx + post_n <= len(ch):
            ep = ch[idx - pre_n : idx + post_n]
            # Baseline correct against pre-stimulus interval
            baseline = np.mean(ep[:pre_n]) if pre_n > 0 else 0.0
            epochs.append(ep - baseline)

    if not epochs:
        return {
            "epoch_count": 0,
            "time_axis_ms": time_axis_ms,
            "mean_epoch_uv": [],
            "artifact_window_ms": [0.0, artifact_blanking_ms],
            "warning": "Trigger events fall outside available EEG window bounds.",
        }

    arr = np.vstack(epochs)
    mean_ep = np.mean(arr, axis=0)
    return {
        "epoch_count": int(arr.shape[0]),
        "time_axis_ms": time_axis_ms,
        "mean_epoch_uv": [round(float(x), 3) for x in mean_ep],
        "itis_ms": itis,
        "artifact_window_ms": [0.0, artifact_blanking_ms],
        "artifact_notice": f"Samples within 0 to +{artifact_blanking_ms} ms post-pulse are flagged as potential TMS electromagnetic / amplifier saturation artifact and must not be interpreted as cortical activity.",
    }
