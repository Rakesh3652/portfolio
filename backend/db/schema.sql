-- Portfolio database schema.
-- Idempotent: safe to run repeatedly (IF NOT EXISTS everywhere).

CREATE EXTENSION IF NOT EXISTS vector;

-- -----------------------------------------------------------------
-- Structured data (rendered by the website, editable from admin)
-- -----------------------------------------------------------------

-- Single-row table; no phone column by design.
CREATE TABLE IF NOT EXISTS profile (
    id            smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    full_name     text NOT NULL,
    headline      text NOT NULL,
    location      text NOT NULL,
    email         text NOT NULL,
    linkedin_url  text NOT NULL,
    github_url    text NOT NULL,
    leetcode_url  text NOT NULL,
    education     text NOT NULL,
    updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS projects (
    id           serial PRIMARY KEY,
    slug         text NOT NULL UNIQUE,
    name         text NOT NULL,
    summary      text NOT NULL,
    highlights   text[] NOT NULL DEFAULT '{}',
    tech         text[] NOT NULL DEFAULT '{}',
    github_repo  text UNIQUE,
    repo_url     text,
    live_url     text,
    is_featured  boolean NOT NULL DEFAULT false,
    sort_order   integer NOT NULL DEFAULT 100,
    source       text NOT NULL DEFAULT 'seed' CHECK (source IN ('seed', 'github', 'admin')),
    updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS skills (
    id          serial PRIMARY KEY,
    category    text NOT NULL,
    name        text NOT NULL,
    sort_order  integer NOT NULL DEFAULT 100,
    source      text NOT NULL DEFAULT 'seed' CHECK (source IN ('seed', 'admin')),
    UNIQUE (category, name)
);

CREATE TABLE IF NOT EXISTS experience (
    id            serial PRIMARY KEY,
    role          text NOT NULL,
    organization  text NOT NULL,
    location      text,
    start_month   date NOT NULL,
    end_month     date,                -- NULL = ongoing
    bullets       text[] NOT NULL DEFAULT '{}',
    sort_order    integer NOT NULL DEFAULT 100,
    source        text NOT NULL DEFAULT 'seed' CHECK (source IN ('seed', 'admin')),
    CHECK (end_month IS NULL OR end_month >= start_month)
);

CREATE TABLE IF NOT EXISTS certifications (
    id          serial PRIMARY KEY,
    name        text NOT NULL UNIQUE,
    issuer      text NOT NULL,
    kind        text NOT NULL DEFAULT 'certification' CHECK (kind IN ('certification', 'achievement')),
    sort_order  integer NOT NULL DEFAULT 100,
    source      text NOT NULL DEFAULT 'seed' CHECK (source IN ('seed', 'admin'))
);

-- -----------------------------------------------------------------
-- Knowledge base (searched by the chatbot)
-- -----------------------------------------------------------------

CREATE TABLE IF NOT EXISTS documents (
    id            serial PRIMARY KEY,
    source_type   text NOT NULL,
    source_key    text NOT NULL UNIQUE,
    title         text NOT NULL,
    content_hash  text,                -- used to skip re-embedding unchanged content
    created_at    timestamptz NOT NULL DEFAULT now(),
    updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS chunks (
    id           bigserial PRIMARY KEY,
    document_id  integer NOT NULL REFERENCES documents (id) ON DELETE CASCADE,
    chunk_index  integer NOT NULL,
    content      text NOT NULL,
    embedding    vector(768),
    tsv          tsvector GENERATED ALWAYS AS (to_tsvector('english', content)) STORED,
    UNIQUE (document_id, chunk_index),
    -- Defence in depth: reject Indian mobile numbers at the database layer.
    CONSTRAINT chunks_no_phone CHECK (
        content !~ '(^|[^0-9])(\+?91[ -]?)?[6-9][0-9]{4}[ -]?[0-9]{5}([^0-9]|$)'
    )
);

CREATE INDEX IF NOT EXISTS chunks_embedding_hnsw ON chunks USING hnsw (embedding vector_cosine_ops);
CREATE INDEX IF NOT EXISTS chunks_tsv_gin ON chunks USING gin (tsv);

-- -----------------------------------------------------------------
-- Live data (filled by sync jobs)
-- -----------------------------------------------------------------

CREATE TABLE IF NOT EXISTS github_repos (
    id            bigint PRIMARY KEY,          -- GitHub's own repo id
    full_name     text NOT NULL UNIQUE,        -- "owner/name"
    name          text NOT NULL,
    description   text,
    html_url      text NOT NULL,
    homepage      text,
    topics        text[] NOT NULL DEFAULT '{}',
    languages     jsonb NOT NULL DEFAULT '{}', -- {"Python": 12345, ...} bytes per language
    stars         integer NOT NULL DEFAULT 0,
    is_archived   boolean NOT NULL DEFAULT false,
    pushed_at     timestamptz,
    readme        text,                        -- phone numbers redacted before storage
    readme_hash   text,                        -- SHA-256, used to skip unchanged READMEs
    synced_at     timestamptz NOT NULL DEFAULT now()
);

-- Key/value cache for live widgets: 'github' and (Lesson 10) 'leetcode'.
CREATE TABLE IF NOT EXISTS live_stats (
    key         text PRIMARY KEY,
    data        jsonb NOT NULL,
    fetched_at  timestamptz NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------
-- Abuse protection
-- -----------------------------------------------------------------

-- Fixed-window counters per hashed visitor id and window ("<id>:minute", "<id>:hour", "<id>:day").
CREATE TABLE IF NOT EXISTS rate_limits (
    key           text NOT NULL,
    window_start  timestamptz NOT NULL,
    count         integer NOT NULL DEFAULT 0,
    PRIMARY KEY (key, window_start)
);

-- Global daily usage, to stay below the free LLM quotas.
CREATE TABLE IF NOT EXISTS usage_daily (
    day         date PRIMARY KEY,
    messages    integer NOT NULL DEFAULT 0,
    est_tokens  bigint NOT NULL DEFAULT 0
);

-- -----------------------------------------------------------------
-- Admin sessions
-- -----------------------------------------------------------------

CREATE TABLE IF NOT EXISTS admin_sessions (
    token_hash    text PRIMARY KEY,          -- SHA-256 of the cookie value; the raw token is never stored
    github_login  text NOT NULL,
    csrf_token    text NOT NULL,
    user_agent    text,
    created_at    timestamptz NOT NULL DEFAULT now(),
    expires_at    timestamptz NOT NULL
);

-- -----------------------------------------------------------------
-- Knowledge manager
-- -----------------------------------------------------------------

-- Free-form knowledge added by the admin (also ingested for the chatbot).
CREATE TABLE IF NOT EXISTS knowledge_notes (
    id          serial PRIMARY KEY,
    title       text NOT NULL,
    content     text NOT NULL,
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT notes_no_phone CHECK (
        content !~ '(^|[^0-9])(\+?91[ -]?)?[6-9][0-9]{4}[ -]?[0-9]{5}([^0-9]|$)'
    )
);

-- AI-generated proposals waiting for the admin's decision.
CREATE TABLE IF NOT EXISTS proposals (
    id           serial PRIMARY KEY,
    kind         text NOT NULL CHECK (kind IN ('skill', 'project', 'experience', 'certification', 'note')),
    payload      jsonb NOT NULL,
    reason       text,
    source_text  text,
    status       text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    target_id    integer,
    created_at   timestamptz NOT NULL DEFAULT now(),
    decided_at   timestamptz
);