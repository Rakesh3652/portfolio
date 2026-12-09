"""Per-visitor rate limits and a global daily budget, stored in Postgres (shared by all instances)."""

import hashlib
import os
import random
from datetime import UTC, datetime

from fastapi import Request
from psycopg import Connection

PER_MINUTE = int(os.environ.get("RATE_LIMIT_PER_MINUTE", "5"))
PER_HOUR = int(os.environ.get("RATE_LIMIT_PER_HOUR", "30"))
PER_DAY = int(os.environ.get("RATE_LIMIT_PER_DAY", "60"))
DAILY_MESSAGE_LIMIT = int(os.environ.get("DAILY_MESSAGE_LIMIT", "300"))
DAILY_TOKEN_BUDGET = int(os.environ.get("DAILY_TOKEN_BUDGET", "150000"))
SALT = os.environ.get("RATE_LIMIT_SALT", "portfolio-rate-limit")


def visitor_id(request: Request) -> str:
    """Hashed client IP. On Vercel, the proxy sets these headers; raw IPs are never stored."""
    forwarded = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
    ip = forwarded or request.headers.get("x-real-ip") or (request.client.host if request.client else "unknown")
    return hashlib.sha256(f"{SALT}:{ip}".encode()).hexdigest()[:32]


def _seconds_left(unit: str) -> int:
    now = datetime.now(UTC)
    if unit == "minute":
        return 60 - now.second
    if unit == "hour":
        return 3600 - now.minute * 60 - now.second
    return 86400 - now.hour * 3600 - now.minute * 60 - now.second


def check_rate_limit(conn: Connection, visitor: str) -> tuple[bool, int, str]:
    """Count this request. Returns (allowed, retry_after_seconds, reason)."""
    if random.random() < 0.02:  # occasional cleanup of old windows
        conn.execute("DELETE FROM rate_limits WHERE window_start < now() - interval '2 days'")

    usage = conn.execute("SELECT messages, est_tokens FROM usage_daily WHERE day = current_date").fetchone()
    if usage and (usage["messages"] >= DAILY_MESSAGE_LIMIT or usage["est_tokens"] >= DAILY_TOKEN_BUDGET):
        return False, _seconds_left("day"), "daily_budget"

    for unit, limit in (("minute", PER_MINUTE), ("hour", PER_HOUR), ("day", PER_DAY)):
        count = conn.execute(
            """
            INSERT INTO rate_limits (key, window_start, count) VALUES (%s, date_trunc(%s, now()), 1)
            ON CONFLICT (key, window_start) DO UPDATE SET count = rate_limits.count + 1
            RETURNING count
            """,
            (f"{visitor}:{unit}", unit),
        ).fetchone()["count"]
        if count > limit:
            return False, _seconds_left(unit), unit

    conn.execute(
        """
        INSERT INTO usage_daily (day, messages) VALUES (current_date, 1)
        ON CONFLICT (day) DO UPDATE SET messages = usage_daily.messages + 1
        """
    )
    return True, 0, ""


def record_tokens(conn: Connection, tokens: int) -> None:
    conn.execute(
        """
        INSERT INTO usage_daily (day, est_tokens) VALUES (current_date, %s)
        ON CONFLICT (day) DO UPDATE SET est_tokens = usage_daily.est_tokens + EXCLUDED.est_tokens
        """,
        (tokens,),
    )