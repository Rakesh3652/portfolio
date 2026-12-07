"""Health check: confirms the API is running and the database is reachable."""

import logging

from fastapi import APIRouter, Response, status

from app.db import get_conn

router = APIRouter(prefix="/api", tags=["health"])
logger = logging.getLogger(__name__)


@router.get("/health")
def health(response: Response) -> dict:
    """Report API and database status. Never cached."""
    response.headers["Cache-Control"] = "no-store"
    try:
        with get_conn() as conn:
            conn.execute("SELECT 1")
        return {"status": "ok", "database": "ok"}
    except Exception:
        # Log details server-side only; never expose internals to clients.
        logger.exception("Health check: database unreachable")
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
        return {"status": "degraded", "database": "error"}