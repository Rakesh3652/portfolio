"""Public website data: everything the portfolio page needs in one request."""

from fastapi import APIRouter, Response

from app.db import get_conn

router = APIRouter(prefix="/api", tags=["site"])

# CDN may reuse for 5 minutes and serve stale for a day while revalidating.
CACHE_HEADER = "public, s-maxage=300, stale-while-revalidate=86400"


@router.get("/site")
def get_site(response: Response) -> dict:
    """Return profile, projects, skills, experience and certifications."""
    # Explicit column lists ensure future private columns are never exposed.
    with get_conn() as conn:
        profile = conn.execute(
            "SELECT full_name, headline, location, email, linkedin_url, github_url, "
            "leetcode_url, education FROM profile WHERE id = 1"
        ).fetchone()
        projects = conn.execute(
            "SELECT slug, name, summary, highlights, tech, repo_url, live_url, is_featured "
            "FROM projects ORDER BY sort_order, id"
        ).fetchall()
        skill_rows = conn.execute(
            "SELECT category, name FROM skills ORDER BY sort_order, id"
        ).fetchall()
        experience = conn.execute(
            "SELECT role, organization, location, start_month, end_month, bullets "
            "FROM experience ORDER BY sort_order, id"
        ).fetchall()
        certifications = conn.execute(
            "SELECT name, issuer, kind FROM certifications ORDER BY sort_order, id"
        ).fetchall()

    skills: dict[str, list[str]] = {}
    for row in skill_rows:
        skills.setdefault(row["category"], []).append(row["name"])

    response.headers["Cache-Control"] = CACHE_HEADER
    return {
        "profile": profile,
        "projects": projects,
        "skills": skills,
        "experience": experience,
        "certifications": certifications,
    }