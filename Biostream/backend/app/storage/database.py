"""SQLite database initialization and connection management implementing all 21 BIOSTREAM tables."""
from __future__ import annotations

from contextlib import contextmanager
import json
import os
import sqlite3
from typing import Iterator

from app.config import DB_PATH


def _initial_password(env_key: str, fallback: str) -> str:
    password = os.environ.get(env_key)
    if password is None:
        if os.environ.get("BIOSTREAM_REQUIRE_INITIAL_PASSWORDS", "").lower() == "true":
            raise ValueError(f"{env_key} must be set for this deployment")
        return fallback
    if not password.strip():
        raise ValueError(f"{env_key} must not be empty")
    return password


SCHEMA_SQL = """
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL,
    permissions_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role_id INTEGER NOT NULL REFERENCES roles(id),
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS subjects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    subject_code TEXT UNIQUE NOT NULL,
    pseudonym TEXT NOT NULL,
    age_years INTEGER,
    sex TEXT,
    height_cm REAL,
    weight_kg REAL,
    dominant_side TEXT DEFAULT 'right',
    notes TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS research_projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    objectives TEXT DEFAULT '',
    protocol_summary TEXT DEFAULT '',
    analysis_config_json TEXT DEFAULT '{}',
    principal_investigator_id INTEGER REFERENCES users(id),
    status TEXT NOT NULL DEFAULT 'active',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS project_subjects (
    project_id INTEGER NOT NULL REFERENCES research_projects(id) ON DELETE CASCADE,
    subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    enrolled_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (project_id, subject_id)
);

CREATE TABLE IF NOT EXISTS devices (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    manufacturer TEXT NOT NULL,
    model TEXT NOT NULL,
    category TEXT NOT NULL,
    connection_type TEXT NOT NULL,
    protocol TEXT NOT NULL,
    sampling_rate_hz REAL NOT NULL,
    channel_count INTEGER NOT NULL,
    data_format TEXT NOT NULL,
    adapter_type TEXT NOT NULL,
    is_simulated INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'disconnected',
    last_seen_at TEXT,
    config_json TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS device_configurations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    device_id TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    channels_json TEXT NOT NULL,
    montage TEXT DEFAULT '10-20',
    gain REAL DEFAULT 1.0,
    filter_preset_json TEXT DEFAULT '{}',
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    session_code TEXT UNIQUE NOT NULL,
    subject_id INTEGER NOT NULL REFERENCES subjects(id),
    project_id INTEGER NOT NULL REFERENCES research_projects(id),
    operator_id INTEGER NOT NULL REFERENCES users(id),
    assessment_mode TEXT NOT NULL DEFAULT 'multimodal',
    status TEXT NOT NULL DEFAULT 'recording',
    started_at TEXT NOT NULL DEFAULT (datetime('now')),
    ended_at TEXT,
    duration_sec REAL DEFAULT 0.0,
    notes TEXT DEFAULT '',
    is_simulated INTEGER NOT NULL DEFAULT 1,
    hdf5_path TEXT,
    sync_summary_json TEXT DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS acquisition_streams (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    device_id TEXT NOT NULL REFERENCES devices(id),
    modality TEXT NOT NULL,
    sampling_rate_hz REAL NOT NULL,
    channel_count INTEGER NOT NULL,
    clock_offset_ms REAL DEFAULT 0.0,
    drift_ppm REAL DEFAULT 0.0,
    packet_loss_count INTEGER DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active'
);

CREATE TABLE IF NOT EXISTS channels (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    stream_id INTEGER NOT NULL REFERENCES acquisition_streams(id) ON DELETE CASCADE,
    channel_index INTEGER NOT NULL,
    label TEXT NOT NULL,
    unit TEXT NOT NULL,
    modality TEXT NOT NULL,
    sensor_location TEXT DEFAULT '',
    impedance_kohm REAL
);

CREATE TABLE IF NOT EXISTS raw_recordings_metadata (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    file_path TEXT NOT NULL,
    format TEXT NOT NULL,
    byte_size INTEGER NOT NULL,
    sha256_checksum TEXT NOT NULL,
    sample_count INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS processed_recordings_metadata (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    pipeline_config_json TEXT NOT NULL,
    file_path TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS trigger_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    event_code TEXT NOT NULL,
    source TEXT NOT NULL,
    t_device_ns INTEGER NOT NULL,
    t_session_ns INTEGER NOT NULL,
    iti_ms REAL,
    artifact_window_ms REAL DEFAULT 15.0,
    metadata_json TEXT DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS eye_tracking_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL,
    t_start_ns INTEGER NOT NULL,
    t_end_ns INTEGER NOT NULL,
    duration_ms REAL NOT NULL,
    gaze_x REAL NOT NULL,
    gaze_y REAL NOT NULL,
    peak_velocity_deg_s REAL DEFAULT 0.0,
    confidence REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS motion_tracking_data (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    frame_count INTEGER NOT NULL,
    fps REAL NOT NULL,
    skeleton_format TEXT NOT NULL,
    storage_ref TEXT NOT NULL,
    is_simulated INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS gait_assessments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    walking_speed_mps REAL,
    cadence_spm REAL,
    step_length_m REAL,
    stride_length_m REAL,
    stance_pct REAL,
    swing_pct REAL,
    double_support_pct REAL,
    symmetry_index REAL,
    metrics_json TEXT DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS posture_assessments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    mode TEXT NOT NULL,
    trunk_inclination_deg REAL,
    head_tilt_deg REAL,
    shoulder_symmetry_deg REAL,
    pelvic_tilt_deg REAL,
    sway_area_cm2 REAL,
    metrics_json TEXT DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS joint_measurements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    joint_name TEXT NOT NULL,
    side TEXT NOT NULL,
    peak_flexion_deg REAL,
    peak_extension_deg REAL,
    rom_deg REAL,
    confidence REAL,
    is_estimated INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS analysis_results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    module TEXT NOT NULL,
    metrics_json TEXT NOT NULL,
    algorithm_version TEXT NOT NULL,
    is_diagnostic INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    report_type TEXT NOT NULL,
    format TEXT NOT NULL,
    file_path TEXT NOT NULL,
    generated_by INTEGER REFERENCES users(id),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id),
    action TEXT NOT NULL,
    resource_type TEXT NOT NULL,
    resource_id TEXT,
    details_json TEXT DEFAULT '{}',
    ip_address TEXT DEFAULT '127.0.0.1',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
"""


