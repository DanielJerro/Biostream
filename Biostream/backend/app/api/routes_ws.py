"""WebSocket real-time streaming endpoint for low-latency multimodal visualization."""
from __future__ import annotations

import asyncio
from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect

from app.engine.acquisition import acquisition_engine
from app.security.auth import decode_access_token

router = APIRouter(tags=["WebSocket Streaming"])


@router.websocket("/ws/stream")
async def websocket_stream(websocket: WebSocket, token: str = Query(...)):
    try:
        decode_access_token(token)
    except Exception:
        await websocket.close(code=4001)
        return

    await websocket.accept()
    queue = acquisition_engine.register_ws_client()
    try:
        while True:
            try:
                frame = await asyncio.wait_for(queue.get(), timeout=2.0)
                await websocket.send_json(frame)
            except asyncio.TimeoutError:
                await websocket.send_json({
                    "type": "heartbeat",
                    "recording_state": acquisition_engine.recording_state,
                    "active_session_id": acquisition_engine.active_session_id,
                    "sync_summary": acquisition_engine.sync_engine.get_summary(),
                })
    except WebSocketDisconnect:
        pass
    finally:
        acquisition_engine.unregister_ws_client(queue)
