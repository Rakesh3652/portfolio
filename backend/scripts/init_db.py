"""Create or update the database schema from db/schema.sql.

Usage (from the backend folder):  python -m scripts.init_db
"""

from pathlib import Path

from app.db import get_conn

SCHEMA_FILE = Path(__file__).resolve().parent.parent / "db" / "schema.sql"


def main() -> None:
    sql = SCHEMA_FILE.read_text(encoding="utf-8")

    with get_conn() as conn:
        conn.execute(sql)  # multi-statement execution is allowed without parameters
        tables = conn.execute(
            "SELECT table_name FROM information_schema.tables "
            "WHERE table_schema = 'public' ORDER BY table_name"
        ).fetchall()

    print("Schema applied. Tables:", ", ".join(row["table_name"] for row in tables))


if __name__ == "__main__":
    main()