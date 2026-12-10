"""Real Lab Streaming Layer (LSL) device discovery and inlet adapter using pylsl."""
from __future__ import annotations

import time
from typing import Any, Dict, List, Optional
import numpy as np

from app.devices.base import BaseDeviceAdapter, DeviceDescriptor, SamplePacket

try:
    import pylsl
    PYLSL_AVAILABLE = True
except Exception:
    PYLSL_AVAILABLE = False


def discover_lsl_streams(timeout: float = 0.5) -> List[Dict[str, Any]]:
    """Probe the local network for active LSL outlets."""
    if not PYLSL_AVAILABLE:
        return []
    try:
        streams = pylsl.resolve_streams(wait_time=timeout)
        return [
            {
                "name": s.name(),
                "type": s.type(),
                "channel_count": s.channel_count(),
                "nominal_srate": s.nominal_srate(),
                "source_id": s.source_id(),
                "uid": s.uid(),
            }
            for s in streams
        ]
    except Exception:
        return []


class LSLDeviceAdapter(BaseDeviceAdapter):
    """Connects to an actual Lab Streaming Layer stream on the workstation or LAN."""

    def __init__(self, descriptor: DeviceDescriptor, stream_type: str = "EEG"):
        super().__init__(descriptor)
        self.stream_type = stream_type
        self._inlet: Optional[Any] = None

    def test_connection(self) -> Dict[str, Any]:
        if not PYLSL_AVAILABLE:
            return {"device_id": self.descriptor.id, "reachable": False, "is_simulated": False, "message": "pylsl not available"}
        streams = pylsl.resolve_byprop("type", self.stream_type, timeout=0.6)
        if not streams:
            return {
                "device_id": self.descriptor.id,
                "reachable": False,
                "is_simulated": False,
                "message": f"No active LSL stream found with type='{self.stream_type}'",
            }
        info = streams[0]
        return {
            "device_id": self.descriptor.id,
            "reachable": True,
            "is_simulated": False,
            "message": f"LSL outlet detected: {info.name()} ({info.channel_count()} ch @ {info.nominal_srate()} Hz)",
        }

    def connect(self) -> Dict[str, Any]:
        if not PYLSL_AVAILABLE:
            self.descriptor.status = "error"
            self.descriptor.last_error = "pylsl library unavailable"
            raise RuntimeError(self.descriptor.last_error)

        streams = pylsl.resolve_byprop("type", self.stream_type, timeout=1.0)
        if not streams:
            self._connected = False
            self.descriptor.status = "disconnected"
            self.descriptor.last_error = f"No live LSL stream found for type '{self.stream_type}'."
            raise ConnectionError(self.descriptor.last_error)

        self._inlet = pylsl.StreamInlet(streams[0], max_buflen=30)
        info = self._inlet.info()
        self.descriptor.channel_count = info.channel_count()
        self.descriptor.sampling_rate_hz = info.nominal_srate() or self.descriptor.sampling_rate_hz
        self._connected = True
        self._streaming = True
        self.descriptor.status = "connected"
        self.descriptor.last_error = None
        return {"status": "connected", "is_simulated": False, "stream_name": info.name()}

    def disconnect(self) -> None:
        if self._inlet is not None:
            try:
                self._inlet.close_stream()
            except Exception:
                pass
            self._inlet = None
        self._connected = False
        self._streaming = False
        self.descriptor.status = "disconnected"

    def read_samples(self, max_samples: int = 256) -> Optional[SamplePacket]:
        if not self._connected or self._inlet is None:
            return None
        chunk, timestamps = self._inlet.pull_chunk(timeout=0.0, max_samples=max_samples)
        if not chunk:
            return None
        samples = np.asarray(chunk, dtype=np.float64)
        # LSL timestamps are in seconds; preserve monotonic ns relative to LSL clock + wall offset
        now_ns = time.time_ns()
        lsl_now = pylsl.local_clock()
        t_device_ns = np.array([int(now_ns + (ts - lsl_now) * 1e9) for ts in timestamps], dtype=np.int64)
        return SamplePacket(
            device_id=self.descriptor.id,
            modality=self.descriptor.category,
            sampling_rate_hz=self.descriptor.sampling_rate_hz,
            channel_labels=self.descriptor.channel_labels[: samples.shape[1]],
            units=self.descriptor.units,
            samples=samples,
            t_device_ns=t_device_ns,
            is_simulated=False,
        )
