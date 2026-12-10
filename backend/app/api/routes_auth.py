"""Authentication, user profile, and audit log endpoints."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel

from app.security.auth import (
    create_access_token,
    get_current_user,
    log_audit_event,
    require_permission,
    verify_password,
)
from app.storage.database import get_db

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


class LoginRequest(BaseModel):
    username: str
    password: str


@router.post("/login")
def login(body: LoginRequest, request: Request):
    with get_db() as conn:
        row = conn.execute(
            """
            SELECT u.id, u.username, u.email, u.full_name, u.password_hash, u.is_active,
                   r.name AS role_name, r.permissions_json
            FROM users u
            JOIN roles r ON r.id = u.role_id
            WHERE u.username = ?
            """,
            (body.username.strip(),),
        ).fetchone()
    if not row or not row["is_active"] or not verify_password(body.password, row["password_hash"]):
        log_audit_event(None, "login_failed", "auth", body.username, {"reason": "invalid_credentials"})
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid username or password")

    token = create_access_token({"sub": row["id"], "username": row["username"], "role": row["role_name"]})
    ip = request.client.host if request.client else "127.0.0.1"
    log_audit_event(row["id"], "login_success", "auth", str(row["id"]), {"role": row["role_name"]}, ip)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": row["id"],
            "username": row["username"],
            "email": row["email"],
            "full_name": row["full_name"],
            "role": row["role_name"],
        },
    }


@router.get("/me")
def me(user=Depends(get_current_user)):
    return user


@router.get("/audit-logs")
def get_audit_logs(limit: int = 50, user=Depends(require_permission("audit:read"))):
    with get_db() as conn:
        rows = conn.execute(
            """
            SELECT a.id, a.action, a.resource_type, a.resource_id, a.details_json, a.ip_address, a.created_at,
                   u.username
            FROM audit_logs a
            LEFT JOIN users u ON u.id = a.user_id
            ORDER BY a.id DESC LIMIT ?
            """,
            (min(limit, 200),),
        ).fetchall()
    return [dict(r) for r in rows]
