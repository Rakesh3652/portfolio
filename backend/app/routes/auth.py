"""GitHub OAuth sign-in for the single admin, plus session status and sign-out."""

import logging
import os
import secrets
from urllib.parse import urlencode

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.responses import JSONResponse, RedirectResponse

from app.auth import (
    COOKIE_SECURE,
    SESSION_COOKIE,
    SESSION_HOURS,
    STATE_COOKIE,
    app_url,
    create_session,
    delete_session,
    require_admin,
    require_csrf,
)
from app.db import get_conn

router = APIRouter(prefix="/api/auth", tags=["auth"])
logger = logging.getLogger(__name__)

GITHUB_AUTHORIZE_URL = "https://github.com/login/oauth/authorize"
GITHUB_TOKEN_URL = "https://github.com/login/oauth/access_token"
GITHUB_USER_URL = "https://api.github.com/user"


def _config() -> tuple[str, str, str, str]:
    client_id = os.environ.get("GITHUB_OAUTH_CLIENT_ID", "")
    client_secret = os.environ.get("GITHUB_OAUTH_CLIENT_SECRET", "")
    admin_id = os.environ.get("ADMIN_GITHUB_ID", "")
    url = app_url()
    if not (client_id and client_secret and admin_id and url):
        raise HTTPException(status_code=503, detail="Admin sign-in is not configured.")
    return client_id, client_secret, admin_id, url


def _to_admin(url: str, error: str | None = None) -> RedirectResponse:
    target = f"{url}/#/admin" + (f"?error={error}" if error else "")
    response = RedirectResponse(target, status_code=303)
    response.delete_cookie(STATE_COOKIE, path="/api/auth")  # state is single-use
    return response


@router.get("/login")
def login() -> RedirectResponse:
    client_id, _, _, url = _config()
    state = secrets.token_urlsafe(24)
    params = urlencode(
        {
            "client_id": client_id,
            "redirect_uri": f"{url}/api/auth/callback",
            "state": state,
            "allow_signup": "false",
        }
    )
    response = RedirectResponse(f"{GITHUB_AUTHORIZE_URL}?{params}", status_code=302)
    # Lax so the cookie comes back on GitHub's top-level redirect to our callback.
    response.set_cookie(
        STATE_COOKIE, state, max_age=600, httponly=True, secure=COOKIE_SECURE, samesite="lax", path="/api/auth"
    )
    return response


@router.get("/callback")
def callback(request: Request, code: str = "", state: str = "") -> RedirectResponse:
    client_id, client_secret, admin_id, url = _config()

    expected = request.cookies.get(STATE_COOKIE, "")
    if not (code and state and expected and secrets.compare_digest(state, expected)):
        return _to_admin(url, "state")

    try:
        token_response = httpx.post(
            GITHUB_TOKEN_URL,
            data={
                "client_id": client_id,
                "client_secret": client_secret,
                "code": code,
                "redirect_uri": f"{url}/api/auth/callback",
            },
            headers={"Accept": "application/json"},
            timeout=15,
        )
        token_response.raise_for_status()
        access_token = token_response.json().get("access_token")
        if not access_token:
            raise ValueError("GitHub returned no access token")

        user_response = httpx.get(
            GITHUB_USER_URL,
            headers={"Authorization": f"Bearer {access_token}", "Accept": "application/vnd.github+json"},
            timeout=15,
        )
        user_response.raise_for_status()
        user = user_response.json()
    except (httpx.HTTPError, ValueError):
        logger.exception("GitHub OAuth exchange failed")
        return _to_admin(url, "github")
    # The GitHub access token is not stored anywhere: we only needed to know who signed in.

    if str(user.get("id")) != admin_id:
        logger.warning("Admin sign-in denied for GitHub user %s", user.get("login"))
        return _to_admin(url, "denied")

    with get_conn() as conn:
        token = create_session(conn, user["login"], request.headers.get("user-agent", ""))

    response = _to_admin(url)
    response.set_cookie(
        SESSION_COOKIE,
        token,
        max_age=SESSION_HOURS * 3600,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite="lax",
        path="/api",
    )
    logger.info("Admin signed in: %s", user["login"])
    return response


@router.get("/me")
def me(response: Response, session: dict = Depends(require_admin)) -> dict:
    response.headers["Cache-Control"] = "no-store"
    return {"login": session["github_login"], "csrf_token": session["csrf_token"], "expires_at": session["expires_at"]}


@router.post("/logout")
def logout(request: Request, session: dict = Depends(require_csrf)) -> JSONResponse:
    with get_conn() as conn:
        delete_session(conn, request.cookies.get(SESSION_COOKIE, ""))
    response = JSONResponse({"ok": True}, headers={"Cache-Control": "no-store"})
    response.delete_cookie(SESSION_COOKIE, path="/api")
    return response