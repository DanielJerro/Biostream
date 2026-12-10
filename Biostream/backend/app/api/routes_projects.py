"""Research project management endpoints."""
from __future__ import annotations

import json
from typing import Any, Dict
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.security.auth import log_audit_event, require_permission
from app.storage.database import get_db

router = APIRouter(prefix="/api/projects", tags=["Projects"])


class ProjectCreate(BaseModel):
    code: str
    title: str
    objectives: str = ""
    protocol_summary: str = ""
    analysis_config: Dict[str, Any] = {}


@router.get("")
def list_projects(user=Depends(require_permission("projects:read"))):
    with get_db() as conn:
        rows = conn.execute(
            """
            SELECT p.*, COUNT(DISTINCT s.id) AS session_count
            FROM research_projects p
            LEFT JOIN sessions s ON s.project_id = p.id
            GROUP BY p.id
            ORDER BY p.id DESC
            """
        ).fetchall()
    return [dict(r) for r in rows]


@router.post("", status_code=201)
def create_project(body: ProjectCreate, user=Depends(require_permission("projects:write"))):
    with get_db() as conn:
        if conn.execute("SELECT id FROM research_projects WHERE code = ?", (body.code,)).fetchone():
            raise HTTPException(status_code=409, detail="Project code already exists")
        cur = conn.execute(
            """
            INSERT INTO research_projects (code, title, objectives, protocol_summary, analysis_config_json, principal_investigator_id)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (body.code, body.title, body.objectives, body.protocol_summary, json.dumps(body.analysis_config), user["id"]),
        )
        pid = cur.lastrowid
    log_audit_event(user["id"], "project_create", "project", str(pid), {"code": body.code}, user["ip_address"])
    return {"id": pid, **body.model_dump()}
