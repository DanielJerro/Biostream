"""Eye Tracking Processing: I-VT Fixation/Saccade Classification, Blink Detection, and 2D Heatmap."""
from __future__ import annotations

from typing import Any, Dict, List
import numpy as np


def analyze_eye_tracking(samples: np.ndarray, fs: float = 120.0) -> Dict[str, Any]:
    """Process [Gaze_X, Gaze_Y, Pupil_L_mm, Pupil_R_mm, Confidence] using I-VT velocity thresholding."""
    if samples.size == 0 or samples.shape[0] < 10:
        return {"error": "Insufficient eye-tracking samples"}

    gx = samples[:, 0]
    gy = samples[:, 1]
    pupil_l = samples[:, 2]
    pupil_r = samples[:, 3]
    conf = samples[:, 4]

    dt = 1.0 / max(1.0, fs)
    # Approximate angular velocity assuming ~45 deg horizontal FOV across normalized [0..1]
    dx = np.diff(gx, prepend=gx[0]) * 45.0
    dy = np.diff(gy, prepend=gy[0]) * 30.0
    vel_deg_s = np.sqrt(dx ** 2 + dy ** 2) / dt

    blink_mask = (conf < 0.25) | (pupil_l <= 0.1)
    saccade_mask = (~blink_mask) & (vel_deg_s >= 35.0)
    fixation_mask = (~blink_mask) & (~saccade_mask)

    def extract_runs(mask: np.ndarray, label: str, min_samples: int) -> List[Dict[str, Any]]:
        events = []
        in_run = False
        start = 0
        for i, val in enumerate(mask):
            if val and not in_run:
                in_run = True
                start = i
            elif not val and in_run:
                in_run = False
                if i - start >= min_samples:
                    events.append({
                        "type": label,
                        "start_sec": round(start / fs, 3),
                        "duration_ms": round(((i - start) / fs) * 1000.0, 1),
                        "gaze_x": round(float(np.mean(gx[start:i])), 4),
                        "gaze_y": round(float(np.mean(gy[start:i])), 4),
                        "peak_velocity_deg_s": round(float(np.max(vel_deg_s[start:i])), 1),
                    })
        if in_run and len(mask) - start >= min_samples:
            events.append({
                "type": label,
                "start_sec": round(start / fs, 3),
                "duration_ms": round(((len(mask) - start) / fs) * 1000.0, 1),
                "gaze_x": round(float(np.mean(gx[start:])), 4),
                "gaze_y": round(float(np.mean(gy[start:])), 4),
                "peak_velocity_deg_s": round(float(np.max(vel_deg_s[start:])), 1),
            })
        return events

    fixations = extract_runs(fixation_mask, "fixation", max(2, int(0.08 * fs)))
    saccades = extract_runs(saccade_mask, "saccade", 2)
    blinks = extract_runs(blink_mask, "blink", 2)

    # 12x8 2D gaze heatmap density
    hist, _, _ = np.histogram2d(gx[~blink_mask], gy[~blink_mask], bins=[12, 8], range=[[0, 1], [0, 1]])

    valid_pupil_l = pupil_l[~blink_mask]
    valid_pupil_r = pupil_r[~blink_mask]
    return {
        "sampling_rate_hz": fs,
        "sample_count": int(samples.shape[0]),
        "mean_confidence": round(float(np.mean(conf)), 3),
        "mean_pupil_l_mm": round(float(np.mean(valid_pupil_l)), 2) if len(valid_pupil_l) else 0.0,
        "mean_pupil_r_mm": round(float(np.mean(valid_pupil_r)), 2) if len(valid_pupil_r) else 0.0,
        "fixation_count": len(fixations),
        "saccade_count": len(saccades),
        "blink_count": len(blinks),
        "mean_fixation_ms": round(float(np.mean([e["duration_ms"] for e in fixations])), 1) if fixations else 0.0,
        "fixations": fixations[-25:],
        "saccades": saccades[-25:],
        "blinks": blinks[-25:],
        "heatmap_12x8": hist.T.astype(int).tolist(),
        "scanpath": [
            {"x": round(float(gx[i]), 4), "y": round(float(gy[i]), 4)}
            for i in range(0, len(gx), max(1, len(gx) // 120))
            if not blink_mask[i]
        ],
    }
