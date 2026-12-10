"""Chunked HDF5 raw + processed signal storage, SHA-256 checksums, EDF+ export, and CSV export."""
from __future__ import annotations

import csv
import hashlib
import json
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import h5py
import numpy as np
import pyedflib

from app.config import EXPORTS_DIR, RECORDINGS_DIR


def compute_sha256(file_path: Path) -> str:
    """Compute SHA-256 hex digest of a file."""
    h = hashlib.sha256()
    with open(file_path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


class SessionHDF5Writer:
    """Append-only chunked HDF5 writer that preserves raw samples and timestamps separately."""

    def __init__(self, session_id: str, metadata: Dict[str, Any]):
        self.session_id = session_id
        self.path = RECORDINGS_DIR / f"{session_id}.h5"
        self.file = h5py.File(str(self.path), "w")
        self.file.attrs["session_id"] = session_id
        self.file.attrs["metadata_json"] = json.dumps(metadata)
        self.raw_group = self.file.create_group("raw")
        self.processed_group = self.file.create_group("processed")
        self.events_group = self.file.create_group("events")
        self._datasets: Dict[str, Tuple[h5py.Dataset, h5py.Dataset, h5py.Dataset]] = {}
        self.total_samples = 0

    def register_stream(
        self,
        stream_key: str,
        modality: str,
        sampling_rate_hz: float,
        channel_labels: List[str],
        units: str,
        is_simulated: bool,
    ) -> None:
        if stream_key in self._datasets:
            return
        grp = self.raw_group.create_group(stream_key)
        grp.attrs["modality"] = modality
        grp.attrs["sampling_rate_hz"] = float(sampling_rate_hz)
        grp.attrs["channel_labels"] = json.dumps(channel_labels)
        grp.attrs["units"] = units
        grp.attrs["is_simulated"] = bool(is_simulated)

        n_ch = len(channel_labels)
        chunk_rows = max(16, min(1024, int(sampling_rate_hz)))
        ds_samples = grp.create_dataset(
            "samples", shape=(0, n_ch), maxshape=(None, n_ch),
            chunks=(chunk_rows, n_ch), dtype="float64", compression="gzip", compression_opts=4,
        )
        ds_t_dev = grp.create_dataset(
            "t_device_ns", shape=(0,), maxshape=(None,),
            chunks=(chunk_rows,), dtype="int64", compression="gzip", compression_opts=4,
        )
        ds_t_ses = grp.create_dataset(
            "t_session_ns", shape=(0,), maxshape=(None,),
            chunks=(chunk_rows,), dtype="int64", compression="gzip", compression_opts=4,
        )
        self._datasets[stream_key] = (ds_samples, ds_t_dev, ds_t_ses)

    def append_samples(
        self,
        stream_key: str,
        samples: np.ndarray,
        t_device_ns: np.ndarray,
        t_session_ns: np.ndarray,
    ) -> None:
        if stream_key not in self._datasets or len(samples) == 0:
            return
        ds_samples, ds_t_dev, ds_t_ses = self._datasets[stream_key]
        cur = ds_samples.shape[0]
        n = samples.shape[0]
        ds_samples.resize(cur + n, axis=0)
        ds_samples[cur:cur + n, :] = samples
        ds_t_dev.resize(cur + n, axis=0)
        ds_t_dev[cur:cur + n] = t_device_ns
        ds_t_ses.resize(cur + n, axis=0)
        ds_t_ses[cur:cur + n] = t_session_ns
        self.total_samples += n

    def write_events(self, name: str, events: List[Dict[str, Any]]) -> None:
        if name in self.events_group:
            del self.events_group[name]
        ds = self.events_group.create_dataset(name, data=np.bytes_(json.dumps(events)))
        ds.attrs["count"] = len(events)

    def close(self) -> Dict[str, Any]:
        self.file.flush()
        self.file.close()
        size = self.path.stat().st_size if self.path.exists() else 0
        checksum = compute_sha256(self.path) if self.path.exists() else ""
        return {
            "file_path": str(self.path),
            "byte_size": size,
            "sha256_checksum": checksum,
            "sample_count": self.total_samples,
        }


def read_session_streams(hdf5_path: str) -> Dict[str, Any]:
    """Read stream metadata and summary statistics from a saved HDF5 session archive."""
    p = Path(hdf5_path)
    if not p.exists():
        raise FileNotFoundError(f"Recording archive not found: {hdf5_path}")
    result: Dict[str, Any] = {"streams": {}, "events": {}}
    with h5py.File(str(p), "r") as f:
        result["metadata"] = json.loads(f.attrs.get("metadata_json", "{}"))
        for sk in f["raw"].keys():
            grp = f["raw"][sk]
            n_rows = int(grp["samples"].shape[0])
            t_ses = grp["t_session_ns"][:] if n_rows > 0 else np.array([], dtype=np.int64)
            duration_s = float((t_ses[-1] - t_ses[0]) / 1e9) if len(t_ses) > 1 else 0.0
            result["streams"][sk] = {
                "modality": str(grp.attrs["modality"]),
                "sampling_rate_hz": float(grp.attrs["sampling_rate_hz"]),
                "channel_labels": json.loads(str(grp.attrs["channel_labels"])),
                "units": str(grp.attrs["units"]),
                "is_simulated": bool(grp.attrs["is_simulated"]),
                "sample_count": n_rows,
                "duration_sec": round(duration_s, 3),
            }
        if "events" in f:
            for ek in f["events"].keys():
                result["events"][ek] = json.loads(bytes(f["events"][ek][()]).decode("utf-8"))
    return result


def read_session_window(
    hdf5_path: str,
    stream_key: str,
    start_sec: float = 0.0,
    duration_sec: float = 10.0,
    max_points: int = 2000,
) -> Dict[str, Any]:
    """Read a synchronized time window from HDF5, downsampling only for display when needed."""
    p = Path(hdf5_path)
    if not p.exists():
        raise FileNotFoundError(f"Recording archive not found: {hdf5_path}")
    with h5py.File(str(p), "r") as f:
        if stream_key not in f["raw"]:
            raise KeyError(f"Stream '{stream_key}' not present in recording")
        grp = f["raw"][stream_key]
        t_ses = grp["t_session_ns"][:]
        if len(t_ses) == 0:
            return {"channel_labels": json.loads(str(grp.attrs["channel_labels"])), "timestamps_sec": [], "data": []}
        t0 = t_ses[0]
        rel_sec = (t_ses - t0) / 1e9
        mask = (rel_sec >= start_sec) & (rel_sec <= start_sec + duration_sec)
        idx = np.where(mask)[0]
        if len(idx) == 0:
            return {"channel_labels": json.loads(str(grp.attrs["channel_labels"])), "timestamps_sec": [], "data": []}
        step = max(1, len(idx) // max_points)
        sel = idx[::step]
        samples = grp["samples"][sel, :]
        return {
            "modality": str(grp.attrs["modality"]),
            "sampling_rate_hz": float(grp.attrs["sampling_rate_hz"]),
            "channel_labels": json.loads(str(grp.attrs["channel_labels"])),
            "units": str(grp.attrs["units"]),
            "is_simulated": bool(grp.attrs["is_simulated"]),
            "downsampled_factor": step,
            "timestamps_sec": [round(float(x), 6) for x in rel_sec[sel]],
            "data": samples.T.tolist(),
        }


def export_stream_to_csv(hdf5_path: str, session_id: str, stream_key: str) -> Path:
    """Export raw stream samples with both device and session timestamps to CSV."""
    out_path = EXPORTS_DIR / f"{session_id}_{stream_key}.csv"
    with h5py.File(hdf5_path, "r") as f:
        grp = f["raw"][stream_key]
        labels = json.loads(str(grp.attrs["channel_labels"]))
        units = str(grp.attrs["units"])
        samples = grp["samples"][:]
        t_dev = grp["t_device_ns"][:]
        t_ses = grp["t_session_ns"][:]
        t0 = t_ses[0] if len(t_ses) > 0 else 0

    with open(out_path, "w", newline="", encoding="utf-8") as csv_f:
        writer = csv.writer(csv_f)
        writer.writerow(["t_session_sec", "t_session_ns", "t_device_ns", *[f"{lbl} ({units})" for lbl in labels]])
        for i in range(len(samples)):
            writer.writerow([
                f"{(t_ses[i] - t0) / 1e9:.6f}",
                int(t_ses[i]),
                int(t_dev[i]),
                *[f"{float(v):.6f}" for v in samples[i]],
            ])
    return out_path


def export_eeg_to_edf(hdf5_path: str, session_id: str, stream_key: str = "eeg") -> Path:
    """Export an EEG (or physiological) stream to EDF+ using pyEDFlib preserving channel metadata."""
    out_path = EXPORTS_DIR / f"{session_id}_{stream_key}.edf"
    with h5py.File(hdf5_path, "r") as f:
        if stream_key not in f["raw"]:
            raise KeyError(f"Stream '{stream_key}' not found for EDF export")
        grp = f["raw"][stream_key]
        labels = json.loads(str(grp.attrs["channel_labels"]))
        fs = float(grp.attrs["sampling_rate_hz"])
        units = str(grp.attrs["units"])
        samples = grp["samples"][:]  # shape (N, C)

    n_ch = len(labels)
    writer = pyedflib.EdfWriter(str(out_path), n_ch, file_type=pyedflib.FILETYPE_EDFPLUS)
    try:
        headers = []
        signals = []
        for idx, lbl in enumerate(labels):
            col = samples[:, idx].astype(np.float64) if len(samples) > 0 else np.zeros(int(fs), dtype=np.float64)
            pmin = round(float(np.min(col)), 2) if len(col) > 0 else -1000.0
            pmax = round(float(np.max(col)), 2) if len(col) > 0 else 1000.0
            if abs(pmax - pmin) < 1e-3:
                pmin, pmax = pmin - 100.0, pmax + 100.0
            headers.append({
                "label": lbl[:16],
                "dimension": units[:8],
                "sample_frequency": fs,
                "physical_min": pmin,
                "physical_max": pmax,
                "digital_min": -32768,
                "digital_max": 32767,
                "transducer": "BIOSTREAM_Adapter",
                "prefilter": "Raw_Unfiltered",
            })
            signals.append(col)
        writer.setSignalHeaders(headers)
        writer.setEquipment("BIOSTREAM_Strategic_Ventures")
        writer.writeSamples(signals)
    finally:
        writer.close()
    return out_path
