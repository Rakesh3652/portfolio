<p align="center">
  <img src="frontend/public/og-image.png" alt="Rakesh Prajapati — AI Engineer and Full-Stack Developer" width="720" />
</p>

<h1 align="center">AI Portfolio with a RAG Chatbot</h1>

<p align="center">
  <a href="https://rakesh-prajapati.vercel.app"><b>Live site</b></a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#evaluation">Evaluation</a> ·
  <a href="#run-locally">Run locally</a>
</p>

A personal portfolio that **keeps itself up to date** and **answers questions about my work**.
It syncs my public GitHub repositories and LeetCode stats every day, turns them into a searchable
knowledge base, and serves a grounded AI chatbot that cites its sources. Everything runs on free tiers.

## Features

- **Walkable 3D room** — a Three.js room with a character: keyboard and mouse on desktop, joystick and swipe on phones.
  A main menu opens any section in one click, and devices without WebGL get a regular page.
- **RAG chatbot** — hybrid search (pgvector + Postgres full-text), Reciprocal Rank Fusion, LLM re-ranking,
  grounded answers with sources, conversation memory and streaming (Server-Sent Events).
- **Tool calling** — the assistant can show project cards and contact options, with all data validated against the database.
- **Self-updating** — a daily GitHub Actions job syncs every public repo (forks skipped), READMEs, the contribution
  calendar and LeetCode stats, then re-embeds only what changed (SHA-256 hashes).
- **Admin knowledge manager** — GitHub OAuth sign-in for the owner only. Type text or upload a PDF/Markdown file;
  the AI proposes structured updates, which go live only after manual approval.
- **Defence in depth** — prompt-injection detection (patterns + Llama Prompt Guard 2), a hardened system prompt with a canary,
  a streaming output guard (link allowlist, PII redaction), per-visitor rate limits and a global daily budget.
- **Privacy by design** — personal phone numbers are blocked at four layers, including database `CHECK` constraints.
- **Resilient** — automatic fallback from Groq to Gemini if the primary model fails before streaming starts.
- **Polished frontend** — React + Tailwind v4 + GSAP animations, live LeetCode and GitHub widgets,
  resume download, respects `prefers-reduced-motion`, keyboard accessible, SEO and social previews.

## Architecture

```mermaid
flowchart LR
    V[Visitor] -->|HTTPS| FE[React + Vite<br/>Vercel CDN]
    FE -->|/api/*| BE[FastAPI<br/>Vercel Functions]
    BE --> DB[(Neon Postgres<br/>pgvector + full-text)]
    BE -->|chat, re-rank, tools| GROQ[Groq<br/>gpt-oss-120b / 20b]
    BE -.->|fallback| GEM[Gemini]
    BE -->|query embeddings| EMB[Gemini embeddings<br/>768 dims]
    GA[GitHub Actions<br/>daily cron] -->|sync + ingest| DB
    GA --> GH[GitHub API]
    GA --> LC[LeetCode]
    A[Admin] -->|GitHub OAuth| BE
```

### How a chat message is answered

1. **Guard** – rate limit (5/min, 30/h, 60/day per hashed IP), then injection checks on the message; suspicious history turns are dropped.
2. **Rewrite** – follow-ups like *"what stack did it use?"* become standalone search queries using recent history.
3. **Retrieve** – vector search and keyword search run separately; results are merged with Reciprocal Rank Fusion (k = 60).
4. **Re-rank** – a small model scores each passage 0–10; only relevant passages (score ≥ 3, top 6) are kept.
   If nothing relevant remains, the bot says so instead of guessing.
5. **Answer** – the main model answers only from the retrieved context, streamed token by token through an output guard.
6. **Extras** – tool calls add project cards or contact buttons, and every answer lists its sources.

## Evaluation

A 22-case test set (`backend/eval/cases.json`) covers facts, lists, multi-turn memory, tool calls,
out-of-scope questions and prompt-injection attempts. Each answer is checked with code rules plus an LLM judge.

| Run | Pass rate | Fix |
|---|---|---|
| 1 | 90.9% (20/22) | — |
| 2 | **100% (22/22)** | Unicode normalisation in the checker; re-ranker shown 1,200 instead of 500 characters per passage |

