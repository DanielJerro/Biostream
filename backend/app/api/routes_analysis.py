"""Real-Time & Recorded Signal Processing and Biomechanical Analysis API endpoints."""
from __future__ import annotations

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
import h5py
import numpy as np

from app.biomechanics.kinematics import (
    analyze_sitting_posture,
    analyze_standing_posture,
    analyze_walking_gait,
    compute_joint_angles_series,
)
from app.devices.registry import device_registry
from app.dsp.ecg import analyze_ecg
from app.dsp.eeg import analyze_eeg
from app.dsp.emg import analyze_emg
from app.dsp.eye import analyze_eye_tracking
from app.dsp.tms import compute_tms_erp_epoch
from app.engine.acquisition import acquisition_engine
from app.security.auth import require_permission
from app.storage.database import get_db

router = APIRouter(prefix="/api/analysis", tags=["Analysis"])


def _load_modality_samples(modality: str, session_id: Optional[str], seconds: float = 6.0):
    """Fetch samples either from a saved HDF5 session or live acquisition ring buffer."""
    if session_id:
        with get_db() as conn:
            row = conn.execute("SELECT hdf5_path FROM sessions WHERE id = ?", (session_id,)).fetchone()
        if not row or not row["hdf5_path"]:
            raise HTTPException(status_code=404, detail="Session archive not found")
        with h5py.File(row["hdf5_path"], "r") as f:
            if modality not in f["raw"]:
                raise HTTPException(status_code=404, detail=f"Modality '{modality}' not recorded in session")
            grp = f["raw"][modality]
            import json
            return (
                grp["samples"][:],
                float(grp.attrs["sampling_rate_hz"]),
                json.loads(str(grp.attrs["channel_labels"])),
                grp["t_session_ns"][:],
                bool(grp.attrs["is_simulated"]),
            )

    # Live buffer lookup
    for dev in device_registry.list_devices():
        if dev["category"] == modality and dev["status"].startswith("connected"):
            buf = acquisition_engine.buffers.get(dev["id"])
            if buf:
                n = int(seconds * dev["sampling_rate_hz"])
                samples, t_ses = buf.get_latest(n)
                if len(samples) > 0:
                    return samples, float(dev["sampling_rate_hz"]), dev["channel_labels"], t_ses, dev["is_simulated"]
    raise HTTPException(status_code=404, detail=f"No live or recorded stream available for '{modality}'. Connect a device or enable Demo Mode.")


@router.get("/eeg")
def run_eeg_analysis(
    session_id: Optional[str] = None,
    highpass_hz: Optional[float] = Query(1.0),
    lowpass_hz: Optional[float] = Query(45.0),
    notch_hz: Optional[float] = Query(50.0),
    baseline_correct: bool = Query(True),
    user=Depends(require_permission("sessions:read")),
):
    samples, fs, labels, _, is_sim = _load_modality_samples("eeg", session_id)
    res = analyze_eeg(samples, fs, labels, highpass_hz, lowpass_hz, notch_hz, baseline_correct)
    res["is_simulated"] = is_sim
    return res


@router.get("/emg")
def run_emg_analysis(
    session_id: Optional[str] = None,
    highpass_hz: float = Query(20.0),
    lowpass_hz: float = Query(450.0),
    notch_hz: float = Query(50.0),
    rms_window_ms: float = Query(100.0),
    user=Depends(require_permission("sessions:read")),
):
    samples, fs, labels, _, is_sim = _load_modality_samples("emg", session_id)
    res = analyze_emg(samples, fs, labels, highpass_hz, lowpass_hz, notch_hz, rms_window_ms)
    res["is_simulated"] = is_sim
    return res


@router.get("/ecg")
def run_ecg_analysis(
    session_id: Optional[str] = None,
    lead_index: int = Query(0, ge=0),
    user=Depends(require_permission("sessions:read")),
):
    samples, fs, _, _, is_sim = _load_modality_samples("ecg", session_id, seconds=12.0)
    res = analyze_ecg(samples, fs, lead_index)
    res["is_simulated"] = is_sim
    return res


