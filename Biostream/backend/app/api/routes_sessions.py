"""Session recording, playback, listing, and metadata endpoints."""
from __future__ import annotations

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from app.engine.acquisition import acquisition_engine
from app.security.auth import log_audit_event, require_permission
from app.storage.database import get_db
from app.storage.hdf5_store import read_session_streams, read_session_window

router = APIRouter(prefix="/api/sessions", tags=["Sessions"])


class StartRecordingRequest(BaseModel):
    subject_id: int
    project_id: int
    assessment_mode: str = "multimodal"
    notes: str = ""


class StopRecordingRequest(BaseModel):
    discard: bool = False


@router.get("")
def list_sessions(
    subject_id: Optional[int] = None,
    project_id: Optional[int] = None,
    assessment_mode: Optional[str] = None,
    user=Depends(require_permission("sessions:read")),
):
    sql = """
        SELECT s.*, sub.subject_code, sub.pseudonym, p.code AS project_code, p.title AS project_title,
               u.username AS operator_username
        FROM sessions s
        JOIN subjects sub ON sub.id = s.subject_id
        JOIN research_projects p ON p.id = s.project_id
        JOIN users u ON u.id = s.operator_id
        WHERE 1=1
    """
    params = []
    if subject_id is not None:
        sql += " AND s.subject_id = ?"
        params.append(subject_id)
    if project_id is not None:
        sql += " AND s.project_id = ?"
        params.append(project_id)
    if assessment_mode:
        sql += " AND s.assessment_mode = ?"
        params.append(assessment_mode)
    sql += " ORDER BY s.started_at DESC"
    with get_db() as conn:
        rows = conn.execute(sql, tuple(params)).fetchall()
    return [dict(r) for r in rows]


@router.get("/recording/status")
def recording_status(user=Depends(require_permission("sessions:read"))):
    return acquisition_engine.get_recording_status()


@router.post("/recording/start")
def start_recording(body: StartRecordingRequest, user=Depends(require_permission("sessions:write"))):
    try:
        res = acquisition_engine.start_recording(
            subject_id=body.subject_id,
            project_id=body.project_id,
            operator_id=user["id"],
            assessment_mode=body.assessment_mode,
            notes=body.notes,
        )
        log_audit_event(user["id"], "recording_start", "session", res["session_id"], res, user["ip_address"])
        return res
    except RuntimeError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@router.post("/recording/pause")
def pause_recording(user=Depends(require_permission("sessions:write"))):
    try:
        return acquisition_engine.pause_recording()
    except RuntimeError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@router.post("/recording/resume")
def resume_recording(user=Depends(require_permission("sessions:write"))):
    try:
        return acquisition_engine.resume_recording()
    except RuntimeError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@router.post("/recording/stop")
def stop_recording(body: StopRecordingRequest, user=Depends(require_permission("sessions:write"))):
    try:
        res = acquisition_engine.stop_recording(discard=body.discard)
        log_audit_event(user["id"], "recording_stop", "session", res["session_id"], res, user["ip_address"])
        return res
    except RuntimeError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@router.get("/{session_id}")
def get_session_detail(session_id: str, user=Depends(require_permission("sessions:read"))):
    with get_db() as conn:
        row = conn.execute(
            """
            SELECT s.*, sub.subject_code, sub.pseudonym, p.code AS project_code, p.title AS project_title
            FROM sessions s
            JOIN subjects sub ON sub.id = s.subject_id
            JOIN research_projects p ON p.id = s.project_id
            WHERE s.id = ?
            """,
            (session_id,),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Session not found")
        streams = conn.execute("SELECT * FROM acquisition_streams WHERE session_id = ?", (session_id,)).fetchall()
        triggers = conn.execute("SELECT * FROM trigger_events WHERE session_id = ? ORDER BY t_session_ns ASC", (session_id,)).fetchall()
    detail = dict(row)
    detail["db_streams"] = [dict(x) for x in streams]
    detail["trigger_events"] = [dict(x) for x in triggers]
    if detail.get("hdf5_path"):
        try:
            detail["archive"] = read_session_streams(detail["hdf5_path"])
        except FileNotFoundError:
            detail["archive"] = None
    return detail


@router.get("/{session_id}/playback")
def get_session_playback_window(
    session_id: str,
    stream_key: str = Query("eeg"),
    start_sec: float = Query(0.0, ge=0.0),
    duration_sec: float = Query(10.0, gt=0.0, le=120.0),
    max_points: int = Query(1500, ge=50, le=5000),
    user=Depends(require_permission("sessions:read")),
):
    with get_db() as conn:
        row = conn.execute("SELECT hdf5_path FROM sessions WHERE id = ?", (session_id,)).fetchone()
    if not row or not row["hdf5_path"]:
        raise HTTPException(status_code=404, detail="Session recording archive not found")
    try:
        return read_session_window(row["hdf5_path"], stream_key, start_sec, duration_sec, max_points)
    except (FileNotFoundError, KeyError) as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
