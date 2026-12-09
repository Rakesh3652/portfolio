"""Show every retrieval stage for one question.

Usage (from the backend folder):  python -m scripts.search "What tech did SecureDocs AI use?"
"""

import logging
import sys

from app.db import get_conn
from app.rag.retrieval import retrieve

logging.basicConfig(level=logging.WARNING)


def show(label: str, rows: list[dict], score_key: str) -> None:
    print(f"\n=== {label} ({len(rows)}) ===")
    for row in rows[:8]:
        first_line = row["content"].splitlines()[0][:70]
        print(f"  {row[score_key]:>8.4f}  #{row['id']:<5} {first_line}")


def main() -> None:
    if len(sys.argv) < 2:
        sys.exit('Usage: python -m scripts.search "your question"')
    question = " ".join(sys.argv[1:])

    with get_conn() as conn:
        stages = retrieve(conn, question, debug=True)

    print(f"Question: {question}")
    show("Vector search", stages["vector"], "score")
    show("Keyword search", stages["keyword"], "score")
    show("RRF fused", stages["fused"], "rrf")
    show("Re-ranked (final)", stages["final"], "rerank" if stages["final"] and "rerank" in stages["final"][0] else "rrf")


if __name__ == "__main__":
    main()