@router.get("/tms")
def run_tms_analysis(
    session_id: Optional[str] = None,
    pre_ms: float = Query(200.0, ge=50.0, le=1000.0),
    post_ms: float = Query(500.0, ge=100.0, le=2000.0),
    artifact_blanking_ms: float = Query(15.0, ge=0.0, le=50.0),
    channel_index: int = Query(2, ge=0),
    user=Depends(require_permission("sessions:read")),
):
    samples, fs, labels, t_ses, is_sim = _load_modality_samples("eeg", session_id, seconds=20.0)
    events = list(acquisition_engine.events_log)
    if session_id:
        with get_db() as conn:
            rows = conn.execute("SELECT * FROM trigger_events WHERE session_id = ?", (session_id,)).fetchall()
        events = [dict(r) for r in rows]
    res = compute_tms_erp_epoch(samples, fs, t_ses, events, pre_ms, post_ms, artifact_blanking_ms, channel_index)
    res["channel_label"] = labels[min(channel_index, len(labels) - 1)]
    res["events"] = events[-25:]
    res["is_simulated"] = is_sim
    return res


@router.get("/eye")
def run_eye_analysis(
    session_id: Optional[str] = None,
    user=Depends(require_permission("sessions:read")),
):
    samples, fs, _, _, is_sim = _load_modality_samples("eye_tracker", session_id, seconds=10.0)
    res = analyze_eye_tracking(samples, fs)
    res["is_simulated"] = is_sim
    return res


@router.get("/biomechanics/joints")
def run_joint_analysis(session_id: Optional[str] = None, user=Depends(require_permission("sessions:read"))):
    samples, fs, _, _, is_sim = _load_modality_samples("motion_capture", session_id, seconds=8.0)
    res = compute_joint_angles_series(samples, fs)
    res["is_simulated"] = is_sim
    return res


@router.get("/biomechanics/standing")
def run_standing_analysis(session_id: Optional[str] = None, user=Depends(require_permission("sessions:read"))):
    samples, fs, _, _, is_sim = _load_modality_samples("motion_capture", session_id, seconds=8.0)
    force_samples = None
    try:
        force_samples, _, _, _, _ = _load_modality_samples("force_plate", session_id, seconds=8.0)
    except HTTPException:
        pass
    res = analyze_standing_posture(samples, force_samples)
    res["is_simulated"] = is_sim
    return res


@router.get("/biomechanics/sitting")
def run_sitting_analysis(session_id: Optional[str] = None, user=Depends(require_permission("sessions:read"))):
    samples, fs, _, _, is_sim = _load_modality_samples("motion_capture", session_id, seconds=8.0)
    res = analyze_sitting_posture(samples)
    res["is_simulated"] = is_sim
    return res


@router.get("/biomechanics/walking")
def run_walking_analysis(session_id: Optional[str] = None, user=Depends(require_permission("sessions:read"))):
    samples, fs, _, _, is_sim = _load_modality_samples("motion_capture", session_id, seconds=8.0)
    force_samples = None
    try:
        force_samples, _, _, _, _ = _load_modality_samples("force_plate", session_id, seconds=8.0)
    except HTTPException:
        pass
    res = analyze_walking_gait(samples, fs, force_samples)
    res["is_simulated"] = is_sim
    return res


@router.get("/multimodal")
def run_multimodal_correlation(session_id: Optional[str] = None, user=Depends(require_permission("sessions:read"))):
    """Correlate available EMG activation, ECG heart rate, and Gait/EEG power on a shared summary."""
    summary: dict = {"modalities": {}, "note": "Observed statistical co-variation; correlation does not imply causation."}
    for mod, fn in (("eeg", lambda s, f, l: analyze_eeg(s, f, l)), ("emg", lambda s, f, l: analyze_emg(s, f, l)), ("ecg", lambda s, f, l: analyze_ecg(s, f))):
        try:
            s, f, l, _, is_sim = _load_modality_samples(mod, session_id, seconds=8.0)
            summary["modalities"][mod] = {"is_simulated": is_sim, "data": fn(s, f, l)}
        except HTTPException:
            summary["modalities"][mod] = {"available": False}
    try:
        ms, mf, _, _, is_sim = _load_modality_samples("motion_capture", session_id, seconds=8.0)
        summary["modalities"]["walking"] = {"is_simulated": is_sim, "data": analyze_walking_gait(ms, mf)}
    except HTTPException:
        summary["modalities"]["walking"] = {"available": False}
    return summary
