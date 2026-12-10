# BIOSTREAM — System Architecture & Technical Specification
**Product:** BIOSTREAM ("One Platform. Every Signal. Complete Human Insight.")  
**Organization:** Strategic Ventures — Greams Road, Chennai, Tamil Nadu 600006, India  
**Status:** Production-Oriented Research & Engineering Platform (Non-diagnostic / Non-certified medical device)

---

## 1. Architectural Overview (11-Layer Modular Design)

BIOSTREAM separates acquisition, synchronization, processing, biomechanics, storage, visualization, and security into decoupled layers communicating via strict schemas:

1. **Frontend Presentation Layer (`frontend/`)**
   - Next.js (App Router), React, TypeScript, Tailwind CSS.
   - High-frequency Canvas 2D scientific waveform renderers (zero-DOM-thrash 60 FPS ring-buffered views), SVG/Canvas topographic & spectral plots, and WebGL 3D biomechanics via Three.js / React Three Fiber / Drei.
2. **Application & Session Management Layer (`backend/app/services/session_manager.py`)**
   - Manages recording lifecycle (`idle` -> `recording` -> `paused` -> `stopped` -> `saved` / `discarded`), operator attribution, project/subject linking, and immutable session event logs.
3. **Device Communication Layer (`backend/app/devices/`)**
   - Abstract `BaseDeviceAdapter` interface supporting hardware discovery, connection testing, stream availability probing, packet validation, and disconnect detection.
   - Implementations:
     - `DemoMultimodalAdapter` (realistic deterministic/stochastic synthetic streams clearly tagged `SIMULATED / DEMO`).
     - `LSLDeviceAdapter` (real Lab Streaming Layer discovery & inlet via `pylsl`).
     - `GtecDeviceAdapter` (interface & discovery wrapper for installed `gtec_unicorn` / `gtec_gds` / `gtec_ble` SDKs; reports unavailable/unpaired cleanly when no physical hardware is attached).
     - `GenericSerialTCPAdapter` / `ForcePlateAdapter` / `EyeTrackerAdapter` / `MotionCaptureAdapter` (extensible protocol interfaces with explicit `unconnected` / `adapter_stub` states).
4. **Real-Time Acquisition Engine (`backend/app/engine/acquisition.py`)**
   - Asynchronous multi-stream ingestion loop using bounded ring buffers per device/channel, packet sequence validation, drop-out detection, and WebSocket fan-out with display downsampling (raw buffers remain untouched).
5. **Multimodal Synchronization Layer (`backend/app/engine/sync_engine.py`)**
   - Preserves **original device timestamps** (`t_device`) alongside **normalized session timestamps** (`t_session_ns`).
   - Tracks per-stream effective sampling rate, offset, and clock drift (`ppm` / `ms/s`) without silently interpolating or discarding raw samples.
   - Aligns heterogeneous sampling rates (e.g., EEG 250 Hz, EMG 1000 Hz, ECG 500 Hz, Eye 120 Hz, Motion 60 Hz, TMS event-driven) onto a shared queryable timeline.
6. **Signal Processing Pipeline (`backend/app/dsp/`)**
   - Composable, reproducible pipeline blocks (Channel Select -> DC/Baseline Removal -> Butterworth IIR Band-pass / High-pass / Low-pass -> 50/60 Hz Notch -> Artifact Flagging -> Feature Extraction).
   - **EEG (`eeg.py`)**: 10-20 montage mapping, Welch PSD, Delta (0.5–4 Hz), Theta (4–8 Hz), Alpha (8–13 Hz), Beta (13–30 Hz), Gamma (30–45 Hz) band power, STFT spectrogram, TMS-artifact blanking window flagging.
   - **EMG (`emg.py`)**: Full-wave rectification, moving RMS envelope, integrated EMG (iEMG), mean/peak amplitude, onset/offset activation duration, median/mean frequency (MDF/MNF via Welch PSD).
   - **ECG (`ecg.py`)**: Baseline wander removal, Pan-Tompkins-style QRS bandpass + derivative + squaring + moving-window R-peak detection, HR (BPM), RR intervals (ms), time-domain HRV (SDNN, RMSSD, pNN50), frequency-domain HRV (LF 0.04–0.15 Hz, HF 0.15–0.40 Hz, LF/HF ratio). Outputs explicitly labeled **Algorithmic Estimate — Not a Clinical Diagnosis**.
   - **TMS (`tms.py`)**: TTL/digital trigger event capture, inter-trigger interval (ITI), event-locked pre/post-stimulus epoching (`-200 ms` to `+500 ms`), explicit saturation/EM artifact window (`0–15 ms` configurable) flagging.
   - **Eye Tracking (`eye.py`)**: Gaze `(x, y)` normalized coordinates, pupil diameter (L/R mm), I-VT velocity-threshold fixation/saccade classification, blink detection (`confidence == 0` / pupil loss), scanpath & 2D density grid.
