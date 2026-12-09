"""Sync public GitHub repositories, READMEs, languages and activity into Postgres.

Network calls happen first (fetch_github); database writes happen afterwards in a
single transaction (save_github), so a slow API never holds a transaction open.
"""

import hashlib
import logging
import os
import re

import httpx
from psycopg import Connection
from psycopg.types.json import Jsonb

from app.privacy import redact_phone

logger = logging.getLogger(__name__)

API_URL = "https://api.github.com"
API_VERSION = "2022-11-28"
MAX_README_CHARS = 200_000
MAX_TECH_LANGUAGES = 6

CALENDAR_QUERY = """
query ($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
    }
  }
}
"""


def _client() -> httpx.Client:
    token = os.environ.get("GITHUB_TOKEN")
    if not token:
        raise RuntimeError("GITHUB_TOKEN is not set")
    return httpx.Client(
        base_url=API_URL,
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": API_VERSION,
            "User-Agent": "rakesh-portfolio-sync",
        },
        timeout=30,
    )


def _normalize(text: str) -> str:
    """'SecureDocs-AI' and 'securedocs_ai' both become 'securedocsai'."""
    return re.sub(r"[^a-z0-9]", "", text.lower())


def _safe_url(url: str | None) -> str | None:
    """Only keep http(s) links; drops empty strings and javascript: style URLs."""
    if url and url.startswith(("https://", "http://")):
        return url
    return None


def _sha256(text: str | None) -> str | None:
    return hashlib.sha256(text.encode("utf-8")).hexdigest() if text else None


def _fetch_repos(client: httpx.Client, username: str) -> list[dict]:
    repos: list[dict] = []
    page = 1
    while True:
        response = client.get(
            f"/users/{username}/repos",
            params={"type": "owner", "sort": "pushed", "per_page": 100, "page": page},
        )
        response.raise_for_status()
        batch = response.json()
        repos.extend(batch)
        if len(batch) < 100:
            break
        page += 1
    return [repo for repo in repos if not repo["fork"] and not repo["private"]]


def _fetch_readme(client: httpx.Client, full_name: str) -> str | None:
    response = client.get(
        f"/repos/{full_name}/readme",
        headers={"Accept": "application/vnd.github.raw+json"},
    )
    if response.status_code == 404:
        return None
    response.raise_for_status()
    return redact_phone(response.text[:MAX_README_CHARS])


def _fetch_languages(client: httpx.Client, full_name: str) -> dict[str, int]:
    response = client.get(f"/repos/{full_name}/languages")
    response.raise_for_status()
    return response.json()


def _fetch_calendar(client: httpx.Client, username: str) -> dict:
    response = client.post("/graphql", json={"query": CALENDAR_QUERY, "variables": {"login": username}})
    response.raise_for_status()
    payload = response.json()
    if "errors" in payload:
        raise RuntimeError(f"GitHub GraphQL error: {payload['errors']}")
    calendar = payload["data"]["user"]["contributionsCollection"]["contributionCalendar"]
    days = [
        {"date": day["date"], "count": day["contributionCount"]}
        for week in calendar["weeks"]
        for day in week["contributionDays"]
    ]
    return {"total": calendar["totalContributions"], "days": days}


def fetch_github(username: str) -> dict:
    """Download everything we need from GitHub. No database access here."""
    with _client() as client:
        raw_repos = _fetch_repos(client, username)
        repos = []
        for repo in raw_repos:
            full_name = repo["full_name"]
            readme = _fetch_readme(client, full_name)
            repos.append(
                {
                    "id": repo["id"],
                    "full_name": full_name,
                    "name": repo["name"],
                    "description": redact_phone(repo["description"]) if repo["description"] else None,
                    "html_url": repo["html_url"],
                    "homepage": _safe_url(repo.get("homepage")),
                    "topics": repo.get("topics", []),
                    "languages": _fetch_languages(client, full_name),
                    "stars": repo["stargazers_count"],
                    "is_archived": repo["archived"],
                    "pushed_at": repo["pushed_at"],
                    "readme": readme,
                    "readme_hash": _sha256(readme),
                    "is_profile_repo": repo["name"].lower() == username.lower(),
                }
            )
        calendar = _fetch_calendar(client, username)
    return {"repos": repos, "calendar": calendar}


def _top_languages(languages: dict[str, int]) -> list[str]:
    return [name for name, _ in sorted(languages.items(), key=lambda item: item[1], reverse=True)][
        :MAX_TECH_LANGUAGES
    ]


