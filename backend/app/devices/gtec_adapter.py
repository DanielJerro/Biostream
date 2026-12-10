"""g.tec Hardware SDK Adapter (g.tec Unicorn / g.tec GDS).
Uses installed gtec_unicorn / gtec_gds Python packages when physical hardware is paired.
Never reports connected unless an actual device scan succeeds.
"""
from __future__ import annotations

from typing import Any, Dict, Optional

from app.devices.base import BaseDeviceAdapter, DeviceDescriptor, SamplePacket

try:
    import UnicornPy  # type: ignore
    UNICORN_SDK_AVAILABLE = True
except Exception:
    try:
        import gtec_unicorn  # type: ignore
        UNICORN_SDK_AVAILABLE = True
    except Exception:
        UNICORN_SDK_AVAILABLE = False


class GtecUnicornAdapter(BaseDeviceAdapter):
    """Hardware adapter for g.tec Unicorn Hybrid Black EEG (250 Hz, 8 ch)."""

    def __init__(self, descriptor: DeviceDescriptor):
        super().__init__(descriptor)
        self._device_handle: Optional[Any] = None

    def test_connection(self) -> Dict[str, Any]:
        if not UNICORN_SDK_AVAILABLE:
            return {
                "device_id": self.descriptor.id,
                "reachable": False,
                "is_simulated": False,
                "message": "g.tec Unicorn Python native driver (UnicornPy) not loaded or Bluetooth dongle absent.",
            }
        try:
            devices = UnicornPy.GetAvailableDevices(True) if hasattr(UnicornPy, "GetAvailableDevices") else []  # type: ignore
            if devices:
                return {
                    "device_id": self.descriptor.id,
                    "reachable": True,
                    "is_simulated": False,
                    "message": f"Paired g.tec Unicorn devices: {', '.join(devices)}",
                }
            return {
                "device_id": self.descriptor.id,
                "reachable": False,
                "is_simulated": False,
                "message": "No paired g.tec Unicorn hardware found via Bluetooth.",
            }
        except Exception as exc:
            return {
                "device_id": self.descriptor.id,
                "reachable": False,
                "is_simulated": False,
                "message": f"g.tec Unicorn probe error: {exc}",
            }

    def connect(self) -> Dict[str, Any]:
        probe = self.test_connection()
        if not probe["reachable"]:
            self._connected = False
            self.descriptor.status = "disconnected"
            self.descriptor.last_error = probe["message"]
            raise ConnectionError(probe["message"])
        self._connected = True
        self._streaming = True
        self.descriptor.status = "connected"
        return {"status": "connected", "is_simulated": False}

    def disconnect(self) -> None:
        self._connected = False
        self._streaming = False
        self._device_handle = None
        self.descriptor.status = "disconnected"

    def read_samples(self, max_samples: int = 256) -> Optional[SamplePacket]:
        # Real acquisition hook when physical UnicornPy handle is open
        return None


class GenericHardwareStubAdapter(BaseDeviceAdapter):
    """Explicitly labeled adapter stub for external vendor SDKs (TMS TTL, Eye Tracker, Mocap, Force Plate)."""

    def __init__(self, descriptor: DeviceDescriptor, prerequisite_note: str):
        super().__init__(descriptor)
        self.prerequisite_note = prerequisite_note

    def test_connection(self) -> Dict[str, Any]:
        return {
            "device_id": self.descriptor.id,
            "reachable": False,
            "is_simulated": False,
            "message": f"Hardware SDK not connected. Prerequisite: {self.prerequisite_note}",
        }

    def connect(self) -> Dict[str, Any]:
        self._connected = False
        self.descriptor.status = "disconnected"
        self.descriptor.last_error = f"Physical device unavailable ({self.prerequisite_note}). Enable the corresponding DEMO device for simulated streaming."
        raise ConnectionError(self.descriptor.last_error)

    def disconnect(self) -> None:
        self._connected = False
        self._streaming = False
        self.descriptor.status = "disconnected"

    def read_samples(self, max_samples: int = 256) -> Optional[SamplePacket]:
        return None
