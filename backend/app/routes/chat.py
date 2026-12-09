"""POST /api/chat: guarded, grounded, streamed answers about Rakesh (Server-Sent Events)."""

import json
import logging
import os
from collections.abc import Iterator
from typing import Literal

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, ConfigDict, Field

from app.db import get_conn
from app.llm import MODEL_MAIN, LLMError, stream_chat
from app.rag.answer import build_messages, build_sources, no_answer_text
from app.rag.guards import REFUSAL_TEXT, OutputGuard, check_input
from app.rag.memory import recent_turns, rewrite_question
from app.rag.retrieval import retrieve
from app.rag.tools import plan_tools, run_tools

router = APIRouter(prefix="/api", tags=["chat"])
logger = logging.getLogger(__name__)

FALLBACK_EMAIL = "the email on this site"
SSE_HEADERS = {"Cache-Control": "no-store", "X-Accel-Buffering": "no"}


class ChatTurn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    role: Literal["user", "assistant"]
    content: str = Field(max_length=2000)


class ChatRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    message: str = Field(min_length=1, max_length=500)
    history: list[ChatTurn] = Field(default_factory=list, max_length=10)


def _sse(event: str, data) -> str:
    """Format one Server-Sent Event."""
    return f"event: {event}\ndata: {json.dumps(data)}\n\n"


def _stream_refusal() -> Iterator[str]:
    yield _sse("token", {"text": REFUSAL_TEXT})
    yield _sse("done", {})


def _stream_answer(
    question: str,
    search_query: str,
    turns: list[dict],
    chunks: list[dict],
    sources: list[dict],
    blocks: list[dict],
    email: str,
) -> Iterator[str]:
    yield _sse("meta", {"search_query": search_query})

    if not chunks:
        yield _sse("token", {"text": no_answer_text(email)})
        if blocks:
            yield _sse("cards", blocks)
        yield _sse("done", {})
        return

    guard = OutputGuard()
    try:
        for piece in stream_chat(build_messages(question, chunks, email, turns), model=MODEL_MAIN):
            safe = guard.feed(piece)
            if guard.leaked:
                logger.warning("Canary detected in model output; stream stopped")
                yield _sse("token", {"text": "\n\n" + REFUSAL_TEXT})
                yield _sse("done", {})
                return
            if safe:
                yield _sse("token", {"text": safe})
    except LLMError:
        logger.exception("Answer generation failed")
        yield _sse("error", {"message": "The assistant is temporarily unavailable. Please try again shortly."})
        return

    tail = guard.flush()
    if tail:
        yield _sse("token", {"text": tail})
    if blocks:
        yield _sse("cards", blocks)
    yield _sse("sources", sources)
    yield _sse("done", {})


@router.post("/chat")
def chat_endpoint(body: ChatRequest) -> StreamingResponse:
    if os.environ.get("CHAT_ENABLED", "").lower() != "true":
        raise HTTPException(status_code=503, detail="Chat is not enabled yet.")

    allowed, reason = check_input(body.message, [turn.content for turn in body.history])
    if not allowed:
        logger.warning("Blocked chat input (%s): %.80r", reason, body.message)
        return StreamingResponse(_stream_refusal(), media_type="text/event-stream", headers=SSE_HEADERS)

    turns = recent_turns([turn.model_dump() for turn in body.history])
    search_query = rewrite_question(body.message, turns)

    try:
        with get_conn() as conn:
            chunks = retrieve(conn, search_query)
            sources = build_sources(conn, chunks)
            profile = conn.execute("SELECT email FROM profile WHERE id = 1").fetchone()
            catalog = conn.execute("SELECT slug, name FROM projects ORDER BY sort_order, id LIMIT 40").fetchall()
            blocks = run_tools(conn, plan_tools(search_query, catalog))
    except Exception:
        logger.exception("Retrieval failed")
        raise HTTPException(status_code=503, detail="The assistant is temporarily unavailable.")

    email = profile["email"] if profile else FALLBACK_EMAIL
    return StreamingResponse(
        _stream_answer(body.message, search_query, turns, chunks, sources, blocks, email),
        media_type="text/event-stream",
        headers=SSE_HEADERS,
    )