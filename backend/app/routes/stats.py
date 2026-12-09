"""Public live stats (GitHub + LeetCode), served from the live_stats cache table."""

from fastapi import APIRouter, Response

from app.db import get_conn

router = APIRouter(prefix="/api", tags=["stats"])

CACHE_HEADER = "public, s-maxage=600, stale-while-revalidate=86400"


@router.get("/stats")
def get_stats(response: Response) -> dict:
    """Return {"github": {...}, "leetcode": {...}}, each with its fetched_at time."""
    with get_conn() as conn:
        rows = conn.execute("SELECT key, data, fetched_at FROM live_stats").fetchall()

    response.headers["Cache-Control"] = CACHE_HEADER
    return {row["key"]: {**row["data"], "fetched_at": row["fetched_at"]} for row in rows}