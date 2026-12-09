"""Sync LeetCode stats into the database.

Usage (from the backend folder):  python -m scripts.sync_leetcode
"""

import logging
import os
import sys

from app.db import get_conn
from app.sync.leetcode import fetch_leetcode, save_leetcode

logging.basicConfig(level=logging.INFO)


def main() -> None:
    username = os.environ.get("LEETCODE_USERNAME")
    if not username:
        sys.exit("LEETCODE_USERNAME is not set")

    stats = fetch_leetcode(username)  # network first, outside the transaction
    with get_conn() as conn:
        summary = save_leetcode(conn, username, stats)

    for key, value in summary.items():
        print(f"{key:<12} {value}")


if __name__ == "__main__":
    main()