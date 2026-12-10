"""Multimodal Synchronization Engine.
Maintains original device timestamps alongside normalized session timestamps,
monitors clock drift and jitter, and aligns multi-rate streams without silently discarding or interpolating raw samples.
"""
from __future__ import annotations

from dataclasses import dataclass, field
import time
from typing import Dict, List, Optional
import numpy as np


@dataclass
class StreamSyncStats:
    device_id: str
    modality: str
    nominal_rate_hz: float
    effective_rate_hz: float = 0.0
    offset_ms: float = 0.0
    drift_ppm: float = 0.0
    jitter_ms: float = 0.0
    sample_count: int = 0
    packet_loss_count: int = 0
    last_device_ns: Optional[int] = None
    last_session_ns: Optional[int] = None
    first_device_ns: Optional[int] = None
    first_wall_ns: Optional[int] = None


class MultimodalSyncEngine:
    """Computes normalized session timestamps and tracks inter-device clock skew."""

    def __init__(self) -> None:
        self.session_origin_ns: int = time.time_ns()
        self.stats: Dict[str, StreamSyncStats] = {}

    def reset_origin(self) -> None:
        self.session_origin_ns = time.time_ns()
        self.stats.clear()

    def normalize_timestamps(
        self,
        device_id: str,
        modality: str,
        nominal_rate_hz: float,
        t_device_ns: np.ndarray,
    ) -> np.ndarray:
        """Map device timestamps onto the unified session timeline while preserving t_device_ns."""
        if len(t_device_ns) == 0:
            return np.array([], dtype=np.int64)

        now_ns = time.time_ns()
        st = self.stats.get(device_id)
        if st is None:
            st = StreamSyncStats(
                device_id=device_id,
                modality=modality,
                nominal_rate_hz=nominal_rate_hz,
                first_device_ns=int(t_device_ns[0]),
                first_wall_ns=now_ns,
            )
            self.stats[device_id] = st

        # Offset relative to session origin
        dev_offset_ns = st.first_wall_ns - st.first_device_ns  # type: ignore[operator]
        t_session_ns = t_device_ns + dev_offset_ns

        # Monitor gap / packet loss and clock drift
        if st.last_device_ns is not None and nominal_rate_hz > 0:
            expected_dt_ns = 1e9 / nominal_rate_hz
            actual_dt_ns = int(t_device_ns[0]) - st.last_device_ns
            if actual_dt_ns > expected_dt_ns * 2.5:
                missed = int(round(actual_dt_ns / expected_dt_ns)) - 1
                st.packet_loss_count += max(0, missed)

            total_dev_elapsed = int(t_device_ns[-1]) - st.first_device_ns  # type: ignore[operator]
            total_wall_elapsed = now_ns - st.first_wall_ns  # type: ignore[operator]
            if total_wall_elapsed > 1_000_000_000 and total_dev_elapsed > 0:
                st.drift_ppm = round(((total_dev_elapsed - total_wall_elapsed) / total_wall_elapsed) * 1e6, 2)
                st.effective_rate_hz = round((st.sample_count + len(t_device_ns)) / (total_wall_elapsed / 1e9), 2)
            st.jitter_ms = round(abs(actual_dt_ns - expected_dt_ns) / 1e6, 3)

        st.offset_ms = round((int(t_session_ns[-1]) - self.session_origin_ns) / 1e6, 2)
        st.sample_count += len(t_device_ns)
        st.last_device_ns = int(t_device_ns[-1])
        st.last_session_ns = int(t_session_ns[-1])
        return t_session_ns.astype(np.int64)

    def get_summary(self) -> Dict:
        return {
            "session_origin_ns": self.session_origin_ns,
            "streams": {
                k: {
                    "device_id": v.device_id,
                    "modality": v.modality,
                    "nominal_rate_hz": v.nominal_rate_hz,
                    "effective_rate_hz": v.effective_rate_hz or v.nominal_rate_hz,
                    "offset_ms": v.offset_ms,
                    "drift_ppm": v.drift_ppm,
                    "jitter_ms": v.jitter_ms,
                    "sample_count": v.sample_count,
                    "packet_loss_count": v.packet_loss_count,
                }
                for k, v in self.stats.items()
            },
            "limitations": "Software clock alignment aligns device arrival to monotonic host clock; sub-millisecond hardware sync requires TTL pulse or PTP/LSL hardware timestamps.",
        }
