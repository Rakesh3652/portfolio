"""Incremental ingestion: re-embed only documents whose content changed."""

import hashlib
import logging

from psycopg import Connection

from app.embeddings import embed_documents, to_pgvector
from app.ingest.chunking import chunk_document
from app.ingest.sources import build_documents
from app.privacy import redact_phone

logger = logging.getLogger(__name__)

# Bump this when chunking or the embedding model changes, to force a full re-embed.
INGEST_VERSION = "v1"

# Only these types are rebuilt (and pruned) here. Admin notes (Lesson 22) are managed separately.
MANAGED_TYPES = ["profile", "project", "experience", "skills", "certifications", "github_readme", "admin_note"]


def _fingerprint(title: str, content: str) -> str:
    return hashlib.sha256(f"{INGEST_VERSION}\n{title}\n{content}".encode("utf-8")).hexdigest()


def ingest(conn: Connection, force: bool = False) -> dict:
    documents = build_documents(conn)
    existing = {
        row["source_key"]: row["content_hash"]
        for row in conn.execute("SELECT source_key, content_hash FROM documents").fetchall()
    }
    conn.commit()  # end the read transaction before slow network calls

    summary = {"documents": len(documents), "embedded": 0, "skipped": 0, "chunks_written": 0, "removed": 0}

    for doc in documents:
        content = redact_phone(doc["content"])
        content_hash = _fingerprint(doc["title"], content)
        if not force and existing.get(doc["source_key"]) == content_hash:
            summary["skipped"] += 1
            continue

        chunks = chunk_document(doc["title"], content)
        if not chunks:
            continue
        vectors = embed_documents(chunks, title=doc["title"])  # network call, no transaction open

        # Write the document and its chunks together: all or nothing.
        doc_id = conn.execute(
            """
            INSERT INTO documents (source_type, source_key, title, content_hash)
            VALUES (%s, %s, %s, %s)
            ON CONFLICT (source_key) DO UPDATE SET
                source_type = EXCLUDED.source_type, title = EXCLUDED.title,
                content_hash = EXCLUDED.content_hash, updated_at = now()
            RETURNING id
            """,
            (doc["source_type"], doc["source_key"], doc["title"], content_hash),
        ).fetchone()["id"]
        conn.execute("DELETE FROM chunks WHERE document_id = %s", (doc_id,))
        with conn.cursor() as cur:
            cur.executemany(
                "INSERT INTO chunks (document_id, chunk_index, content, embedding) VALUES (%s, %s, %s, %s::vector)",
                [(doc_id, i, chunk, to_pgvector(vector)) for i, (chunk, vector) in enumerate(zip(chunks, vectors))],
            )
        conn.commit()

        summary["embedded"] += 1
        summary["chunks_written"] += len(chunks)
        logger.info("Embedded %s (%d chunks)", doc["source_key"], len(chunks))

    # Remove knowledge whose source no longer exists (e.g. a deleted repo).
    current_keys = [doc["source_key"] for doc in documents]
    summary["removed"] = conn.execute(
        "DELETE FROM documents WHERE source_type = ANY(%s) AND NOT (source_key = ANY(%s))",
        (MANAGED_TYPES, current_keys),
    ).rowcount
    conn.commit()

    summary["total_chunks"] = conn.execute("SELECT count(*) AS n FROM chunks").fetchone()["n"]
    return summary