"""Comprehensive integration & scientific DSP test suite for BIOSTREAM backend."""
from __future__ import annotations

import os
from pathlib import Path
import time

import numpy as np
import pytest
from fastapi.testclient import TestClient

# Use isolated temp data dir for test runs
TEST_DATA_DIR = Path(__file__).resolve().parent / "_test_data"
os.environ["BIOSTREAM_DATA_DIR"] = str(TEST_DATA_DIR)
os.environ["BIOSTREAM_DB_PATH"] = str(TEST_DATA_DIR / "test_biostream.db")

from app.main import app  # noqa: E402
from app.biomechanics.kinematics import (  # noqa: E402
    analyze_sitting_posture,
    analyze_standing_posture,
    analyze_walking_gait,
    compute_joint_angles_series,
)
from app.devices.demo_simulator import DemoDeviceAdapter  # noqa: E402
from app.devices.registry import device_registry  # noqa: E402
from app.dsp.ecg import analyze_ecg  # noqa: E402
from app.dsp.eeg import analyze_eeg  # noqa: E402
from app.dsp.emg import analyze_emg  # noqa: E402
from app.dsp.eye import analyze_eye_tracking  # noqa: E402
from app.dsp.tms import compute_tms_erp_epoch  # noqa: E402
from app.engine.sync_engine import MultimodalSyncEngine  # noqa: E402


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def _auth_header(client: TestClient, username: str = "admin", password: str = "Biostream#2026"):
    resp = client.post("/api/auth/login", json={"username": username, "password": password})
    assert resp.status_code == 200
    return {"Authorization": f"Bearer {resp.json()['access_token']}"}


def test_health_and_auth(client: TestClient):
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["product"] == "BIOSTREAM"

    bad = client.post("/api/auth/login", json={"username": "admin", "password": "wrong"})
    assert bad.status_code == 401

    unauth = client.get("/api/devices")
    assert unauth.status_code == 401

    headers = _auth_header(client)
    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["role"] == "admin"


def test_real_hardware_never_fabricated(client: TestClient):
    headers = _auth_header(client)
    # Trying to connect a physical stub without hardware must fail cleanly (503) rather than fake connected
    resp = client.post("/api/devices/hw-tms-ttl/connect", headers=headers)
    assert resp.status_code == 503

    devices = client.get("/api/devices", headers=headers).json()
    hw = next(d for d in devices if d["id"] == "hw-tms-ttl")
    assert hw["status"] == "disconnected"
    assert hw["is_simulated"] is False


def test_dsp_algorithms_scientific_outputs():
    fs_eeg = 250.0
    t = np.arange(0, 4.0, 1.0 / fs_eeg)
    # Pure 10 Hz alpha wave across 8 channels
    eeg = np.tile((25.0 * np.sin(2 * np.pi * 10.0 * t))[:, None], (1, 8))
    res_eeg = analyze_eeg(eeg, fs_eeg, ["Fp1", "Fp2", "C3", "C4", "P3", "P4", "O1", "O2"])
    assert res_eeg["band_powers"]["alpha"]["relative_pct"] > 70.0
    assert len(res_eeg["topography_alpha"]) == 8

    # EMG burst
    fs_emg = 1000.0
    t_emg = np.arange(0, 2.0, 1.0 / fs_emg)
    emg = np.random.default_rng(42).normal(0, 50.0, size=(len(t_emg), 2))
    res_emg = analyze_emg(emg, fs_emg, ["L_Tibialis", "R_Tibialis"])
    assert len(res_emg["channels"]) == 2
    assert res_emg["channels"][0]["median_freq_hz"] > 20.0

    # ECG ~60 BPM (1 Hz R-peaks)
    fs_ecg = 500.0
    t_ecg = np.arange(0, 6.0, 1.0 / fs_ecg)
    phase = (t_ecg * 1.0) % 1.0
    ecg = (1.2 * np.exp(-((phase - 0.3) ** 2) / (2 * 0.008 ** 2)))[:, None]
    res_ecg = analyze_ecg(ecg, fs_ecg)
    assert 55.0 <= res_ecg["heart_rate_bpm"] <= 65.0
    assert "ALGORITHMIC ESTIMATE ONLY" in res_ecg["disclaimer"]

    # TMS Epoching
    t_ns = (t * 1e9).astype(np.int64)
    tms = compute_tms_erp_epoch(eeg, fs_eeg, t_ns, [{"t_session_ns": int(2.0 * 1e9)}])
    assert tms["epoch_count"] == 1
    assert tms["artifact_window_ms"] == [0.0, 15.0]

    # Eye tracking I-VT (fixation -> 50ms saccade -> fixation)
    eye = np.column_stack([
        np.concatenate([np.full(120, 0.2), np.linspace(0.2, 0.8, 6), np.full(120, 0.8)]),
        np.full(246, 0.5),
        np.full(246, 3.5),
        np.full(246, 3.5),
        np.full(246, 0.95),
    ])
    res_eye = analyze_eye_tracking(eye, 120.0)
    assert res_eye["fixation_count"] >= 2
    assert res_eye["saccade_count"] >= 1