7. **Biomechanical Analysis Layer (`backend/app/biomechanics/`)**
   - 3D anatomical joint kinematics using documented anatomical vector conventions (3D flexion/extension, abduction/adduction, trunk tilt in degrees).
   - **Standing**: Head/neck/shoulder/pelvic/hip/knee/ankle alignment, trunk inclination, CoM projection, postural sway path length & ellipse area, GRF weight distribution (marked *estimated* when derived without force plates).
   - **Sitting**: Seated cervical/thoracic/lumbar inclination, pelvic tilt estimate, hip/knee/ankle flexion, bilateral symmetry.
   - **Walking**: 8-phase gait cycle segmentation (Initial Contact, Loading Response, Midstance, Terminal Stance, Pre-Swing, Initial Swing, Mid-Swing, Terminal Swing), walking speed, cadence, step/stride length & time, stance/swing/double-support %, symmetry index, GRF curves (when force plate stream active). Normative reference ranges cite Perry & Burnfield (*Gait Analysis: Normal and Pathological Function*) and Winter (*Biomechanics and Motor Control of Human Movement*) when displayed.
8. **3D Visualization Layer (`frontend/src/components/three/`)**
   - Anatomically proportioned, articulated 3D human body built with Three.js & React Three Fiber: skeletal bone hierarchy, joint spheres, translucent anatomical muscle/surface mesh layer, selectable 15 anatomical regions (Head, Neck, Shoulder, Upper Arm, Elbow, Forearm, Wrist, Spine, Pelvis, Hip, Thigh, Knee, Lower Leg, Ankle, Foot), anatomical alignment plumb lines, force vectors, and synchronized live/playback kinematics.
9. **Data Storage Layer (`backend/app/storage/`)**
   - **Relational Metadata**: SQLite (local single-file ACID store for zero-friction dev) with SQL schema directly portable to PostgreSQL/TimescaleDB (production `docker-compose.yml` included).
   - **High-Frequency Time-Series**: Chunked HDF5 (`h5py`) raw + processed session archives preserving exact raw samples, original timestamps, normalized timestamps, channel metadata, and processing config.
10. **Reporting & Export Layer (`backend/app/reports/`)**
    - Branded PDF report generator (`reportlab`) featuring Strategic Ventures & BIOSTREAM identity, methodology, device config, signal processing parameters, quantitative tables, missing-data disclosures, limitations, and non-diagnostic disclaimers.
    - Structured CSV, JSON, and standard **EDF+** (`pyEDFlib`) export preserving timestamps and channel metadata.
11. **Security & Authentication Layer (`backend/app/security/`)**
    - PBKDF2-HMAC-SHA256 salted password hashing, signed HMAC-SHA256 bearer tokens (via `cryptography` / `hmac`), Role-Based Access Control (`admin`, `researcher`, `clinician`, `observer`), pseudonymized subject codes (no PII in URLs), strict Pydantic input validation, and append-only audit logging.

---

## 2. Database Schema (20 Core Tables)

