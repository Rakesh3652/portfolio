"""Fetch LeetCode stats with fallbacks, and cache them in live_stats.

Order: leetcode.com GraphQL -> alfa-leetcode-api -> keep last saved values.
"""

import logging

import httpx
from psycopg import Connection
from psycopg.types.json import Jsonb

logger = logging.getLogger(__name__)

LEETCODE_GRAPHQL = "https://leetcode.com/graphql"
ALFA_API = "https://alfa-leetcode-api.onrender.com"

STATS_QUERY = """
query userStats($username: String!) {
  allQuestionsCount { difficulty count }
  matchedUser(username: $username) {
    profile { ranking }
    submitStats { acSubmissionNum { difficulty count } }
  }
  userContestRanking(username: $username) { rating attendedContestsCount topPercentage }
}
"""


def _by_difficulty(items: list[dict]) -> dict[str, int]:
    """[{"difficulty": "Easy", "count": 5}, ...] -> {"easy": 5, ...}"""
    return {item["difficulty"].lower(): item["count"] for item in items}


def _from_leetcode(username: str) -> dict:
    response = httpx.post(
        LEETCODE_GRAPHQL,
        json={"query": STATS_QUERY, "variables": {"username": username}},
        headers={
            "Content-Type": "application/json",
            "Referer": f"https://leetcode.com/u/{username}/",
            "User-Agent": "Mozilla/5.0 (portfolio stats sync)",
        },
        timeout=20,
    )
    response.raise_for_status()
    payload = response.json()
    data = payload.get("data") or {}
    user = data.get("matchedUser")
    if payload.get("errors") or not user:
        raise RuntimeError(f"LeetCode returned no data for {username}")

    contest = data.get("userContestRanking")
    return {
        "source": "leetcode.com",
        "solved": _by_difficulty(user["submitStats"]["acSubmissionNum"]),
        "totals": _by_difficulty(data["allQuestionsCount"]),
        "ranking": user["profile"]["ranking"],
        "contest": (
            {
                "rating": round(contest["rating"]),
                "attended": contest["attendedContestsCount"],
                "top_percent": contest["topPercentage"],
            }
            if contest and contest.get("attendedContestsCount")
            else None
        ),
    }


def _from_alfa(username: str) -> dict:
    response = httpx.get(f"{ALFA_API}/{username}/solved", timeout=60)  # free host may need to wake up
    response.raise_for_status()
    data = response.json()
    if "solvedProblem" not in data:
        raise RuntimeError("alfa-leetcode-api returned an unexpected response")
    return {
        "source": "alfa-leetcode-api",
        "solved": {
            "all": data["solvedProblem"],
            "easy": data["easySolved"],
            "medium": data["mediumSolved"],
            "hard": data["hardSolved"],
        },
        "totals": None,
        "ranking": None,
        "contest": None,
    }


def fetch_leetcode(username: str) -> dict | None:
    """Try each source in order. Returns None if every source failed."""
    for source in (_from_leetcode, _from_alfa):
        try:
            return source(username)
        except Exception:
            logger.warning("LeetCode source %s failed", source.__name__, exc_info=True)
    return None


def save_leetcode(conn: Connection, username: str, stats: dict | None) -> dict:
    previous_row = conn.execute("SELECT data FROM live_stats WHERE key = 'leetcode'").fetchone()
    previous = previous_row["data"] if previous_row else {}

    if stats is None:
        return {"status": "all sources failed; kept cached values", "had_cache": bool(previous)}

    # A fallback source lacks some fields; keep the last known values for those.
    for field in ("totals", "ranking", "contest"):
        if stats.get(field) is None and previous.get(field) is not None:
            stats[field] = previous[field]
    stats["username"] = username

    conn.execute(
        """
        INSERT INTO live_stats (key, data, fetched_at) VALUES ('leetcode', %s, now())
        ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data, fetched_at = now()
        """,
        (Jsonb(stats),),
    )
    return {"status": "updated", "source": stats["source"], "solved": stats["solved"].get("all")}