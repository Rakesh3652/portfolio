"""Database connection helper shared by the API and scripts."""

import os
from pathlib import Path

import psycopg
from dotenv import load_dotenv
from psycopg.rows import dict_row

BACKEND_DIR = Path(__file__).resolve().parent.parent

# No-op in production, where Vercel provides environment variables directly.
load_dotenv(BACKEND_DIR / ".env")


def get_conn() -> psycopg.Connection:
    """Open a new connection to Neon. Use as a context manager: `with get_conn() as conn:`."""
    url = os.environ.get("DATABASE_URL")
    if not url:
        raise RuntimeError("DATABASE_URL is not set")

    # prepare_threshold=None: pooled connections are shared, so avoid server-side prepared statements.
    return psycopg.connect(
        url,
        row_factory=dict_row,
        prepare_threshold=None,
        connect_timeout=15,
    )