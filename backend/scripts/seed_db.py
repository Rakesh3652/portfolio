"""Load data/seed.json into the database.

Only rows with source = 'seed' are replaced, so data added later from the
admin area or by the GitHub sync is never touched.

Usage (from the backend folder):  python -m scripts.seed_db
"""

import json
from datetime import date
from pathlib import Path

from psycopg import Connection, sql

from app.db import get_conn
from app.privacy import contains_phone

SEED_FILE = Path(__file__).resolve().parent.parent / "data" / "seed.json"
TABLES = ["profile", "projects", "skills", "experience", "certifications"]


def load_seed() -> dict:
    """Read seed.json, refusing to continue if it contains a phone number."""
    raw = SEED_FILE.read_text(encoding="utf-8")
    if contains_phone(raw):
        raise SystemExit("Refusing to seed: data/seed.json contains a phone number.")
    return json.loads(raw)


def numbered(rows: list[dict]) -> list[dict]:
    """Attach sort_order values that preserve the file's order."""
    return [{**row, "sort_order": i} for i, row in enumerate(rows, start=1)]


def seed_profile(conn: Connection, profile: dict) -> None:
    """Upsert the single profile row."""
    conn.execute(
        """
        INSERT INTO profile (id, full_name, headline, location, email,
                             linkedin_url, github_url, leetcode_url, education)
        VALUES (1, %(full_name)s, %(headline)s, %(location)s, %(email)s,
                %(linkedin_url)s, %(github_url)s, %(leetcode_url)s, %(education)s)
        ON CONFLICT (id) DO UPDATE SET
            full_name    = EXCLUDED.full_name,
            headline     = EXCLUDED.headline,
            location     = EXCLUDED.location,
            email        = EXCLUDED.email,
            linkedin_url = EXCLUDED.linkedin_url,
            github_url   = EXCLUDED.github_url,
            leetcode_url = EXCLUDED.leetcode_url,
            education    = EXCLUDED.education,
            updated_at   = now()
        """,
        profile,
    )


def replace_seed_rows(conn: Connection, table: str, columns: list[str], rows: list[dict]) -> None:
    """Replace a table's seed rows. Identifiers are composed safely with psycopg.sql."""
    conn.execute(sql.SQL("DELETE FROM {} WHERE source = 'seed'").format(sql.Identifier(table)))
    query = sql.SQL("INSERT INTO {} ({}) VALUES ({})").format(
        sql.Identifier(table),
        sql.SQL(", ").join(map(sql.Identifier, columns)),
        sql.SQL(", ").join(map(sql.Placeholder, columns)),
    )
    with conn.cursor() as cur:
        cur.executemany(query, rows)


def main() -> None:
    data = load_seed()

    skill_rows = []
    for category, names in data["skills"].items():
        for name in names:
            skill_rows.append({"category": category, "name": name})

    for item in data["experience"]:
        item["start_month"] = date.fromisoformat(item["start_month"])
        item["end_month"] = date.fromisoformat(item["end_month"]) if item["end_month"] else None

    # Single transaction: either everything is seeded or nothing is.
    with get_conn() as conn:
        seed_profile(conn, data["profile"])
        replace_seed_rows(
            conn, "projects",
            ["slug", "name", "summary", "highlights", "tech", "github_repo", "is_featured", "sort_order"],
            [{"github_repo": None, **row} for row in numbered(data["projects"])],
        )
        replace_seed_rows(conn, "skills", ["category", "name", "sort_order"], numbered(skill_rows))
        replace_seed_rows(
            conn, "experience",
            ["role", "organization", "location", "start_month", "end_month", "bullets", "sort_order"],
            numbered(data["experience"]),
        )
        replace_seed_rows(
            conn, "certifications",
            ["name", "issuer", "kind", "sort_order"],
            numbered(data["certifications"]),
        )

        for table in TABLES:
            count = conn.execute(
                sql.SQL("SELECT count(*) AS n FROM {}").format(sql.Identifier(table))
            ).fetchone()["n"]
            print(f"{table:<15} {count} rows")

    print("\nSeed complete.")


if __name__ == "__main__":
    main()