def test_biomechanics_standing_sitting_walking():
    t = np.arange(0, 3.0, 1.0 / 60.0)
    walk_frames = np.array([DemoDeviceAdapter._compute_pose_xyz(ti, 0.95, "walking").reshape(-1) for ti in t])
    stand_frames = np.array([DemoDeviceAdapter._compute_pose_xyz(ti, 0.95, "standing").reshape(-1) for ti in t])
    sit_frames = np.array([DemoDeviceAdapter._compute_pose_xyz(ti, 0.95, "sitting").reshape(-1) for ti in t])

    joints = compute_joint_angles_series(walk_frames, 60.0)
    assert joints["summary"]["knee_l"]["rom_deg"] > 20.0

    stand = analyze_standing_posture(stand_frames)
    assert stand["mode"] == "standing"
    assert stand["parameters"]["com_sway_ellipse_area_cm2"]["estimated"] is True

    sit = analyze_sitting_posture(sit_frames)
    assert sit["mode"] == "sitting"
    assert sit["parameters"]["knee_flexion_left_deg"]["value"] > 60.0

    walk = analyze_walking_gait(walk_frames, 60.0)
    assert len(walk["gait_phases"]) == 8
    assert walk["spatiotemporal"]["cadence_spm"] > 60.0


def test_sync_engine_preserves_device_timestamps():
    sync = MultimodalSyncEngine()
    t_dev = np.array([1_000_000_000, 1_004_000_000, 1_008_000_000], dtype=np.int64)
    t_ses = sync.normalize_timestamps("demo-eeg-01", "eeg", 250.0, t_dev)
    assert len(t_ses) == 3
    assert int(t_ses[1] - t_ses[0]) == 4_000_000
    assert "demo-eeg-01" in sync.get_summary()["streams"]


def test_end_to_end_recording_playback_export_and_report(client: TestClient):
    headers = _auth_header(client)

    # Connect all simulated devices
    r_conn = client.post("/api/devices/demo/connect-all", headers=headers)
    assert r_conn.status_code == 200
    assert r_conn.json()["is_simulated"] is True

    # Start recording
    r_start = client.post(
        "/api/sessions/recording/start",
        json={"subject_id": 1, "project_id": 1, "assessment_mode": "walking", "notes": "Automated integration test"},
        headers=headers,
    )
    assert r_start.status_code == 200
    session_id = r_start.json()["session_id"]

    # Wait briefly for acquisition loop to buffer and write HDF5 samples
    time.sleep(1.5)

    # Pause & Resume
    assert client.post("/api/sessions/recording/pause", headers=headers).status_code == 200
    assert client.post("/api/sessions/recording/resume", headers=headers).status_code == 200
    time.sleep(0.5)

    # Stop & Save
    r_stop = client.post("/api/sessions/recording/stop", json={"discard": False}, headers=headers)
    assert r_stop.status_code == 200
    assert r_stop.json()["status"] == "saved"
    assert r_stop.json()["sample_count"] > 0

    # Playback window
    r_play = client.get(f"/api/sessions/{session_id}/playback?stream_key=eeg&start_sec=0&duration_sec=5", headers=headers)
    assert r_play.status_code == 200
    assert len(r_play.json()["channel_labels"]) == 8

    # CSV export
    r_csv = client.get(f"/api/reports/export/{session_id}?stream_key=eeg&fmt=csv", headers=headers)
    assert r_csv.status_code == 200
    assert "t_session_sec" in r_csv.text

    # EDF+ export
    r_edf = client.get(f"/api/reports/export/{session_id}?stream_key=eeg&fmt=edf", headers=headers)
    assert r_edf.status_code == 200
    assert len(r_edf.content) > 256

    # PDF Report generation & download
    r_rep = client.post("/api/reports/generate", json={"session_id": session_id, "report_type": "multimodal"}, headers=headers)
    assert r_rep.status_code == 200
    dl_url = r_rep.json()["download_url"]
    r_pdf = client.get(dl_url, headers=headers)
    assert r_pdf.status_code == 200
    assert r_pdf.content.startswith(b"%PDF")

    # Disconnect demo devices
    assert client.post("/api/devices/demo/disconnect-all", headers=headers).status_code == 200
