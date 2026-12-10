"""Central Real-Time Biosignal Acquisition Engine & Session Recorder."""
from __future__ import annotations

import asyncio
from collections import deque
from datetime import datetime, timezone
import json
import threading
import time
from typing import Any, Deque, Dict, List, Optional, Set
import uuid

import numpy as np

from app.devices.registry import device_registry
from app.engine.sync_engine import MultimodalSyncEngine
from app.storage.database import get_db
from app.storage.hdf5_store import SessionHDF5Writer


class RingChannelBuffer:
    """Thread-safe bounded rolling window storing raw samples and normalized timestamps."""

    def __init__(self, max_seconds: float = 30.0, sampling_rate_hz: float = 250.0):
        self.maxlen = max(256, int(max_seconds * sampling_rate_hz))
        self.samples: Deque[np.ndarray] = deque(maxlen=self.maxlen)
        self.t_session_ns: Deque[int] = deque(maxlen=self.maxlen)
        self.t_device_ns: Deque[int] = deque(maxlen=self.maxlen)
        self.lock = threading.Lock()

    def append(self, samples: np.ndarray, t_dev: np.ndarray, t_ses: np.ndarray) -> None:
        with self.lock:
            for i in range(len(samples)):
                self.samples.append(samples[i])
                self.t_device_ns.append(int(t_dev[i]))
                self.t_session_ns.append(int(t_ses[i]))

    def get_latest(self, n_samples: int) -> tuple[np.ndarray, np.ndarray]:
        with self.lock:
            if not self.samples:
                return np.empty((0, 0)), np.empty((0,), dtype=np.int64)
            s_list = list(self.samples)[-n_samples:]
            t_list = list(self.t_session_ns)[-n_samples:]
            return np.asarray(s_list, dtype=np.float64), np.asarray(t_list, dtype=np.int64)