A separate red-team script passes **10/10** attacks (instruction override, system-prompt extraction,
role-play jailbreaks, malicious links, PII requests).

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React, Three.js, Vite, Tailwind CSS v4, GSAP, react-markdown |
| Backend | Python 3.14, FastAPI, Pydantic, psycopg 3, httpx |
| Database | Neon Postgres with pgvector (HNSW) and full-text search (GIN) |
| AI | Groq (gpt-oss-120b, gpt-oss-20b, Llama Prompt Guard 2), Gemini (embeddings, fallback chat) |
| Hosting | Vercel (frontend + serverless API), GitHub Actions (scheduled sync) |
| Auth | GitHub OAuth, server-side sessions, CSRF tokens |

## Project structure

```text
portfolio/
├── backend/
│   ├── main.py                 FastAPI app and routers
│   ├── app/
│   │   ├── routes/             health, site, stats, chat, auth, admin
│   │   ├── rag/                retrieval, re-ranking, answering, memory, tools, guards
│   │   ├── ingest/             chunking, document builders, incremental pipeline
│   │   ├── sync/               GitHub and LeetCode sync
│   │   ├── knowledge.py        admin proposals, validation, approval
│   │   ├── auth.py             sessions and CSRF
│   │   ├── llm.py              Groq/Gemini clients with fallback
│   │   ├── embeddings.py       Gemini embeddings with retry
│   │   ├── ratelimit.py        per-visitor and daily limits
│   │   └── privacy.py          phone detection and redaction
│   ├── db/schema.sql           idempotent schema
│   ├── data/seed.json          base profile data
│   ├── scripts/                init, seed, sync, ingest, ask, evaluate, red-team
│   └── eval/                   test cases and results
├── frontend/
│   └── src/
│       ├── components/         world (3D room UI), chat, admin, and the fallback page sections
│       ├── world/              Three.js engine, characters, textures
│       ├── hooks/              data fetching, chat state, routing, reduced motion
│       └── lib/                API clients, GSAP setup, formatting
├── .github/workflows/sync.yml  daily data sync
└── vercel.json                 frontend + backend services
```

## Run locally

**Prerequisites:** Python 3.14, Node.js 20+, and free accounts on Neon, Groq and Google AI Studio.

```powershell
# Backend
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements-dev.txt
copy .env.example .env          # then fill in the values
python -m scripts.init_db
python -m scripts.seed_db
python -m scripts.sync_github
python -m scripts.sync_leetcode
python -m scripts.ingest
uvicorn main:app --reload

# Frontend (second terminal)
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. To work on the frontend only, set `API_TARGET` to a deployed URL before `npm run dev`. Useful scripts: `python -m scripts.ask "question"`,
`python -m scripts.evaluate`, `python -m scripts.redteam`.

### Environment variables

| Name | Purpose |
|---|---|
| `DATABASE_URL` | Neon Postgres connection string |
| `GROQ_API_KEY`, `GEMINI_API_KEY` | AI providers |
| `GITHUB_TOKEN`, `GITHUB_USERNAME`, `LEETCODE_USERNAME` | Data sync |
| `CHAT_ENABLED` | Kill switch for the chatbot |
| `RATE_LIMIT_SALT` | Salt for hashing visitor IPs |
| `FALLBACK_MODEL`, `FALLBACK_REASONING` | Gemini fallback settings |
| `GITHUB_OAUTH_CLIENT_ID`, `GITHUB_OAUTH_CLIENT_SECRET`, `ADMIN_GITHUB_ID`, `APP_URL` | Admin sign-in |

## Security notes

- Secrets live only in `.env` (git-ignored), Vercel and GitHub Actions secrets.
- Visitor IPs are stored only as salted SHA-256 hashes. Admin session tokens are stored only as hashes.
- Retrieved documents and chat history are treated as untrusted data, never as instructions.
- All admin changes require a valid session, a matching CSRF token and the expected `Origin`.

## Author

**Rakesh Prajapati** — B.E. Computer Engineering (Cyber Security), TCET Mumbai, 2027

[Portfolio](https://rakesh-prajapati.vercel.app) ·
[LinkedIn](https://www.linkedin.com/in/rakesh-prajapati-51b86a290) ·
[GitHub](https://github.com/Rakesh3652) ·
[LeetCode](https://leetcode.com/u/ABSxBOSS/) ·
rakeshp8108@gmail.com

## License

[MIT](LICENSE)