1. `roles` (`id`, `name`, `permissions_json`)
2. `users` (`id`, `username`, `email`, `full_name`, `password_hash`, `role_id`, `is_active`, `created_at`)
3. `subjects` (`id`, `subject_code`, `pseudonym`, `age_years`, `sex`, `height_cm`, `weight_kg`, `dominant_side`, `notes`, `created_at`) — *no PII exposed in URLs*
4. `research_projects` (`id`, `code`, `title`, `objectives`, `protocol_summary`, `analysis_config_json`, `principal_investigator_id`, `status`, `created_at`)
5. `project_subjects` (`project_id`, `subject_id`, `enrolled_at`)
6. `devices` (`id`, `name`, `manufacturer`, `model`, `category`, `connection_type`, `protocol`, `sampling_rate_hz`, `channel_count`, `data_format`, `adapter_type`, `is_simulated`, `status`, `last_seen_at`)
7. `device_configurations` (`id`, `device_id`, `name`, `channels_json`, `montage`, `gain`, `filter_preset_json`, `updated_at`)
8. `sessions` (`id`, `session_code`, `subject_id`, `project_id`, `operator_id`, `assessment_mode`, `status`, `started_at`, `ended_at`, `duration_sec`, `notes`, `is_simulated`, `hdf5_path`, `sync_summary_json`)
9. `acquisition_streams` (`id`, `session_id`, `device_id`, `modality`, `sampling_rate_hz`, `channel_count`, `clock_offset_ms`, `drift_ppm`, `packet_loss_count`, `status`)
10. `channels` (`id`, `stream_id`, `channel_index`, `label`, `unit`, `modality`, `sensor_location`, `impedance_kohm`)
11. `raw_recordings_metadata` (`id`, `session_id`, `file_path`, `format`, `byte_size`, `sha256_checksum`, `sample_count`, `created_at`)
12. `processed_recordings_metadata` (`id`, `session_id`, `pipeline_config_json`, `file_path`, `created_at`)
13. `trigger_events` (`id`, `session_id`, `event_code`, `source`, `t_device_ns`, `t_session_ns`, `iti_ms`, `artifact_window_ms`, `metadata_json`)
14. `eye_tracking_events` (`id`, `session_id`, `event_type`, `t_start_ns`, `t_end_ns`, `duration_ms`, `gaze_x`, `gaze_y`, `peak_velocity_deg_s`, `confidence`)
15. `motion_tracking_data` (`id`, `session_id`, `frame_count`, `fps`, `skeleton_format`, `storage_ref`, `is_simulated`)
16. `gait_assessments` (`id`, `session_id`, `walking_speed_mps`, `cadence_spm`, `step_length_m`, `stride_length_m`, `stance_pct`, `swing_pct`, `double_support_pct`, `symmetry_index`, `metrics_json`)
17. `posture_assessments` (`id`, `session_id`, `mode`, `trunk_inclination_deg`, `head_tilt_deg`, `shoulder_symmetry_deg`, `pelvic_tilt_deg`, `sway_area_cm2`, `metrics_json`)
18. `joint_measurements` (`id`, `session_id`, `joint_name`, `side`, `peak_flexion_deg`, `peak_extension_deg`, `rom_deg`, `confidence`, `is_estimated`)
19. `analysis_results` (`id`, `session_id`, `module`, `metrics_json`, `algorithm_version`, `is_diagnostic`, `created_at`)
20. `reports` (`id`, `session_id`, `report_type`, `format`, `file_path`, `generated_by`, `created_at`)
21. `audit_logs` (`id`, `user_id`, `action`, `resource_type`, `resource_id`, `details_json`, `ip_address`, `created_at`)

---

## 3. Hardware Integration & Adapter Contract

- **No Fabricated Hardware Status**: A device reports `connected` *only* when a real hardware SDK handle (e.g., `pylsl.resolve_streams()` or `gtec_unicorn` device scan) or an explicitly enabled `DEMO_SIMULATOR` stream is active.
- **Installed Real SDKs Detected**: `pylsl 1.19.1`, `gtec_unicorn 2.0.0`, `gtec_gds 1.10.0`, `gtec_ble 2.9.4`, `pyEDFlib 0.1.42`, `h5py 3.16.0`.
- **Vendor SDK Integration Guide**: Documented in `backend/app/devices/README_HARDWARE.md` with OS requirements, driver prerequisites, and exact adapter extension steps.

---

## 4. Complete 25-Page Frontend Route Map

| # | Page | Route |
|---|---|---|
| 1 | Login | `/login` |
| 2 | Overview Dashboard | `/` |
| 3 | Device Manager | `/devices` |
| 4 | Live Monitoring | `/live` |
| 5 | EEG Analytics | `/eeg` |
| 6 | EMG Analytics | `/emg` |
| 7 | ECG Analytics | `/ecg` |
| 8 | TMS Integration | `/tms` |
| 9 | Eye Tracking | `/eye-tracking` |
| 10 | Biosignal Visualization Studio | `/studio` |
| 11 | 3D Human Body Viewer | `/body-3d` |
| 12 | Standing Analysis | `/gait/standing` |
| 13 | Sitting Analysis | `/gait/sitting` |
| 14 | Walking Analysis | `/gait/walking` |
| 15 | Joint Biomechanics | `/biomechanics/joints` |
| 16 | Multimodal Analysis | `/multimodal` |
| 17 | Session Recorder | `/recorder` |
| 18 | Session Playback | `/playback` |
| 19 | Data Explorer | `/data-explorer` |
| 20 | Patient & Subject Management | `/subjects` |
| 21 | Research Projects | `/projects` |
| 22 | Reports | `/reports` |
| 23 | Application Settings | `/settings` |
| 24 | Device Configuration | `/devices/configure` |
| 25 | About BIOSTREAM | `/about` |