class AcquisitionEngine:
    """Coordinates continuous multi-device polling, ring buffering, recording, and WebSocket push."""

    def __init__(self) -> None:
        self.sync_engine = MultimodalSyncEngine()
        self.buffers: Dict[str, RingChannelBuffer] = {}
        self.events_log: Deque[Dict[str, Any]] = deque(maxlen=500)
        self.ws_clients: Set[asyncio.Queue] = set()
        self._running = False
        self._task: Optional[asyncio.Task] = None

        # Active recording state
        self.recording_state: str = "idle"  # idle | recording | paused
        self.active_session_id: Optional[str] = None
        self.active_session_code: Optional[str] = None
        self.recording_start_time: Optional[float] = None
        self.accumulated_paused_sec: float = 0.0
        self.pause_started_at: Optional[float] = None
        self._hdf5_writer: Optional[SessionHDF5Writer] = None
        self._registered_rec_streams: Set[str] = set()
        self._recorded_events: List[Dict[str, Any]] = []
        self._rec_lock = threading.Lock()

    async def start_loop(self) -> None:
        if self._running:
            return
        self._running = True
        self._task = asyncio.create_task(self._acquisition_loop())

    async def stop_loop(self) -> None:
        self._running = False
        if self._task:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass

    def register_ws_client(self) -> asyncio.Queue:
        q: asyncio.Queue = asyncio.Queue(maxsize=32)
        self.ws_clients.add(q)
        return q

    def unregister_ws_client(self, q: asyncio.Queue) -> None:
        self.ws_clients.discard(q)

    async def _acquisition_loop(self) -> None:
        while self._running:
            frame_payload: Dict[str, Any] = {
                "type": "stream_frame",
                "server_time_ns": time.time_ns(),
                "recording_state": self.recording_state,
                "active_session_id": self.active_session_id,
                "streams": {},
                "events": [],
            }

            for dev_info in device_registry.list_devices():
                dev_id = dev_info["id"]
                adp = device_registry.get_adapter(dev_id)
                if not adp or not adp.is_connected:
                    continue

                packet = adp.read_samples(max_samples=512)
                if packet is None or len(packet.samples) == 0:
                    continue
                if not adp.validate_packet(packet):
                    continue

                t_ses_ns = self.sync_engine.normalize_timestamps(
                    dev_id, packet.modality, packet.sampling_rate_hz, packet.t_device_ns
                )

                buf = self.buffers.get(dev_id)
                if buf is None:
                    buf = RingChannelBuffer(max_seconds=30.0, sampling_rate_hz=packet.sampling_rate_hz)
                    self.buffers[dev_id] = buf
                buf.append(packet.samples, packet.t_device_ns, t_ses_ns)

                # Normalize any trigger events
                for ev in packet.events:
                    ev_rec = {
                        **ev,
                        "t_session_ns": int(t_ses_ns[-1]) if len(t_ses_ns) else time.time_ns(),
                    }
                    self.events_log.append(ev_rec)
                    frame_payload["events"].append(ev_rec)
                    if self.recording_state == "recording":
                        self._recorded_events.append(ev_rec)
                        if self.active_session_id:
                            with get_db() as conn:
                                conn.execute(
                                    """
                                    INSERT INTO trigger_events
                                    (session_id, event_code, source, t_device_ns, t_session_ns, iti_ms, artifact_window_ms, metadata_json)
                                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                                    """,
                                    (
                                        self.active_session_id,
                                        ev_rec.get("event_code", "TRIGGER"),
                                        dev_id,
                                        int(ev_rec["t_device_ns"]),
                                        int(ev_rec["t_session_ns"]),
                                        ev_rec.get("iti_ms"),
                                        ev_rec.get("artifact_window_ms", 15.0),
                                        json.dumps({"is_simulated": ev_rec.get("is_simulated", False)}),
                                    ),
                                )

                # Write raw untouched samples to HDF5 if actively recording
                with self._rec_lock:
                    if self.recording_state == "recording" and self._hdf5_writer is not None:
                        s_key = packet.modality
                        if s_key not in self._registered_rec_streams:
                            self._hdf5_writer.register_stream(
                                s_key, packet.modality, packet.sampling_rate_hz,
                                packet.channel_labels, packet.units, packet.is_simulated,
                            )
                            self._registered_rec_streams.add(s_key)
                            if self.active_session_id:
                                with get_db() as conn:
                                    cur = conn.execute(
                                        """
                                        INSERT INTO acquisition_streams
                                        (session_id, device_id, modality, sampling_rate_hz, channel_count, status)
                                        VALUES (?, ?, ?, ?, ?, 'active')
                                        """,
                                        (self.active_session_id, dev_id, packet.modality, packet.sampling_rate_hz, len(packet.channel_labels)),
                                    )
                                    stream_row_id = cur.lastrowid
                                    for ch_i, lbl in enumerate(packet.channel_labels):
                                        conn.execute(
                                            """
                                            INSERT INTO channels (stream_id, channel_index, label, unit, modality)
                                            VALUES (?, ?, ?, ?, ?)
                                            """,
                                            (stream_row_id, ch_i, lbl, packet.units, packet.modality),
                                        )
                        self._hdf5_writer.append_samples(s_key, packet.samples, packet.t_device_ns, t_ses_ns)

                # Downsample ONLY for WebSocket UI frame transmission
                step = max(1, len(packet.samples) // 64)
                disp_samples = packet.samples[::step]
                disp_ts = ((t_ses_ns[::step] - self.sync_engine.session_origin_ns) / 1e9).tolist()
                frame_payload["streams"][packet.modality] = {
                    "device_id": dev_id,
                    "sampling_rate_hz": packet.sampling_rate_hz,
                    "channel_labels": packet.channel_labels,
                    "units": packet.units,
                    "is_simulated": packet.is_simulated,
                    "timestamps_sec": [round(float(x), 4) for x in disp_ts],
                    "data": np.round(disp_samples.T, 4).tolist(),
                }

            if frame_payload["streams"] or frame_payload["events"]:
                for q in list(self.ws_clients):
                    if q.full():
                        try:
                            q.get_nowait()
                        except asyncio.QueueEmpty:
                            pass
                    try:
                        q.put_nowait(frame_payload)
                    except asyncio.QueueFull:
                        pass

            await asyncio.sleep(0.05)  # 20 Hz UI WebSocket cadence

    def start_recording(
        self,
        subject_id: int,
        project_id: int,
        operator_id: int,
        assessment_mode: str = "multimodal",
        notes: str = "",
    ) -> Dict[str, Any]:
        with self._rec_lock:
            if self.recording_state != "idle":
                raise RuntimeError("A recording session is already active or paused")

            session_id = str(uuid.uuid4())
            session_code = f"BS-{datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S')}"
            connected = [d for d in device_registry.list_devices() if d["status"].startswith("connected")]
            is_sim = any(d["is_simulated"] for d in connected) or len(connected) == 0

            meta = {
                "session_id": session_id,
                "session_code": session_code,
                "subject_id": subject_id,
                "project_id": project_id,
                "assessment_mode": assessment_mode,
                "is_simulated": is_sim,
                "connected_devices": [d["id"] for d in connected],
            }
            self._hdf5_writer = SessionHDF5Writer(session_id, meta)
            self._registered_rec_streams.clear()
            self._recorded_events.clear()
            self.active_session_id = session_id
            self.active_session_code = session_code
            self.recording_start_time = time.time()
            self.accumulated_paused_sec = 0.0
            self.pause_started_at = None
            self.recording_state = "recording"

            with get_db() as conn:
                conn.execute(
                    """
                    INSERT INTO sessions
                    (id, session_code, subject_id, project_id, operator_id, assessment_mode, status, notes, is_simulated, hdf5_path)
                    VALUES (?, ?, ?, ?, ?, ?, 'recording', ?, ?, ?)
                    """,
                    (session_id, session_code, subject_id, project_id, operator_id, assessment_mode, notes, 1 if is_sim else 0, str(self._hdf5_writer.path)),
                )
            return {
                "session_id": session_id,
                "session_code": session_code,
                "status": "recording",
                "is_simulated": is_sim,
            }

    def pause_recording(self) -> Dict[str, Any]:
        with self._rec_lock:
            if self.recording_state != "recording":
                raise RuntimeError("No active recording to pause")
            self.recording_state = "paused"
            self.pause_started_at = time.time()
            if self.active_session_id:
                with get_db() as conn:
                    conn.execute("UPDATE sessions SET status='paused' WHERE id=?", (self.active_session_id,))
            return {"session_id": self.active_session_id, "status": "paused"}

    def resume_recording(self) -> Dict[str, Any]:
        with self._rec_lock:
            if self.recording_state != "paused":
                raise RuntimeError("Recording is not paused")
            if self.pause_started_at is not None:
                self.accumulated_paused_sec += time.time() - self.pause_started_at
            self.pause_started_at = None
            self.recording_state = "recording"
            if self.active_session_id:
                with get_db() as conn:
                    conn.execute("UPDATE sessions SET status='recording' WHERE id=?", (self.active_session_id,))
            return {"session_id": self.active_session_id, "status": "recording"}

    def stop_recording(self, discard: bool = False) -> Dict[str, Any]:
        with self._rec_lock:
            if self.recording_state == "idle" or not self.active_session_id:
                raise RuntimeError("No active session to stop")

            session_id = self.active_session_id
            session_code = self.active_session_code
            now_t = time.time()
            if self.pause_started_at is not None:
                self.accumulated_paused_sec += now_t - self.pause_started_at
            dur = max(0.0, (now_t - (self.recording_start_time or now_t)) - self.accumulated_paused_sec)

            file_info = {"file_path": "", "byte_size": 0, "sha256_checksum": "", "sample_count": 0}
            if self._hdf5_writer is not None:
                if self._recorded_events:
                    self._hdf5_writer.write_events("triggers", self._recorded_events)
                file_info = self._hdf5_writer.close()

            if discard:
                from pathlib import Path
                p = Path(file_info["file_path"])
                if p.exists():
                    p.unlink()
                with get_db() as conn:
                    conn.execute("DELETE FROM sessions WHERE id=?", (session_id,))
                status_out = "discarded"
            else:
                sync_summary = self.sync_engine.get_summary()
                with get_db() as conn:
                    conn.execute(
                        """
                        UPDATE sessions
                        SET status='saved', ended_at=datetime('now'), duration_sec=?, sync_summary_json=?
                        WHERE id=?
                        """,
                        (round(dur, 2), json.dumps(sync_summary), session_id),
                    )
                    conn.execute(
                        """
                        INSERT INTO raw_recordings_metadata
                        (session_id, file_path, format, byte_size, sha256_checksum, sample_count)
                        VALUES (?, ?, 'HDF5', ?, ?, ?)
                        """,
                        (session_id, file_info["file_path"], file_info["byte_size"], file_info["sha256_checksum"], file_info["sample_count"]),
                    )
                status_out = "saved"

            self.recording_state = "idle"
            self.active_session_id = None
            self.active_session_code = None
            self.recording_start_time = None
            self.pause_started_at = None
            self._hdf5_writer = None

            return {
                "session_id": session_id,
                "session_code": session_code,
                "status": status_out,
                "duration_sec": round(dur, 2),
                **file_info,
            }

    def get_recording_status(self) -> Dict[str, Any]:
        dur = 0.0
        if self.recording_state != "idle" and self.recording_start_time is not None:
            ref = self.pause_started_at if self.pause_started_at is not None else time.time()
            dur = max(0.0, (ref - self.recording_start_time) - self.accumulated_paused_sec)
        return {
            "state": self.recording_state,
            "session_id": self.active_session_id,
            "session_code": self.active_session_code,
            "duration_sec": round(dur, 2),
            "sample_count": self._hdf5_writer.total_samples if self._hdf5_writer else 0,
            "sync_summary": self.sync_engine.get_summary(),
        }

    def get_recent_buffer(self, device_id: str, seconds: float = 5.0) -> Optional[np.ndarray]:
        buf = self.buffers.get(device_id)
        if not buf:
            return None
        adp = device_registry.get_adapter(device_id)
        fs = adp.descriptor.sampling_rate_hz if adp else 250.0
        samples, _ = buf.get_latest(int(seconds * fs))
        return samples if len(samples) > 0 else None


acquisition_engine = AcquisitionEngine()
