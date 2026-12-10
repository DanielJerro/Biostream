"""Subject management endpoints with pseudonymized identifiers."""
from __future__ import annotations

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.security.auth import log_audit_event, require_permission
from app.storage.database import get_db

router = APIRouter(prefix="/api/subjects", tags=["Subjects"])


class SubjectCreate(BaseModel):
    subject_code: str
    pseudonym: str
    age_years: Optional[int] = None
    sex: Optional[str] = None
    height_cm: Optional[float] = None
    weight_kg: Optional[float] = None
    dominant_side: str = "right"
    notes: str = ""


@router.get("")
def list_subjects(user=Depends(require_permission("subjects:read"))):
    with get_db() as conn:
        rows = conn.execute(
            """
            SELECT s.*, COUNT(ses.id) AS session_count
            FROM subjects s
            LEFT JOIN sessions ses ON ses.subject_id = s.id
            GROUP BY s.id
            ORDER BY s.id DESC
            """
        ).fetchall()
    return [dict(r) for r in rows]


@router.post("", status_code=201)
def create_subject(body: SubjectCreate, user=Depends(require_permission("subjects:write"))):
    with get_db() as conn:
        existing = conn.execute("SELECT id FROM subjects WHERE subject_code = ?", (body.subject_code,)).fetchone()
        if existing:
            raise HTTPException(status_code=409, detail="Subject code already exists")
        cur = conn.execute(
            """
            INSERT INTO subjects (subject_code, pseudonym, age_years, sex, height_cm, weight_kg, dominant_side, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (body.subject_code, body.pseudonym, body.age_years, body.sex, body.height_cm, body.weight_kg, body.dominant_side, body.notes),
        )
        sid = cur.lastrowid
    log_audit_event(user["id"], "subject_create", "subject", str(sid), {"code": body.subject_code}, user["ip_address"])
    return {"id": sid, **body.model_dump()}
