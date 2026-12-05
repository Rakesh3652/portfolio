"""Health check for every external service the portfolio depends on.

Usage (from the backend folder):  python scripts/check_keys.py
"""

import os
import sys
from pathlib import Path

import httpx
import psycopg
from dotenv import load_dotenv

ENV_FILE = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(ENV_FILE)

REQUIRED_VARS = ["DATABASE_URL", "GROQ_API_KEY", "GEMINI_API_KEY"]


def check_env() -> bool:
    """Ensure every required environment variable is set."""
    missing = [name for name in REQUIRED_VARS if not os.getenv(name)]
    if missing:
        print(f"[FAIL] Missing in .env: {', '.join(missing)}")
        return False
    print("[ OK ] All required variables are set")
    return True


def check_neon() -> bool:
    """Connect to Neon and confirm pgvector is available."""
    try:
        with psycopg.connect(os.environ["DATABASE_URL"], connect_timeout=15) as conn:
            version = conn.execute("SHOW server_version").fetchone()[0]
            has_vector = conn.execute(
                "SELECT 1 FROM pg_available_extensions WHERE name = 'vector'"
            ).fetchone()
        print(f"[ OK ] Neon Postgres {version}, pgvector available: {bool(has_vector)}")
        return True
    except Exception as exc:
        # Never print DATABASE_URL: it contains the password.
        print(f"[FAIL] Neon: {exc}")
        return False


def check_groq() -> bool:
    """Send a tiny chat request to Groq using the small gpt-oss-20b model."""
    try:
        response = httpx.post(
            "https://api.groq.com/openai/v1/chat/completions",
            headers={"Authorization": f"Bearer {os.environ['GROQ_API_KEY']}"},
            json={
                "model": "openai/gpt-oss-20b",
                "messages": [{"role": "user", "content": "Reply with the single word: pong"}],
                "reasoning_effort": "low",
                "max_tokens": 100,
            },
            timeout=30,
        )
        response.raise_for_status()
        reply = response.json()["choices"][0]["message"]["content"].strip()
        print(f"[ OK ] Groq replied: {reply}")
        return True
    except httpx.HTTPStatusError as exc:
        print(f"[FAIL] Groq: HTTP {exc.response.status_code} - {exc.response.text}")
        return False
    except Exception as exc:
        print(f"[FAIL] Groq: {exc}")
        return False


def check_gemini() -> bool:
    """Create one 768-dimension embedding with Gemini."""
    try:
        response = httpx.post(
            "https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent",
            headers={"x-goog-api-key": os.environ["GEMINI_API_KEY"]},
            json={
                "model": "models/gemini-embedding-001",
                "content": {"parts": [{"text": "hello portfolio"}]},
                "outputDimensionality": 768,
            },
            timeout=30,
        )
        response.raise_for_status()
        size = len(response.json()["embedding"]["values"])
        print(f"[ OK ] Gemini embedding size: {size}")
        return True
    except httpx.HTTPStatusError as exc:
        print(f"[FAIL] Gemini: HTTP {exc.response.status_code} - {exc.response.text}")
        return False
    except Exception as exc:
        print(f"[FAIL] Gemini: {exc}")
        return False


def main() -> None:
    if not check_env():
        sys.exit(1)

    results = [check_neon(), check_groq(), check_gemini()]
    if all(results):
        print("\nAll services are ready.")
    else:
        print("\nSome checks failed. Fix the [FAIL] lines above and run again.")
        sys.exit(1)


if __name__ == "__main__":
    main()