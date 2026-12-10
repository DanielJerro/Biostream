"""Report Generation (PDF) and Structured Data Export (CSV, EDF+) endpoints."""
from __future__ import annotations

import json
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import FileResponse
from pydantic import BaseModel

from app.biomechanics.kinematics import analyze_walking_gait
from app.dsp.ecg import analyze_ecg
from app.dsp.eeg import analyze_eeg
from app.dsp.emg import analyze_emg
from app.reports.pdf_generator import generate_session_pdf
from app.security.auth import log_audit_event, require_permission
from app.storage.database import get_db
from app.storage.hdf5_store import export_eeg_to_edf, export_stream_to_csv, read_session_streams

router = APIRouter(prefix="/api/reports", tags=["Reports & Export"])


class GenerateReportRequest(BaseModel):
    session_id: str
    report_type: str = "multimodal"


@router.get("")
def list_reports(user=Depends(require_permission("reports:read"))):
    with get_db() as conn:
        rows = conn.execute(
            """
            SELECT r.*, s.session_code, u.username AS generated_by_username
            FROM reports r
            JOIN sessions s ON s.id = r.session_id
            LEFT JOIN users u ON u.id = r.generated_by
            ORDER BY r.id DESC
            """
        ).fetchall()
    return [dict(r) for r in rows]


@router.post("/generate")
def generate_report(body: GenerateReportRequest, user=Depends(require_permission("reports:write"))):
    with get_db() as conn:
        ses = conn.execute("SELECT * FROM sessions WHERE id = ?", (body.session_id,)).fetchone()
        if not ses:
            raise HTTPException(status_code=404, detail="Session not found")
        subj = conn.execute("SELECT * FROM subjects WHERE id = ?", (ses["subject_id"],)).fetchone()
        proj = conn.execute("SELECT * FROM research_projects WHERE id = ?", (ses["project_id"],)).fetchone()

    session_d = dict(ses)
    metrics: dict = {"summary_rows": []}
    if session_d.get("hdf5_path") and Path(session_d["hdf5_path"]).exists():
        import h5py
        with h5py.File(session_d["hdf5_path"], "r") as f:
            if body.report_type in ("eeg", "multimodal") and "eeg" in f["raw"]:
                grp = f["raw"]["eeg"]
                res = analyze_eeg(grp["samples"][:], float(grp.attrs["sampling_rate_hz"]), json.loads(str(grp.attrs["channel_labels"])))
                for b, vals in res.get("band_powers", {}).items():
                    metrics["summary_rows"].append([f"EEG {b.title()} Power", f"{vals['relative_pct']}%", f"{vals['absolute_uv2']} uV^2"])
            if body.report_type in ("emg", "multimodal") and "emg" in f["raw"]:
                grp = f["raw"]["emg"]
                res = analyze_emg(grp["samples"][:], float(grp.attrs["sampling_rate_hz"]), json.loads(str(grp.attrs["channel_labels"])))
                for ch in res.get("channels", []):
                    metrics["summary_rows"].append([f"EMG {ch['label']} Peak RMS", f"{ch['peak_rms_uv']}", "uV"])
            if body.report_type in ("ecg", "multimodal") and "ecg" in f["raw"]:
                grp = f["raw"]["ecg"]
                res = analyze_ecg(grp["samples"][:], float(grp.attrs["sampling_rate_hz"]))
                metrics["summary_rows"].append(["ECG Algorithmic HR", f"{res.get('heart_rate_bpm', 'N/A')}", "BPM (non-diagnostic)"])
                metrics["summary_rows"].append(["ECG RMSSD", f"{res.get('hrv_time_domain', {}).get('rmssd_ms', 'N/A')}", "ms"])
            if body.report_type in ("walking", "gait", "multimodal") and "motion_capture" in f["raw"]:
                grp = f["raw"]["motion_capture"]
                res = analyze_walking_gait(grp["samples"][:], float(grp.attrs["sampling_rate_hz"]))
                sp = res.get("spatiotemporal", {})
                if sp:
                    metrics["summary_rows"].append(["Walking Speed", f"{sp.get('walking_speed_mps')}", "m/s"])
                    metrics["summary_rows"].append(["Cadence", f"{sp.get('cadence_spm')}", "steps/min"])
                    metrics["summary_rows"].append(["Gait Symmetry", f"{sp.get('gait_symmetry_pct')}", "%"])

    pdf_path = generate_session_pdf(session_d, dict(subj), dict(proj), body.report_type, metrics)
    with get_db() as conn:
        cur = conn.execute(
            "INSERT INTO reports (session_id, report_type, format, file_path, generated_by) VALUES (?, ?, 'PDF', ?, ?)",
            (body.session_id, body.report_type, str(pdf_path), user["id"]),
        )
        rep_id = cur.lastrowid
    log_audit_event(user["id"], "report_generate", "report", str(rep_id), {"type": body.report_type}, user["ip_address"])
    return {"id": rep_id, "file_name": pdf_path.name, "download_url": f"/api/reports/{rep_id}/download"}


@router.get("/{report_id}/download")
def download_report(report_id: int, user=Depends(require_permission("reports:read"))):
    with get_db() as conn:
        row = conn.execute("SELECT * FROM reports WHERE id = ?", (report_id,)).fetchone()
    if not row or not Path(row["file_path"]).exists():
        raise HTTPException(status_code=404, detail="Report file not found")
    return FileResponse(row["file_path"], media_type="application/pdf", filename=Path(row["file_path"]).name)


@router.get("/export/{session_id}")
def export_session_data(
    session_id: str,
    stream_key: str = Query("eeg"),
    fmt: str = Query("csv", pattern="^(csv|edf)$"),
    user=Depends(require_permission("sessions:read")),
):
    with get_db() as conn:
        row = conn.execute("SELECT hdf5_path FROM sessions WHERE id = ?", (session_id,)).fetchone()
    if not row or not row["hdf5_path"] or not Path(row["hdf5_path"]).exists():
        raise HTTPException(status_code=404, detail="Session recording archive not found")

    try:
        if fmt == "edf":
            out_path = export_eeg_to_edf(row["hdf5_path"], session_id, stream_key)
            media = "application/octet-stream"
        else:
            out_path = export_stream_to_csv(row["hdf5_path"], session_id, stream_key)
            media = "text/csv"
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc

    log_audit_event(user["id"], "data_export", "session", session_id, {"stream": stream_key, "format": fmt}, user["ip_address"])
    return FileResponse(str(out_path), media_type=media, filename=out_path.name)
