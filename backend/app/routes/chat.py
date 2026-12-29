"""POST /api/chat: rate-limited, guarded, grounded, streamed answers about Rakesh (SSE)."""

import json
import logging
import os
from collections.abc import Iterator
from typing import Literal

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, ConfigDict, Field

from app.db import get_conn
from app.llm import LLMError, stream_with_fallback
from app.rag.answer import build_messages, build_sources, fixed_reply, is_decline
from app.rag.facts import build_facts, load_projects
from app.rag.guards import REFUSAL_TEXT, OutputGuard, check_input, clean_history, demo_hosts, strip_blocked_links
from app.rag.memory import recent_turns, rewrite_question
from app.rag.retrieval import retrieve
from app.rag.tools import build_blocks, plan_tools
from app.ratelimit import check_rate_limit, record_tokens, visitor_id

router = APIRouter(prefix="/api", tags=["chat"])
logger = logging.getLogger(__name__)

FALLBACK_EMAIL = "the email on this site"
SSE_HEADERS = {"Cache-Control": "no-store", "X-Accel-Buffering": "no"}
SMALL_CALLS_TOKENS = 2500  # rough cost of rewrite + re-rank + tool choice per message


class ChatTurn(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    role: Literal["user", "assistant"]
    content: str = Field(max_length=2000)


class ChatRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    message: str = Field(min_length=1, max_length=500)
    history: list[ChatTurn] = Field(default_factory=list, max_length=10)


def _sse(event: str, data) -> str:
    return f"event: {event}\ndata: {json.dumps(data)}\n\n"


def _save_usage(tokens: int) -> None:
    try:
        with get_conn() as conn:
            record_tokens(conn, tokens)
    except Exception:
        logger.exception("Could not record token usage")


def _limit_message(reason: str, seconds: int, email: str) -> str:
    if reason == "daily_budget":
        return f"The assistant has reached today's free limit. Please come back tomorrow, or email Rakesh at {email}."
    if reason == "minute":
        return f"You're sending messages quickly. Please wait {seconds} seconds and try again."
    return f"You've reached the chat limit for now. Please try again later, or email Rakesh at {email}."


def _stream_text(text: str) -> Iterator[str]:
    yield _sse("token", {"text": text})
    yield _sse("done", {})


def _stream_answer(question, search_query, turns, chunks, sources, facts, calls, projects, profile, email) -> Iterator[str]:
    yield _sse("meta", {"search_query": search_query})

    hosts = demo_hosts(project["live_url"] for project in projects)
    context = [{**chunk, "content": strip_blocked_links(chunk["content"], hosts)} for chunk in chunks]
    messages = build_messages(question, context, email, turns, facts)
    prompt_chars = sum(len(m["content"]) for m in messages)
    output_chars = 0
    answer = ""
    guard = OutputGuard(hosts)
    try:
        for piece in stream_with_fallback(messages):
            output_chars += len(piece)
            safe = guard.feed(piece)
            if guard.leaked:
                logger.warning("Canary detected in model output; stream stopped")
                yield _sse("token", {"text": "\n\n" + REFUSAL_TEXT})
                yield _sse("done", {})
                return
            if safe:
                answer += safe
                yield _sse("token", {"text": safe})
    except LLMError:
        logger.exception("Answer generation failed on all providers")
        yield _sse("error", {"message": "The assistant is temporarily unavailable. Please try again shortly."})
        return
    finally:
        _save_usage((prompt_chars + output_chars) // 4 + SMALL_CALLS_TOKENS)

    tail = guard.flush()
    if tail:
        answer += tail
        yield _sse("token", {"text": tail})
    declined = is_decline(answer)
    if blocks := build_blocks(calls, projects, profile, answer, declined):
        yield _sse("cards", blocks)
    yield _sse("sources", [] if declined else sources)
    yield _sse("done", {})


@router.post("/chat")
def chat_endpoint(body: ChatRequest, request: Request) -> StreamingResponse:
    if os.environ.get("CHAT_ENABLED", "").lower() != "true":
        raise HTTPException(status_code=503, detail="Chat is not enabled yet.")

    # 1. Rate limit first, so abusive traffic never reaches any model.
    try:
        with get_conn() as conn:
            allowed, retry_after, reason = check_rate_limit(conn, visitor_id(request))
            profile = conn.execute("SELECT email, linkedin_url, github_url FROM profile WHERE id = 1").fetchone()
    except Exception:
        logger.exception("Rate limit check failed")
        raise HTTPException(status_code=503, detail="The assistant is temporarily unavailable.")

    email = profile["email"] if profile else FALLBACK_EMAIL
    if not allowed:
        raise HTTPException(
            status_code=429,
            detail=_limit_message(reason, retry_after, email),
            headers={"Retry-After": str(retry_after)},
        )

    # 2. Fixed replies for "who am I?" and "who are you?", then input guards.
    if reply := fixed_reply(body.message):
        return StreamingResponse(_stream_text(reply), media_type="text/event-stream", headers=SSE_HEADERS)

    ok, guard_reason = check_input(body.message)
    if not ok:
        logger.warning("Blocked chat input (%s): %.80r", guard_reason, body.message)
        return StreamingResponse(_stream_text(REFUSAL_TEXT), media_type="text/event-stream", headers=SSE_HEADERS)

    # 3. Memory, retrieval and tools.
    turns = recent_turns(clean_history([turn.model_dump() for turn in body.history]))
    search_query = rewrite_question(body.message, turns)
    try:
        with get_conn() as conn:
            chunks = retrieve(conn, search_query)
            sources = build_sources(conn, chunks)
            projects = load_projects(conn)
            facts = build_facts(conn, projects)
            calls = plan_tools(search_query, projects)
    except Exception:
        logger.exception("Retrieval failed")
        raise HTTPException(status_code=503, detail="The assistant is temporarily unavailable.")

    # 4. Stream the guarded answer.
    return StreamingResponse(
        _stream_answer(body.message, search_query, turns, chunks, sources, facts, calls, projects, profile, email),
        media_type="text/event-stream",
        headers=SSE_HEADERS,
    )