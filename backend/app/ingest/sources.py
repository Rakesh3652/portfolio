"""Turn database rows into Markdown documents for the knowledge base."""

from datetime import date

from psycopg import Connection

MAX_README_CHARS = 15_000  # keeps one huge README from using the whole embedding quota


def _month(value: date | None) -> str:
    return value.strftime("%b %Y") if value else "Present"


def _profile_doc(conn: Connection) -> list[dict]:
    p = conn.execute(
        "SELECT full_name, headline, location, email, linkedin_url, github_url, leetcode_url, education "
        "FROM profile WHERE id = 1"
    ).fetchone()
    if not p:
        return []
    content = (
        f"# {p['full_name']}\n\n{p['full_name']} is an {p['headline']}, based in {p['location']}.\n\n"
        f"## Contact and links\n\n- Email: {p['email']}\n- LinkedIn: {p['linkedin_url']}\n"
        f"- GitHub: {p['github_url']}\n- LeetCode: {p['leetcode_url']}\n\n"
        f"## Education\n\n{p['education']}\n"
    )
    return [{"source_type": "profile", "source_key": "profile", "title": "Profile", "content": content}]


def _project_docs(conn: Connection) -> list[dict]:
    rows = conn.execute(
        "SELECT slug, name, summary, highlights, tech, repo_url, live_url, is_featured "
        "FROM projects ORDER BY sort_order, id"
    ).fetchall()
    docs = []
    for p in rows:
        parts = [f"# {p['name']}", "", p["summary"]]
        if p["is_featured"]:
            parts += ["", "This is the flagship (featured) project of the portfolio."]
        if p["tech"]:
            parts += ["", "## Tech stack", "", ", ".join(p["tech"])]
        if p["highlights"]:
            parts += ["", "## Highlights", ""] + [f"- {item}" for item in p["highlights"]]
        links = []
        if p["repo_url"]:
            links.append(f"- Source code: {p['repo_url']}")
        if p["live_url"]:
            links.append(f"- Live demo: {p['live_url']}")
        if links:
            parts += ["", "## Links", ""] + links
        docs.append(
            {
                "source_type": "project",
                "source_key": f"project:{p['slug']}",
                "title": p["name"],
                "content": "\n".join(parts),
            }
        )
    return docs


def _experience_doc(conn: Connection) -> list[dict]:
    rows = conn.execute(
        "SELECT role, organization, location, start_month, end_month, bullets FROM experience ORDER BY sort_order, id"
    ).fetchall()
    if not rows:
        return []
    parts = ["# Work experience"]
    for job in rows:
        where = f", {job['location']}" if job["location"] else ""
        parts += [
            "",
            f"## {job['role']} at {job['organization']}",
            "",
            f"{_month(job['start_month'])} to {_month(job['end_month'])}{where}",
            "",
        ] + [f"- {bullet}" for bullet in job["bullets"]]
    return [{"source_type": "experience", "source_key": "experience", "title": "Experience", "content": "\n".join(parts)}]


def _skills_doc(conn: Connection) -> list[dict]:
    rows = conn.execute("SELECT category, name FROM skills ORDER BY sort_order, id").fetchall()
    if not rows:
        return []
    grouped: dict[str, list[str]] = {}
    for row in rows:
        grouped.setdefault(row["category"], []).append(row["name"])
    parts = ["# Technical skills"]
    for category, names in grouped.items():
        parts += ["", f"## {category}", "", ", ".join(names)]
    return [{"source_type": "skills", "source_key": "skills", "title": "Skills", "content": "\n".join(parts)}]


def _certifications_doc(conn: Connection) -> list[dict]:
    rows = conn.execute("SELECT name, issuer, kind FROM certifications ORDER BY sort_order, id").fetchall()
    if not rows:
        return []
    certs = [f"- {r['name']} ({r['issuer']})" for r in rows if r["kind"] == "certification"]
    wins = [f"- {r['name']}" for r in rows if r["kind"] == "achievement"]
    parts = ["# Certifications and achievements"]
    if certs:
        parts += ["", "## Certifications", ""] + certs
    if wins:
        parts += ["", "## Achievements", ""] + wins
    return [
        {
            "source_type": "certifications",
            "source_key": "certifications",
            "title": "Certifications",
            "content": "\n".join(parts),
        }
    ]


def _readme_docs(conn: Connection) -> list[dict]:
    rows = conn.execute(
        "SELECT full_name, name, html_url, readme FROM github_repos WHERE readme IS NOT NULL ORDER BY pushed_at DESC"
    ).fetchall()
    return [
        {
            "source_type": "github_readme",
            "source_key": f"github:{r['full_name']}",
            "title": f"{r['name']} README",
            "content": f"Repository: {r['html_url']}\n\n{r['readme'][:MAX_README_CHARS]}",
        }
        for r in rows
    ]


def build_documents(conn: Connection) -> list[dict]:
    return (
        _profile_doc(conn)
        + _project_docs(conn)
        + _experience_doc(conn)
        + _skills_doc(conn)
        + _certifications_doc(conn)
        + _readme_docs(conn)
        + _note_docs(conn)
    )

def _note_docs(conn: Connection) -> list[dict]:
    rows = conn.execute("SELECT id, title, content FROM knowledge_notes ORDER BY id").fetchall()
    return [
        {
            "source_type": "admin_note",
            "source_key": f"note:{r['id']}",
            "title": r["title"],
            "content": f"# {r['title']}\n\n{r['content']}",
        }
        for r in rows
    ]