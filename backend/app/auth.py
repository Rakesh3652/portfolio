"""Admin sessions and CSRF protection.

The browser holds a random session token in an httpOnly cookie; the database stores only its
SHA-256 hash. State-changing requests must also send the session's CSRF token and a matching Origin.
"""

import hashlib
import hmac
import os
import secrets

from fastapi import Depends, HTTPException, Request
from psycopg import Connection

from app.db import get_conn

SESSION_COOKIE = "admin_session"
STATE_COOKIE = "oauth_state"
SESSION_HOURS = 8
COOKIE_SECURE = bool(os.environ.get("VERCEL_ENV"))  # HTTPS-only cookies on Vercel; plain http on localhost


def app_url() -> str:
    return os.environ.get("APP_URL", "").rstrip("/")


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def create_session(conn: Connection, github_login: str, user_agent: str) -> str:
    """Create a session and return the raw token (only the browser ever holds it)."""
    conn.execute("DELETE FROM admin_sessions WHERE expires_at < now()")
    token = secrets.token_urlsafe(32)
    conn.execute(
        """
        INSERT INTO admin_sessions (token_hash, github_login, csrf_token, user_agent, expires_at)
        VALUES (%s, %s, %s, %s, now() + make_interval(hours => %s))
        """,
        (hash_token(token), github_login, secrets.token_urlsafe(32), user_agent[:200], SESSION_HOURS),
    )
    return token


def delete_session(conn: Connection, token: str) -> None:
    conn.execute("DELETE FROM admin_sessions WHERE token_hash = %s", (hash_token(token),))


def require_admin(request: Request) -> dict:
    """FastAPI dependency: the request must carry a valid, unexpired session cookie."""
    token = request.cookies.get(SESSION_COOKIE)
    if not token:
        raise HTTPException(status_code=401, detail="Not signed in.")
    with get_conn() as conn:
        session = conn.execute(
            """
            SELECT github_login, csrf_token, expires_at FROM admin_sessions
            WHERE token_hash = %s AND expires_at > now()
            """,
            (hash_token(token),),
        ).fetchone()
    if not session:
        raise HTTPException(status_code=401, detail="Session expired. Please sign in again.")
    return session


def require_csrf(request: Request, session: dict = Depends(require_admin)) -> dict:
    """FastAPI dependency for changes: valid session + matching CSRF header + same-site Origin."""
    origin = request.headers.get("origin")
    if origin and origin.rstrip("/") != app_url():
        raise HTTPException(status_code=403, detail="Request origin not allowed.")
    sent = request.headers.get("x-csrf-token", "")
    if not sent or not hmac.compare_digest(sent, session["csrf_token"]):
        raise HTTPException(status_code=403, detail="Invalid CSRF token.")
    return session