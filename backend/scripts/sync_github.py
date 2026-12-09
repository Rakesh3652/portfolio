"""Sync GitHub data into the database.

Usage (from the backend folder):  python -m scripts.sync_github
"""

import logging
import os
import sys

from app.db import get_conn
from app.sync.github import fetch_github, save_github

logging.basicConfig(level=logging.INFO)


def main() -> None:
    username = os.environ.get("GITHUB_USERNAME")
    if not username:
        sys.exit("GITHUB_USERNAME is not set")

    data = fetch_github(username)  # network first, outside the transaction
    with get_conn() as conn:
        summary = save_github(conn, data)

    for key, value in summary.items():
        print(f"{key:<30} {value}")
    print("\nGitHub sync complete.")


if __name__ == "__main__":
    main()