def save_github(conn: Connection, data: dict) -> dict:
    """Write fetched data in one transaction and link repos to project cards."""
    repos = data["repos"]
    if not repos:
        # Protects against wiping every project card if GitHub returns an empty list by mistake.
        raise RuntimeError("GitHub returned no repositories; refusing to sync.")

    old_hashes = {
        row["full_name"]: row["readme_hash"]
        for row in conn.execute("SELECT full_name, readme_hash FROM github_repos").fetchall()
    }

    for repo in repos:
        conn.execute(
            """
            INSERT INTO github_repos (id, full_name, name, description, html_url, homepage, topics,
                                      languages, stars, is_archived, pushed_at, readme, readme_hash, synced_at)
            VALUES (%(id)s, %(full_name)s, %(name)s, %(description)s, %(html_url)s, %(homepage)s, %(topics)s,
                    %(languages)s, %(stars)s, %(is_archived)s, %(pushed_at)s, %(readme)s, %(readme_hash)s, now())
            ON CONFLICT (id) DO UPDATE SET
                full_name = EXCLUDED.full_name, name = EXCLUDED.name, description = EXCLUDED.description,
                html_url = EXCLUDED.html_url, homepage = EXCLUDED.homepage, topics = EXCLUDED.topics,
                languages = EXCLUDED.languages, stars = EXCLUDED.stars, is_archived = EXCLUDED.is_archived,
                pushed_at = EXCLUDED.pushed_at, readme = EXCLUDED.readme, readme_hash = EXCLUDED.readme_hash,
                synced_at = now()
            """,
            {**repo, "languages": Jsonb(repo["languages"])},
        )

    # Link repos to existing project cards (explicit github_repo first, then by matching name).
    projects = conn.execute("SELECT id, slug, name, github_repo, source FROM projects").fetchall()
    linked, created = 0, 0
    current_names = [repo["full_name"] for repo in repos]

    for rank, repo in enumerate(repos):
        if repo["is_profile_repo"]:
            continue  # the username/username profile README is chatbot knowledge, not a project card

        key = _normalize(repo["name"])
        match = next(
            (
                p for p in projects
                if p["source"] != "github"
                and (p["github_repo"] == repo["full_name"] or key in (_normalize(p["slug"]), _normalize(p["name"])))
            ),
            None,
        )

        if match:
            conn.execute(
                """
                UPDATE projects
                SET github_repo = %s, repo_url = %s, live_url = COALESCE(live_url, %s), updated_at = now()
                WHERE id = %s
                """,
                (repo["full_name"], repo["html_url"], repo["homepage"], match["id"]),
            )
            linked += 1
            continue

        slug = re.sub(r"[^a-z0-9]+", "-", repo["name"].lower()).strip("-")
        conn.execute(
            """
            INSERT INTO projects (slug, name, summary, tech, github_repo, repo_url, live_url, sort_order, source)
            VALUES (%(slug)s, %(name)s, %(summary)s, %(tech)s, %(github_repo)s, %(repo_url)s, %(live_url)s,
                    %(sort_order)s, 'github')
            ON CONFLICT (github_repo) DO UPDATE SET
                name = EXCLUDED.name, summary = EXCLUDED.summary, tech = EXCLUDED.tech,
                repo_url = EXCLUDED.repo_url, live_url = EXCLUDED.live_url,
                sort_order = EXCLUDED.sort_order, updated_at = now()
            """,
            {
                "slug": f"gh-{slug}",
                "name": repo["name"],
                "summary": repo["description"] or "Public GitHub repository.",
                "tech": _top_languages(repo["languages"]),
                "github_repo": repo["full_name"],
                "repo_url": repo["html_url"],
                "live_url": repo["homepage"],
                "sort_order": 100 + rank,  # after seeded projects, most recently pushed first
            },
        )
        created += 1

    # Remove cards and rows for repos that no longer exist (or became forks/private).
    removed = conn.execute(
        "DELETE FROM projects WHERE source = 'github' AND NOT (github_repo = ANY(%s))", (current_names,)
    ).rowcount
    conn.execute("DELETE FROM github_repos WHERE NOT (full_name = ANY(%s))", (current_names,))

    # Summary widget data for Lesson 10.
    language_totals: dict[str, int] = {}
    for repo in repos:
        for language, size in repo["languages"].items():
            language_totals[language] = language_totals.get(language, 0) + size
    github_stats = {
        "repos": len([r for r in repos if not r["is_profile_repo"]]),
        "stars": sum(r["stars"] for r in repos),
        "top_languages": _top_languages(language_totals),
        "calendar": data["calendar"],
    }
    conn.execute(
        """
        INSERT INTO live_stats (key, data, fetched_at) VALUES ('github', %s, now())
        ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data, fetched_at = now()
        """,
        (Jsonb(github_stats),),
    )

    changed = sum(1 for r in repos if old_hashes.get(r["full_name"]) != r["readme_hash"])
    return {
        "repos_synced": len(repos),
        "readmes_changed": changed,
        "projects_linked": linked,
        "projects_created_or_updated": created,
        "projects_removed": removed,
        "contributions_last_year": data["calendar"]["total"],
    }


def sync_github(conn: Connection, username: str) -> dict:
    data = fetch_github(username)
    return save_github(conn, data)