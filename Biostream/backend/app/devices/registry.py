"""Central Device Registry managing real hardware adapters and explicit DEMO simulators."""
from __future__ import annotations

from datetime import datetime, timezone
import json
from typing import Dict, List, Optional

from app.devices.base import BaseDeviceAdapter, DeviceDescriptor
from app.devices.demo_simulator import BODY_JOINTS, DemoDeviceAdapter
from app.devices.gtec_adapter import GenericHardwareStubAdapter, GtecUnicornAdapter
from app.devices.lsl_adapter import LSLDeviceAdapter, discover_lsl_streams
from app.storage.database import get_db, init_db

MOTION_LABELS = [f"{j}_{ax}" for j in BODY_JOINTS for ax in ("x", "y", "z")]


def build_default_descriptors() -> List[DeviceDescriptor]:
    """Define both explicit DEMO devices and real hardware integration slots."""
    return [
        # --- EXPLICIT DEMO / SIMULATED DEVICES ---
        DeviceDescriptor(
            id="demo-eeg-01",
            name="BIOSTREAM Demo EEG Amplifier (SIMULATED)",
            manufacturer="Strategic Ventures SimLab",
            model="SV-EEG-8-SIM",
            category="eeg",
            connection_type="Virtual RingBuffer",
            protocol="Internal SIM",
            sampling_rate_hz=250.0,
            channel_count=8,
            data_format="float64/uV",
            adapter_type="demo",
            is_simulated=True,
            channel_labels=["Fp1", "Fp2", "C3", "C4", "P3", "P4", "O1", "O2"],
            units="uV",
            config={"montage": "10-20", "reference": "A1/A2", "notch_hz": 50},
        ),
        DeviceDescriptor(
            id="demo-emg-01",
            name="BIOSTREAM Demo sEMG System (SIMULATED)",
            manufacturer="Strategic Ventures SimLab",
            model="SV-EMG-4-SIM",
            category="emg",
            connection_type="Virtual RingBuffer",
            protocol="Internal SIM",
            sampling_rate_hz=1000.0,
            channel_count=4,
            data_format="float64/uV",
            adapter_type="demo",
            is_simulated=True,
            channel_labels=["L_Tibialis", "L_Gastroc", "R_Tibialis", "R_Gastroc"],
            units="uV",
            config={"muscle_group": "Lower Limb Gait"},
        ),
        DeviceDescriptor(
            id="demo-ecg-01",
            name="BIOSTREAM Demo 2-Lead ECG (SIMULATED)",
            manufacturer="Strategic Ventures SimLab",
            model="SV-ECG-2-SIM",
            category="ecg",
            connection_type="Virtual RingBuffer",
            protocol="Internal SIM",
            sampling_rate_hz=500.0,
            channel_count=2,
            data_format="float64/mV",
            adapter_type="demo",
            is_simulated=True,
            channel_labels=["Lead_I", "Lead_II"],
            units="mV",
            config={"lead_config": "Bipolar Limb"},
        ),
        DeviceDescriptor(
            id="demo-tms-01",
            name="BIOSTREAM Demo TMS Trigger Interface (SIMULATED)",
            manufacturer="Strategic Ventures SimLab",
            model="SV-TMS-TTL-SIM",
            category="tms",
            connection_type="Virtual TTL",
            protocol="Internal SIM",
            sampling_rate_hz=1000.0,
            channel_count=1,
            data_format="TTL_5V",
            adapter_type="demo",
            is_simulated=True,
            channel_labels=["TTL_Trigger"],
            units="V",
            config={"artifact_blanking_ms": 15.0},
        ),
        DeviceDescriptor(
            id="demo-eye-01",
            name="BIOSTREAM Demo Eye Tracker 120Hz (SIMULATED)",
            manufacturer="Strategic Ventures SimLab",
            model="SV-EYE-120-SIM",
            category="eye_tracker",
            connection_type="Virtual Gaze Stream",
            protocol="Internal SIM",
            sampling_rate_hz=120.0,
            channel_count=5,
            data_format="float64/norm_mm",
            adapter_type="demo",
            is_simulated=True,
            channel_labels=["Gaze_X", "Gaze_Y", "Pupil_L_mm", "Pupil_R_mm", "Confidence"],
            units="norm/mm",
            config={"screen_res": [1920, 1080]},
        ),
        DeviceDescriptor(
            id="demo-mocap-01",
            name="BIOSTREAM Demo 3D Motion Capture 60Hz (SIMULATED)",
            manufacturer="Strategic Ventures SimLab",
            model="SV-MOCAP-18J-SIM",
            category="motion_capture",
            connection_type="Virtual Skeletal Stream",
            protocol="Internal SIM",
            sampling_rate_hz=60.0,
            channel_count=54,
            data_format="XYZ_meters",
            adapter_type="demo",
            is_simulated=True,
            channel_labels=MOTION_LABELS,
            units="m",
            config={"skeleton": "BIOSTREAM_18J", "mode": "walking"},
        ),
        DeviceDescriptor(
            id="demo-force-01",
            name="BIOSTREAM Demo Dual Force Plate 100Hz (SIMULATED)",
            manufacturer="Strategic Ventures SimLab",
            model="SV-FP-2-SIM",
            category="force_plate",
            connection_type="Virtual Analog",
            protocol="Internal SIM",
            sampling_rate_hz=100.0,
            channel_count=5,
            data_format="float64/N_m",
            adapter_type="demo",
            is_simulated=True,
            channel_labels=["Fz_Left_N", "Fz_Right_N", "F_AP_N", "CoP_X_m", "CoP_Y_m"],
            units="N",
            config={"plates": 2},
        ),
        # --- REAL HARDWARE INTEGRATION ADAPTERS ---
        DeviceDescriptor(
            id="hw-gtec-unicorn",
            name="g.tec Unicorn Hybrid Black EEG",
            manufacturer="g.tec medical engineering",
            model="Unicorn Hybrid Black",
            category="eeg",
            connection_type="Bluetooth BLE",
            protocol="g.tec Unicorn API",
            sampling_rate_hz=250.0,
            channel_count=8,
            data_format="float64/uV",
            adapter_type="gtec_unicorn",
            is_simulated=False,
            channel_labels=["Fz", "C3", "Cz", "C4", "Pz", "PO7", "Oz", "PO8"],
            units="uV",
            config={"montage": "Unicorn-8"},
        ),
        DeviceDescriptor(
            id="hw-lsl-eeg",
            name="Lab Streaming Layer (LSL) EEG Inlet",
            manufacturer="Generic LSL Compatible",
            model="LSL-EEG-Inlet",
            category="eeg",
            connection_type="Network / Local LSL",
            protocol="LSL (pylsl)",
            sampling_rate_hz=250.0,
            channel_count=8,
            data_format="float64/uV",
            adapter_type="lsl_eeg",
            is_simulated=False,
            channel_labels=["Ch1", "Ch2", "Ch3", "Ch4", "Ch5", "Ch6", "Ch7", "Ch8"],
            units="uV",
        ),
        DeviceDescriptor(
            id="hw-lsl-emg",
            name="Lab Streaming Layer (LSL) EMG Inlet",
            manufacturer="Generic LSL Compatible",
            model="LSL-EMG-Inlet",
            category="emg",
            connection_type="Network / Local LSL",
            protocol="LSL (pylsl)",
            sampling_rate_hz=1000.0,
            channel_count=4,
            data_format="float64/uV",
            adapter_type="lsl_emg",
            is_simulated=False,
            channel_labels=["EMG1", "EMG2", "EMG3", "EMG4"],
            units="uV",
        ),
        DeviceDescriptor(
            id="hw-tms-ttl",
            name="TMS External TTL Trigger Box",
            manufacturer="Generic BNC/TTL",
            model="USB-TTL-Sync",
            category="tms",
            connection_type="USB Serial / Parallel TTL",
            protocol="TTL 5V Rising-Edge",
            sampling_rate_hz=2000.0,
            channel_count=1,
            data_format="digital_event",
            adapter_type="stub_tms",
            is_simulated=False,
            channel_labels=["TTL_In"],
            units="V",
        ),
        DeviceDescriptor(
            id="hw-eye-sdk",
            name="Research Eye Tracker SDK Adapter",
            manufacturer="Tobii / Pupil Labs Compatible",
            model="Gaze-SDK-Bridge",
            category="eye_tracker",
            connection_type="USB / WebSocket / LSL",
            protocol="Vendor SDK / LSL",
            sampling_rate_hz=120.0,
            channel_count=5,
            data_format="float64/norm_mm",
            adapter_type="stub_eye",
            is_simulated=False,
            channel_labels=["Gaze_X", "Gaze_Y", "Pupil_L_mm", "Pupil_R_mm", "Confidence"],
            units="norm/mm",
        ),
        DeviceDescriptor(
            id="hw-imu-mocap",
            name="Wearable IMU / Optical Mocap Adapter",
            manufacturer="Xsens / OptiTrack / Vicon Compatible",
            model="Mocap-SDK-Bridge",
            category="imu",
            connection_type="UDP / LSL",
            protocol="NatNet / LSL",
            sampling_rate_hz=60.0,
            channel_count=54,
            data_format="XYZ_meters",
            adapter_type="stub_mocap",
            is_simulated=False,
            channel_labels=MOTION_LABELS,
            units="m",
        ),
    ]


