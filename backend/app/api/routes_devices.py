"""Device management, hardware discovery, connection testing, and configuration endpoints."""
from __future__ import annotations

import json
from typing import Any, Dict, List
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.devices.registry import device_registry
from app.security.auth import log_audit_event, require_permission
from app.storage.database import get_db

router = APIRouter(prefix="/api/devices", tags=["Devices"])


class GaitModeRequest(BaseModel):
    mode: str


class DeviceConfigRequest(BaseModel):
    name: str
    montage: str = "10-20"
    gain: float = 1.0
    channels: List[str] = []
    filter_preset: Dict[str, Any] = {}


@router.get("")
def list_devices(user=Depends(require_permission("devices:read"))):
    return device_registry.list_devices()


@router.get("/discover")
def discover_hardware(user=Depends(require_permission("devices:read"))):
    return device_registry.discover_hardware()


@router.post("/{device_id}/test")
def test_device(device_id: str, user=Depends(require_permission("devices:read"))):
    try:
        return device_registry.test_device(device_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/{device_id}/connect")
def connect_device(device_id: str, user=Depends(require_permission("devices:write"))):
    try:
        res = device_registry.connect_device(device_id)
        log_audit_event(user["id"], "device_connect", "device", device_id, res, user["ip_address"])
        return res
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ConnectionError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.post("/{device_id}/disconnect")
def disconnect_device(device_id: str, user=Depends(require_permission("devices:write"))):
    try:
        device_registry.disconnect_device(device_id)
        log_audit_event(user["id"], "device_disconnect", "device", device_id, {}, user["ip_address"])
        return {"device_id": device_id, "status": "disconnected"}
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/demo/connect-all")
def connect_all_demo(user=Depends(require_permission("devices:write"))):
    ids = device_registry.connect_all_demo()
    log_audit_event(user["id"], "demo_connect_all", "device", "demo", {"devices": ids}, user["ip_address"])
    return {"connected": ids, "is_simulated": True}


@router.post("/demo/disconnect-all")
def disconnect_all_demo(user=Depends(require_permission("devices:write"))):
    ids = device_registry.disconnect_all_demo()
    return {"disconnected": ids}


@router.post("/demo/gait-mode")
def set_demo_gait_mode(body: GaitModeRequest, user=Depends(require_permission("devices:write"))):
    if body.mode not in ("walking", "standing", "sitting"):
        raise HTTPException(status_code=400, detail="Mode must be walking, standing, or sitting")
    device_registry.set_demo_gait_mode(body.mode)
    return {"mode": body.mode, "is_simulated": True}


@router.post("/{device_id}/configure")
def save_device_config(device_id: str, body: DeviceConfigRequest, user=Depends(require_permission("devices:write"))):
    adp = device_registry.get_adapter(device_id)
    if not adp:
        raise HTTPException(status_code=404, detail=f"Device '{device_id}' not found")
    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO device_configurations (device_id, name, channels_json, montage, gain, filter_preset_json)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (device_id, body.name, json.dumps(body.channels or adp.descriptor.channel_labels), body.montage, body.gain, json.dumps(body.filter_preset)),
        )
    adp.descriptor.config.update({"montage": body.montage, "gain": body.gain, "filter_preset": body.filter_preset})
    return {"status": "saved", "device_id": device_id}