@contextmanager
def get_db() -> Iterator[sqlite3.Connection]:
    """Yield a SQLite connection with row_factory=sqlite3.Row and automatic commit/rollback."""
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    """Create schema tables and seed default roles, researchers, projects, and subjects."""
    from app.security.auth import ROLE_PERMISSIONS, hash_password

    with get_db() as conn:
        conn.executescript(SCHEMA_SQL)

        for role_name, perms in ROLE_PERMISSIONS.items():
            conn.execute(
                "INSERT OR IGNORE INTO roles (name, permissions_json) VALUES (?, ?)",
                (role_name, json.dumps(perms)),
            )

        existing_user = conn.execute("SELECT id FROM users LIMIT 1").fetchone()
        if not existing_user:
            admin_role = conn.execute("SELECT id FROM roles WHERE name='admin'").fetchone()["id"]
            researcher_role = conn.execute("SELECT id FROM roles WHERE name='researcher'").fetchone()["id"]
            clinician_role = conn.execute("SELECT id FROM roles WHERE name='clinician'").fetchone()["id"]

            conn.execute(
                """
                INSERT INTO users (username, email, full_name, password_hash, role_id)
                VALUES (?, ?, ?, ?, ?)
                """,
                (
                    "admin",
                    "admin@biostream.local",
                    "Dr. Aarav Nair (Lab Director)",
                    hash_password(_initial_password("BIOSTREAM_ADMIN_PASSWORD", "Biostream#2026")),
                    admin_role,
                ),
            )
            conn.execute(
                """
                INSERT INTO users (username, email, full_name, password_hash, role_id)
                VALUES (?, ?, ?, ?, ?)
                """,
                (
                    "researcher",
                    "researcher@biostream.local",
                    "Priya Ramanathan (Neuroscience Lead)",
                    hash_password(_initial_password("BIOSTREAM_RESEARCHER_PASSWORD", "Research#2026")),
                    researcher_role,
                ),
            )
            conn.execute(
                """
                INSERT INTO users (username, email, full_name, password_hash, role_id)
                VALUES (?, ?, ?, ?, ?)
                """,
                (
                    "clinician",
                    "clinician@biostream.local",
                    "Dr. Vikram Rao (Biomechanics Specialist)",
                    hash_password(_initial_password("BIOSTREAM_CLINICIAN_PASSWORD", "Clinic#2026")),
                    clinician_role,
                ),
            )

        existing_proj = conn.execute("SELECT id FROM research_projects LIMIT 1").fetchone()
        if not existing_proj:
            pi_id = conn.execute("SELECT id FROM users WHERE username='researcher'").fetchone()["id"]
            projects = [
                (
                    "SV-NEURO-01",
                    "Cortico-Muscular Coherence & Gait Adaptation",
                    "Quantify EEG alpha/beta modulation synchronized with lower-limb sEMG and 3D gait kinematics.",
                    "8-channel 10-20 EEG (250 Hz) + 4-channel bilateral sEMG (1000 Hz) + 3D walking protocol (60 Hz).",
                    json.dumps({"eeg_bandpass_hz": [1.0, 45.0], "notch_hz": 50.0, "emg_bandpass_hz": [20.0, 450.0]}),
                    pi_id,
                ),
                (
                    "SV-TMS-02",
                    "TMS-EEG Evoked Potential & Gaze Fixation Stability",
                    "Capture TTL-locked TMS cortical responses with concurrent pupillometry and blink rejection.",
                    "Single-pulse TMS triggers + EEG (-200 to +500 ms epochs, 15 ms artifact blanking) + 120 Hz eye tracking.",
                    json.dumps({"pre_ms": 200, "post_ms": 500, "tms_artifact_ms": 15}),
                    pi_id,
                ),
                (
                    "SV-POSTURE-03",
                    "Static Standing & Seated Ergonomic Sway Assessment",
                    "Evaluate postural sway, spinal alignment, and weight symmetry under eyes-open/eyes-closed trials.",
                    "Static standing (60 s) + seated posture (60 s) + 2-lead ECG autonomic HRV.",
                    json.dumps({"sway_window_s": 30, "ecg_hrv_enabled": True}),
                    pi_id,
                ),
            ]
            for p in projects:
                conn.execute(
                    """
                    INSERT INTO research_projects
                    (code, title, objectives, protocol_summary, analysis_config_json, principal_investigator_id)
                    VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    p,
                )

        existing_subj = conn.execute("SELECT id FROM subjects LIMIT 1").fetchone()
        if not existing_subj:
            subjects = [
                ("SUB-001", "P-ALPHA-01", 28, "F", 165.0, 58.0, "right", "Healthy adult volunteer — gait & EEG baseline"),
                ("SUB-002", "P-BETA-02", 34, "M", 178.0, 74.0, "right", "Neuro-motor TMS cohort participant"),
                ("SUB-003", "P-GAMMA-03", 41, "F", 162.0, 61.0, "left", "Ergonomic seated posture & HRV study"),
            ]
            for s in subjects:
                conn.execute(
                    """
                    INSERT INTO subjects
                    (subject_code, pseudonym, age_years, sex, height_cm, weight_kg, dominant_side, notes)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    s,
                )
            conn.execute("INSERT OR IGNORE INTO project_subjects (project_id, subject_id) VALUES (1, 1), (1, 2), (2, 2), (3, 1), (3, 3)")