class DeviceRegistry:
    """Thread-safe catalog of all registered devices and active adapters."""

    def __init__(self) -> None:
        self._adapters: Dict[str, BaseDeviceAdapter] = {}
        self._init_catalog()

    def _init_catalog(self) -> None:
        init_db()
        descriptors = build_default_descriptors()
        with get_db() as conn:
            for d in descriptors:
                if d.adapter_type == "demo":
                    adapter: BaseDeviceAdapter = DemoDeviceAdapter(d)
                elif d.adapter_type == "gtec_unicorn":
                    adapter = GtecUnicornAdapter(d)
                elif d.adapter_type == "lsl_eeg":
                    adapter = LSLDeviceAdapter(d, stream_type="EEG")
                elif d.adapter_type == "lsl_emg":
                    adapter = LSLDeviceAdapter(d, stream_type="EMG")
                elif d.adapter_type == "stub_tms":
                    adapter = GenericHardwareStubAdapter(d, "Connect USB-TTL hardware or stream LSL Marker outlet")
                elif d.adapter_type == "stub_eye":
                    adapter = GenericHardwareStubAdapter(d, "Install Tobii Pro SDK / Pupil Capture LSL plugin")
                else:
                    adapter = GenericHardwareStubAdapter(d, "Connect Xsens/OptiTrack UDP or LSL Pose stream")

                self._adapters[d.id] = adapter
                conn.execute(
                    """
                    INSERT OR IGNORE INTO devices
                    (id, name, manufacturer, model, category, connection_type, protocol,
                     sampling_rate_hz, channel_count, data_format, adapter_type, is_simulated, status, config_json)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        d.id, d.name, d.manufacturer, d.model, d.category, d.connection_type,
                        d.protocol, d.sampling_rate_hz, d.channel_count, d.data_format,
                        d.adapter_type, 1 if d.is_simulated else 0, d.status, json.dumps(d.config),
                    ),
                )

    def list_devices(self) -> List[Dict]:
        out = []
        for dev_id, adp in self._adapters.items():
            d = adp.descriptor
            out.append({
                "id": d.id,
                "name": d.name,
                "manufacturer": d.manufacturer,
                "model": d.model,
                "category": d.category,
                "connection_type": d.connection_type,
                "protocol": d.protocol,
                "sampling_rate_hz": d.sampling_rate_hz,
                "channel_count": d.channel_count,
                "data_format": d.data_format,
                "adapter_type": d.adapter_type,
                "is_simulated": d.is_simulated,
                "status": d.status,
                "last_seen_at": d.last_seen_at,
                "last_error": d.last_error,
                "channel_labels": d.channel_labels,
                "units": d.units,
                "config": d.config,
            })
        return out

    def get_adapter(self, device_id: str) -> Optional[BaseDeviceAdapter]:
        return self._adapters.get(device_id)

    def connect_device(self, device_id: str) -> Dict:
        adp = self._adapters.get(device_id)
        if not adp:
            raise KeyError(f"Unknown device '{device_id}'")
        res = adp.connect()
        now = datetime.now(timezone.utc).isoformat()
        adp.descriptor.last_seen_at = now
        with get_db() as conn:
            conn.execute(
                "UPDATE devices SET status=?, last_seen_at=? WHERE id=?",
                (adp.descriptor.status, now, device_id),
            )
        return res

    def disconnect_device(self, device_id: str) -> None:
        adp = self._adapters.get(device_id)
        if not adp:
            raise KeyError(f"Unknown device '{device_id}'")
        adp.disconnect()
        with get_db() as conn:
            conn.execute("UPDATE devices SET status='disconnected' WHERE id=?", (device_id,))

    def test_device(self, device_id: str) -> Dict:
        adp = self._adapters.get(device_id)
        if not adp:
            raise KeyError(f"Unknown device '{device_id}'")
        return adp.test_connection()

    def connect_all_demo(self) -> List[str]:
        connected = []
        for dev_id, adp in self._adapters.items():
            if adp.descriptor.is_simulated:
                self.connect_device(dev_id)
                connected.append(dev_id)
        return connected

    def disconnect_all_demo(self) -> List[str]:
        disconnected = []
        for dev_id, adp in self._adapters.items():
            if adp.descriptor.is_simulated and adp.is_connected:
                self.disconnect_device(dev_id)
                disconnected.append(dev_id)
        return disconnected

    def set_demo_gait_mode(self, mode: str) -> None:
        adp = self._adapters.get("demo-mocap-01")
        if isinstance(adp, DemoDeviceAdapter):
            adp.set_gait_mode(mode)
            adp.descriptor.config["mode"] = mode

    def discover_hardware(self) -> Dict:
        lsl_streams = discover_lsl_streams(timeout=0.4)
        gtec_probe = self._adapters["hw-gtec-unicorn"].test_connection()
        return {
            "lsl_streams": lsl_streams,
            "gtec_unicorn": gtec_probe,
        }


device_registry = DeviceRegistry()
