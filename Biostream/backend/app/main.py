"""BIOSTREAM FastAPI Application Entrypoint."""
from __future__ import annotations

from contextlib import asynccontextmanager
from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import (
    routes_analysis,
    routes_auth,
    routes_devices,
    routes_projects,
    routes_reports,
    routes_sessions,
    routes_subjects,
    routes_ws,
)
from app.config import (
    APP_VERSION,
    CORS_ORIGINS,
    ORGANIZATION_ADDRESS,
    ORGANIZATION_NAME,
    PRODUCT_NAME,
    PRODUCT_TAGLINE,
)
from app.devices.registry import device_registry
from app.engine.acquisition import acquisition_engine
from app.security.auth import get_current_user
from app.storage.database import get_db, init_db


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    await acquisition_engine.start_loop()
    try:
        yield
    finally:
        await acquisition_engine.stop_loop()


app = FastAPI(
    title=f"{PRODUCT_NAME} Multimodal Biosignal & 3D Biomechanics API",
    description=f"{PRODUCT_TAGLINE} — Developed by {ORGANIZATION_NAME} ({ORGANIZATION_ADDRESS})",
    version=APP_VERSION,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(routes_auth.router)
app.include_router(routes_devices.router)
app.include_router(routes_subjects.router)
app.include_router(routes_projects.router)
app.include_router(routes_sessions.router)
app.include_router(routes_analysis.router)
app.include_router(routes_reports.router)
app.include_router(routes_ws.router)


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "product": PRODUCT_NAME,
        "organization": ORGANIZATION_NAME,
        "version": APP_VERSION,
    }


@app.get("/api/dashboard/overview")
def dashboard_overview(user=Depends(get_current_user)):
    with get_db() as conn:
        subj_count = conn.execute("SELECT COUNT(*) AS c FROM subjects").fetchone()["c"]
        sess_count = conn.execute("SELECT COUNT(*) AS c FROM sessions").fetchone()["c"]
        proj_count = conn.execute("SELECT COUNT(*) AS c FROM research_projects").fetchone()["c"]
        total_dur = conn.execute("SELECT COALESCE(SUM(duration_sec), 0) AS d FROM sessions").fetchone()["d"]
        recent_sessions = conn.execute(
            """
            SELECT s.id, s.session_code, s.assessment_mode, s.status, s.started_at, s.duration_sec, s.is_simulated,
                   sub.subject_code, p.code AS project_code
            FROM sessions s
            JOIN subjects sub ON sub.id = s.subject_id
            JOIN research_projects p ON p.id = s.project_id
            ORDER BY s.started_at DESC LIMIT 8
            """
        ).fetchall()
        recent_audit = conn.execute(
            "SELECT action, resource_type, resource_id, created_at FROM audit_logs ORDER BY id DESC LIMIT 8"
        ).fetchall()

    devices = device_registry.list_devices()
    connected_devices = [d for d in devices if d["status"].startswith("connected")]
    return {
        "metrics": {
            "total_subjects": subj_count,
            "total_sessions": sess_count,
            "total_projects": proj_count,
            "connected_devices": len(connected_devices),
            "active_streams": len(connected_devices),
            "total_recording_duration_sec": round(float(total_dur), 1),
        },
        "devices": devices,
        "recording": acquisition_engine.get_recording_status(),
        "recent_sessions": [dict(r) for r in recent_sessions],
        "recent_activity": [dict(r) for r in recent_audit],
    }
