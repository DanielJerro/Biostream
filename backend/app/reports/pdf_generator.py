"""Branded PDF Report Generator using ReportLab for Strategic Ventures — BIOSTREAM."""
from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.config import ORGANIZATION_ADDRESS, ORGANIZATION_NAME, PRODUCT_NAME, REPORTS_DIR


def generate_session_pdf(
    session: Dict[str, Any],
    subject: Dict[str, Any],
    project: Dict[str, Any],
    report_type: str,
    metrics: Dict[str, Any],
) -> Path:
    """Create a structured scientific & clinical-style PDF report with methodology, results, and limitations."""
    ts = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    out_path = REPORTS_DIR / f"BIOSTREAM_{session['session_code']}_{report_type}_{ts}.pdf"

    doc = SimpleDocTemplate(
        str(out_path),
        pagesize=A4,
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "BSTitle", parent=styles["Heading1"],
        fontSize=18, textColor=colors.HexColor("#0F172A"), spaceAfter=4,
    )
    subtitle_style = ParagraphStyle(
        "BSSub", parent=styles["Normal"],
        fontSize=9, textColor=colors.HexColor("#0E7490"), spaceAfter=12,
    )
    h2_style = ParagraphStyle(
        "BSH2", parent=styles["Heading2"],
        fontSize=12, textColor=colors.HexColor("#0F172A"), spaceBefore=10, spaceAfter=6,
    )
    body_style = ParagraphStyle("BSBody", parent=styles["Normal"], fontSize=9.5, leading=13)
    disclaimer_style = ParagraphStyle(
        "BSWarn", parent=styles["Normal"],
        fontSize=8.5, leading=11.5, textColor=colors.HexColor("#7F1D1D"),
        backColor=colors.HexColor("#FEF2F2"), borderPadding=6,
    )

    story = []
    story.append(Paragraph(f"{PRODUCT_NAME} — {report_type.upper()} ANALYSIS REPORT", title_style))
    story.append(Paragraph(
        f"{ORGANIZATION_NAME} | {ORGANIZATION_ADDRESS} | Generated {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}",
        subtitle_style,
    ))

    sim_label = "SIMULATED / DEMO DATA" if session.get("is_simulated") else "HARDWARE RECORDING"
    meta_rows = [
        ["Session Code", session.get("session_code", "N/A"), "Data Origin", sim_label],
        ["Subject Code", subject.get("subject_code", "N/A"), "Pseudonym", subject.get("pseudonym", "N/A")],
        ["Project", project.get("code", "N/A"), "Assessment Mode", session.get("assessment_mode", "multimodal")],
        ["Recorded At", str(session.get("started_at", "N/A")), "Duration (sec)", str(session.get("duration_sec", 0.0))],
    ]
    t_meta = Table(meta_rows, colWidths=[32 * mm, 55 * mm, 32 * mm, 55 * mm])
    t_meta.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#F1F5F9")),
        ("BACKGROUND", (2, 0), (2, -1), colors.HexColor("#F1F5F9")),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
        ("FONTSIZE", (0, 0), (-1, -1), 8.5),
        ("PADDING", (0, 0), (-1, -1), 5),
    ]))
    story.append(t_meta)
    story.append(Spacer(1, 8))

    story.append(Paragraph("1. Analysis Methodology & Signal Processing Configuration", h2_style))
    story.append(Paragraph(
        metrics.get(
            "methodology",
            "Multimodal signals synchronized onto a shared monotonic session timeline. Digital filtering uses 4th-order zero-phase Butterworth filters and Welch PSD / Pan-Tompkins-style QRS / I-VT / 3D landmark vector kinematics.",
        ),
        body_style,
    ))

    story.append(Paragraph("2. Quantitative Results", h2_style))
    rows = [["Parameter", "Value", "Notes / Units"]]
    flat_items = metrics.get("summary_rows", [])
    if not flat_items:
        for k, v in metrics.items():
            if k in ("methodology", "limitations", "raw_preview", "filtered_preview", "waveform_mv", "timestamps_sec"):
                continue
            if isinstance(v, (int, float, str)):
                rows.append([str(k), str(v), ""])
            elif isinstance(v, dict) and len(v) <= 6:
                for sk, sv in v.items():
                    if isinstance(sv, (int, float, str)):
                        rows.append([f"{k}.{sk}", str(sv), ""])
    else:
        rows.extend(flat_items)

    if len(rows) == 1:
        rows.append(["Data Status", "No recorded quantitative streams present for this modality", "Missing data disclosed"])

    t_res = Table(rows[:35], colWidths=[65 * mm, 55 * mm, 54 * mm])
    t_res.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0F172A")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
        ("FONTSIZE", (0, 0), (-1, -1), 8.5),
        ("PADDING", (0, 0), (-1, -1), 4),
    ]))
    story.append(t_res)
    story.append(Spacer(1, 10))

    story.append(Paragraph("3. Limitations & Scientific Reliability Disclosure", h2_style))
    story.append(Paragraph(
        "BIOSTREAM is a research and biomedical engineering platform and is NOT a certified medical device. "
        "Automated EEG spectral features, ECG R-peak/HRV values, eye-tracking classifications, and landmark-derived joint angles "
        "are algorithmic estimates and must NOT be interpreted as clinical diagnoses. "
        + ("This session contains SIMULATED / DEMO data generated for engineering validation." if session.get("is_simulated") else ""),
        disclaimer_style,
    ))

    doc.build(story)
    return out_path
