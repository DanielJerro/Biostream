"""Authentication, password hashing, HMAC-SHA256 token verification, RBAC, and audit logging."""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import time
from typing import Any, Dict, List, Optional

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import SECRET_KEY, TOKEN_TTL_SECONDS
from app.storage.database import get_db

bearer_scheme = HTTPBearer(auto_error=False)

ROLE_PERMISSIONS: Dict[str, List[str]] = {
    "admin": [
        "devices:read", "devices:write", "sessions:read", "sessions:write",
        "subjects:read", "subjects:write", "projects:read", "projects:write",
        "reports:read", "reports:write", "settings:write", "audit:read", "users:manage",
    ],
    "researcher": [
        "devices:read", "devices:write", "sessions:read", "sessions:write",
        "subjects:read", "subjects:write", "projects:read", "projects:write",
        "reports:read", "reports:write",
    ],
    "clinician": [
        "devices:read", "devices:write", "sessions:read", "sessions:write",
        "subjects:read", "subjects:write", "projects:read", "reports:read", "reports:write",
    ],
    "observer": [
        "devices:read", "sessions:read", "subjects:read", "projects:read", "reports:read",
    ],
}


def hash_password(password: str, salt: Optional[bytes] = None) -> str:
    """Hash a password with PBKDF2-HMAC-SHA256 and random 16-byte salt."""
    if salt is None:
        salt = os.urandom(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 200_000)
    return f"pbkdf2_sha256$200000${base64.b64encode(salt).decode()}${base64.b64encode(dk).decode()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify a password against a stored PBKDF2 hash in constant time."""
    try:
        scheme, iter_s, salt_b64, dk_b64 = stored_hash.split("$")
        if scheme != "pbkdf2_sha256":
            return False
        salt = base64.b64decode(salt_b64)
        expected = base64.b64decode(dk_b64)
        actual = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, int(iter_s))
        return hmac.compare_digest(actual, expected)
    except Exception:
        return False


def create_access_token(payload: Dict[str, Any], ttl: int = TOKEN_TTL_SECONDS) -> str:
    """Create a signed HMAC-SHA256 bearer token."""
    now = int(time.time())
    body = {**payload, "iat": now, "exp": now + ttl}
    header_b64 = base64.urlsafe_b64encode(b'{"alg":"HS256","typ":"BIOSTREAM"}').rstrip(b"=").decode()
    body_b64 = base64.urlsafe_b64encode(json.dumps(body, separators=(",", ":")).encode()).rstrip(b"=").decode()
    signing_input = f"{header_b64}.{body_b64}".encode("utf-8")
    sig = hmac.new(SECRET_KEY.encode("utf-8"), signing_input, hashlib.sha256).digest()
    sig_b64 = base64.urlsafe_b64encode(sig).rstrip(b"=").decode()
    return f"{header_b64}.{body_b64}.{sig_b64}"


def decode_access_token(token: str) -> Dict[str, Any]:
    """Validate signature and expiry of a bearer token."""
    try:
        parts = token.split(".")
        if len(parts) != 3:
            raise ValueError("Malformed token")
        header_b64, body_b64, sig_b64 = parts
        signing_input = f"{header_b64}.{body_b64}".encode("utf-8")
        expected_sig = hmac.new(SECRET_KEY.encode("utf-8"), signing_input, hashlib.sha256).digest()
        padded_sig = sig_b64 + "=" * (-len(sig_b64) % 4)
        actual_sig = base64.urlsafe_b64decode(padded_sig)
        if not hmac.compare_digest(actual_sig, expected_sig):
            raise ValueError("Invalid signature")
        padded_body = body_b64 + "=" * (-len(body_b64) % 4)
        payload = json.loads(base64.urlsafe_b64decode(padded_body).decode("utf-8"))
        if payload.get("exp", 0) < int(time.time()):
            raise ValueError("Token expired")
        return payload
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid or expired credentials: {exc}",
        ) from exc


def log_audit_event(
    user_id: Optional[int],
    action: str,
    resource_type: str,
    resource_id: Optional[str] = None,
    details: Optional[Dict[str, Any]] = None,
    ip_address: str = "127.0.0.1",
) -> None:
    """Append an immutable audit log record."""
    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO audit_logs (user_id, action, resource_type, resource_id, details_json, ip_address)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (user_id, action, resource_type, resource_id, json.dumps(details or {}), ip_address),
        )


def get_current_user(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> Dict[str, Any]:
    """FastAPI dependency returning authenticated user + role permissions."""
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
        )
    payload = decode_access_token(credentials.credentials)
    user_id = payload.get("sub")
    with get_db() as conn:
        row = conn.execute(
            """
            SELECT u.id, u.username, u.email, u.full_name, u.is_active, r.name AS role_name, r.permissions_json
            FROM users u
            JOIN roles r ON r.id = u.role_id
            WHERE u.id = ?
            """,
            (user_id,),
        ).fetchone()
    if not row or not row["is_active"]:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User inactive or not found")
    return {
        "id": row["id"],
        "username": row["username"],
        "email": row["email"],
        "full_name": row["full_name"],
        "role": row["role_name"],
        "permissions": json.loads(row["permissions_json"]),
        "ip_address": request.client.host if request.client else "127.0.0.1",
    }


def require_permission(permission: str):
    """Dependency factory enforcing RBAC permission."""
    def _checker(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
        if permission not in user.get("permissions", []):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Permission '{permission}' required for role '{user.get('role')}'",
            )
        return user
    return _checker
