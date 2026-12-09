"""Gemini embeddings over REST: batched, with retry on rate limits."""

import os
import time

import httpx

MODEL = "gemini-embedding-001"
DIMENSIONS = 768
BATCH_SIZE = 20
MAX_RETRIES = 5
BASE_URL = f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}"


def _headers() -> dict:
    key = os.environ.get("GEMINI_API_KEY")
    if not key:
        raise RuntimeError("GEMINI_API_KEY is not set")
    return {"x-goog-api-key": key}


def _post_with_retry(client: httpx.Client, url: str, payload: dict) -> dict:
    for attempt in range(MAX_RETRIES):
        response = client.post(url, json=payload)
        if response.status_code in (429, 500, 503):
            # Respect the server's Retry-After if given, else back off exponentially: 5, 10, 20, 40s.
            wait = int(response.headers.get("retry-after", 0)) or 5 * 2**attempt
            time.sleep(wait)
            continue
        response.raise_for_status()
        return response.json()
    raise RuntimeError(f"Gemini embedding failed after {MAX_RETRIES} retries")


def embed_documents(texts: list[str], title: str | None = None) -> list[list[float]]:
    """Embed chunks for storage (task type RETRIEVAL_DOCUMENT)."""
    vectors: list[list[float]] = []
    with httpx.Client(headers=_headers(), timeout=60) as client:
        for start in range(0, len(texts), BATCH_SIZE):
            batch = texts[start : start + BATCH_SIZE]
            requests = []
            for text in batch:
                request = {
                    "model": f"models/{MODEL}",
                    "content": {"parts": [{"text": text}]},
                    "taskType": "RETRIEVAL_DOCUMENT",
                    "outputDimensionality": DIMENSIONS,
                }
                if title:
                    request["title"] = title
                requests.append(request)
            data = _post_with_retry(client, f"{BASE_URL}:batchEmbedContents", {"requests": requests})
            vectors.extend(item["values"] for item in data["embeddings"])
    return vectors


def embed_query(text: str) -> list[float]:
    """Embed a user question (task type RETRIEVAL_QUERY). Used from Lesson 13."""
    with httpx.Client(headers=_headers(), timeout=30) as client:
        data = _post_with_retry(
            client,
            f"{BASE_URL}:embedContent",
            {
                "model": f"models/{MODEL}",
                "content": {"parts": [{"text": text}]},
                "taskType": "RETRIEVAL_QUERY",
                "outputDimensionality": DIMENSIONS,
            },
        )
    return data["embedding"]["values"]


def to_pgvector(vector: list[float]) -> str:
    """Format a vector as pgvector text: '[0.1,0.2,...]' (cast with ::vector in SQL)."""
    return "[" + ",".join(f"{value:.7f}" for value in vector) + "]"