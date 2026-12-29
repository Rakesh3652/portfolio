"""Verified facts read live from the database and given to the model with every question.

Search only finds text that was embedded. Live numbers, the full project list and the resume are not in that text,
so without this the chatbot said "I don't know" or guessed.
"""

import re
from datetime import date

from psycopg import Connection

RESUME_URL = "https://rakesh-prajapati.vercel.app/Rakesh_Prajapati_Resume.pdf"


# GitHub only reports languages, so frameworks of auto-imported projects are read from their README.
FRAMEWORKS = [
    "Spring Boot", "React", "Angular", "Next.js", "FastAPI", "Express", "PostgreSQL", "pgvector", "MongoDB", "MySQL",
    "Tailwind", "Docker",
]


def _describe(project: dict) -> str:
    """One line for a project: technologies, demo and an honest status taken from its README."""
    readme = project["readme"] or ""
    tech = list(project["tech"][:5])
    if project["slug"].startswith("gh-"):
        text = f"{project['summary']}\n{readme}"
        tech += [
            name for name in FRAMEWORKS
            if name not in tech and re.search(rf"(?<!\w){re.escape(name).replace(chr(92) + ' ', ' ?')}(?!\w)", text, re.IGNORECASE)
        ]
    listed = ", ".join(tech) or "not listed"

    if "- [ ]" in readme and not re.search(r"- \[x\]", readme, re.IGNORECASE):
        return f"{project['name']}: ONLY A PLAN, nothing built or deployed yet (planned: {listed})"
    status = "; IN PROGRESS, not finished" if re.search(r"work in progress", readme, re.IGNORECASE) else ""
    return f"{project['name']}: {listed}{'; live' if project['live_url'] else ''}{status}"


def _span(start: date | None, end: date | None) -> str:
    if not start:
        return "dates not listed"
    if not end:
        return f"{start:%b %Y} to present"
    months = (end.year - start.year) * 12 + end.month - start.month + 1
    return f"{start:%b %Y} to {end:%b %Y}, {months} months"


def load_projects(conn: Connection) -> list[dict]:
    return conn.execute(
        """
        SELECT p.slug, p.name, p.summary, p.tech, p.repo_url, p.live_url, r.readme
        FROM projects p LEFT JOIN github_repos r ON lower(r.html_url) = lower(p.repo_url)
        ORDER BY p.sort_order, p.id LIMIT 40
        """
    ).fetchall()


def build_facts(conn: Connection, projects: list[dict]) -> str:
    lines = [f"- Today's date: {date.today():%d %b %Y}"]

    profile = conn.execute("SELECT headline, location, education FROM profile WHERE id = 1").fetchone()
    if profile:
        lines += [
            f"- Rakesh: {profile['headline']}, based in {profile['location']}",
            f"- Education: {profile['education']}",
        ]

    jobs = conn.execute(
        "SELECT role, organization, start_month, end_month FROM experience ORDER BY sort_order, id"
    ).fetchall()
    if jobs:
        roles = "; ".join(
            f"{j['role']} at {j['organization']} ({_span(j['start_month'], j['end_month'])})" for j in jobs
        )
        lines.append(f"- All roles, complete list: {roles}. Internships and committee work are not full-time jobs.")

    stats = {r["key"]: r for r in conn.execute("SELECT key, data, fetched_at FROM live_stats").fetchall()}
    if leetcode := stats.get("leetcode"):
        solved = leetcode["data"].get("solved") or {}
        lines.append(
            f"- LeetCode: {solved.get('all')} problems solved ({solved.get('easy')} easy, {solved.get('medium')} medium, "
            f"{solved.get('hard')} hard), as of {leetcode['fetched_at']:%d %b %Y}"
        )
    if github := stats.get("github"):
        data = github["data"]
        lines.append(
            f"- GitHub: {data.get('repos')} public repositories, "
            f"{(data.get('calendar') or {}).get('total')} contributions in the last year"
        )

    lines.append("- Resume: visitors can download it as a PDF with the resume button at the top of this website")

    if projects:
        lines.append("- All projects, some technologies may be missing (main technologies or languages; 'live' means a public demo exists):")
        lines += [f"  - {_describe(p)}" for p in projects]
    return "\n".join(lines)
