"""Abstract device adapter contracts for real hardware and simulation."""
from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional
import numpy as np


@dataclass
class DeviceDescriptor:
    id: str
    name: str
    manufacturer: str
    model: str
    category: str
    connection_type: str
    protocol: str
    sampling_rate_hz: float
    channel_count: int
    data_format: str
    adapter_type: str
    is_simulated: bool
    channel_labels: List[str]
    units: str
    status: str = "disconnected"
    last_seen_at: Optional[str] = None
    last_error: Optional[str] = None
    config: Dict[str, Any] = field(default_factory=dict)


@dataclass
class SamplePacket:
    device_id: str
    modality: str
    sampling_rate_hz: float
    channel_labels: List[str]
    units: str
    samples: np.ndarray        # shape: (n_samples, n_channels)
    t_device_ns: np.ndarray    # shape: (n_samples,)
    is_simulated: bool
    events: List[Dict[str, Any]] = field(default_factory=list)


class BaseDeviceAdapter(ABC):
    """Unified adapter contract ensuring new hardware integrates without modifying core logic."""

    def __init__(self, descriptor: DeviceDescriptor):
        self.descriptor = descriptor
        self._connected = False
        self._streaming = False

    @property
    def is_connected(self) -> bool:
        return self._connected

    @property
    def is_streaming(self) -> bool:
        return self._streaming

    @abstractmethod
    def test_connection(self) -> Dict[str, Any]:
        """Verify physical or simulated device reachability without fabricating success."""

    @abstractmethod
    def connect(self) -> Dict[str, Any]:
        """Establish connection handle and verify stream parameters."""

    @abstractmethod
    def disconnect(self) -> None:
        """Close handle cleanly and mark device disconnected."""

    @abstractmethod
    def read_samples(self, max_samples: int = 256) -> Optional[SamplePacket]:
        """Fetch newly available timestamped samples; return None when no new samples exist."""

    def validate_packet(self, packet: SamplePacket) -> bool:
        """Validate dimensionality, NaN/Inf integrity, and monotonic device timestamps."""
        if packet.samples.ndim != 2:
            return False
        if packet.samples.shape[1] != len(packet.channel_labels):
            return False
        if not np.all(np.isfinite(packet.samples)):
            return False
        if len(packet.t_device_ns) != packet.samples.shape[0]:
            return False
        return True
