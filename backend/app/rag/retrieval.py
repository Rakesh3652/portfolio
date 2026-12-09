"""Hybrid retrieval: pgvector + Postgres full-text, fused with RRF, then LLM re-ranked."""

import re

from psycopg import Connection

from app.embeddings import embed_query, to_pgvector
from app.rag.rerank import rerank

SEARCH_LIMIT = 20  # results taken from each search
CANDIDATES = 10    # fused results sent to the re-ranker
TOP_K = 6          # chunks given to the answer model
RRF_K = 60         # standard RRF constant


def vector_search(conn: Connection, vector: list[float], limit: int = SEARCH_LIMIT) -> list[dict]:
    return conn.execute(
        """
        SELECT c.id, c.content, d.title, d.source_type, d.source_key,
               1 - (c.embedding <=> %(v)s::vector) AS score
        FROM chunks c JOIN documents d ON d.id = c.document_id
        WHERE c.embedding IS NOT NULL
        ORDER BY c.embedding <=> %(v)s::vector
        LIMIT %(k)s
        """,
        {"v": to_pgvector(vector), "k": limit},
    ).fetchall()


def _or_query(text: str) -> str:
    """'What tech did SecureDocs use?' -> 'what | tech | did | securedocs | use'.

    Only letters and digits survive, so user input can never inject tsquery syntax.
    Postgres drops English stop words ('what', 'did') by itself.
    """
    words = [w for w in re.findall(r"[a-z0-9]+", text.lower()) if len(w) > 1]
    return " | ".join(words[:20])


def keyword_search(conn: Connection, question: str, limit: int = SEARCH_LIMIT) -> list[dict]:
    query = _or_query(question)
    if not query:
        return []
    return conn.execute(
        """
        SELECT c.id, c.content, d.title, d.source_type, d.source_key,
               ts_rank_cd(c.tsv, q) AS score
        FROM chunks c JOIN documents d ON d.id = c.document_id,
             to_tsquery('english', %s) AS q
        WHERE c.tsv @@ q
        ORDER BY score DESC
        LIMIT %s
        """,
        (query, limit),
    ).fetchall()


def reciprocal_rank_fusion(*ranked_lists: list[dict], k: int = RRF_K) -> list[dict]:
    """Merge ranked lists: each appearance adds 1 / (k + rank)."""
    scores: dict[int, float] = {}
    items: dict[int, dict] = {}
    for results in ranked_lists:
        for rank, item in enumerate(results, start=1):
            scores[item["id"]] = scores.get(item["id"], 0.0) + 1.0 / (k + rank)
            items.setdefault(item["id"], item)
    ordered = sorted(scores, key=scores.get, reverse=True)
    return [{**items[chunk_id], "rrf": scores[chunk_id]} for chunk_id in ordered]


def retrieve(conn: Connection, question: str, *, debug: bool = False):
    """Return the best chunks for a question (or every stage when debug=True)."""
    vector = embed_query(question)  # network call before any query runs
    vector_hits = vector_search(conn, vector)
    keyword_hits = keyword_search(conn, question)
    fused = reciprocal_rank_fusion(vector_hits, keyword_hits)[:CANDIDATES]
    final = rerank(question, fused, top_k=TOP_K)

    if debug:
        return {"vector": vector_hits, "keyword": keyword_hits, "fused": fused, "final": final}
    return final