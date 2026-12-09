"""Build or refresh the chatbot knowledge base.

Usage (from the backend folder):
    python -m scripts.ingest           # only changed documents
    python -m scripts.ingest --force   # re-embed everything
"""

import argparse
import logging

from app.db import get_conn
from app.ingest.pipeline import ingest

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")


def main() -> None:
    parser = argparse.ArgumentParser(description="Ingest portfolio knowledge into pgvector.")
    parser.add_argument("--force", action="store_true", help="re-embed every document")
    args = parser.parse_args()

    with get_conn() as conn:
        summary = ingest(conn, force=args.force)

    for key, value in summary.items():
        print(f"{key:<16} {value}")
    print("\nIngestion complete.")


if __name__ == "__main__":
    main()