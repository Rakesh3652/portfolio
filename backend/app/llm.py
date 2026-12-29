"""LLM access over OpenAI-compatible chat completions: Groq (primary) with a Gemini fallback."""

import json
import logging
import os
from collections.abc import Iterator

import httpx

logger = logging.getLogger(__name__)

GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"
GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"

MODEL_MAIN = "openai/gpt-oss-120b"   # final answers
MODEL_SMALL = "openai/gpt-oss-20b"   # re-ranking, query rewriting, tool choice, checks
FALLBACK_MODEL = os.environ.get("FALLBACK_MODEL", "gemini-flash-latest")
FALLBACK_REASONING = os.environ.get("FALLBACK_REASONING", "low")  # "none", "low" or "" (omit)
FALLBACK_TIMEOUT = httpx.Timeout(20, connect=10)  # give up if no data arrives for 20 seconds


class LLMError(RuntimeError):
    """Any failure talking to an LLM provider."""


def _bearer(env_name: str) -> dict:
    key = os.environ.get(env_name)
    if not key:
        raise LLMError(f"{env_name} is not set")
    return {"Authorization": f"Bearer {key}"}


def _payload(messages, model, max_tokens, temperature, reasoning_effort) -> dict:
    payload = {
        "model": model,
        "messages": messages,
        "max_tokens": max_tokens,
        "temperature": temperature,
    }
    if reasoning_effort:  # classifier models (Prompt Guard) don't accept this field
        payload["reasoning_effort"] = reasoning_effort
    return payload


def _complete(payload: dict, timeout: float) -> dict:
    """One non-streaming completion; returns the message. Helper steps fall back to Gemini.

    Groq's free tier allows 100 small-model requests a day and one chat message needs 2-3, so without
    the fallback ranking and card selection stop working after about 40 messages.
    """
    try:
        response = httpx.post(GROQ_URL, headers=_bearer("GROQ_API_KEY"), json=payload, timeout=timeout)
        response.raise_for_status()
        return response.json()["choices"][0]["message"]
    except httpx.HTTPError as exc:
        if payload["model"] != MODEL_SMALL:
            raise LLMError(f"Groq request failed: {exc}") from exc
        logger.warning("Groq small model unavailable; using %s", FALLBACK_MODEL)

    fallback = {**payload, "model": FALLBACK_MODEL, "max_tokens": payload["max_tokens"] + 800}
    fallback.pop("reasoning_effort", None)
    if FALLBACK_REASONING:
        fallback["reasoning_effort"] = FALLBACK_REASONING
    try:
        response = httpx.post(GEMINI_URL, headers=_bearer("GEMINI_API_KEY"), json=fallback, timeout=12)
        response.raise_for_status()
        return response.json()["choices"][0]["message"]
    except httpx.HTTPError as exc:
        raise LLMError(f"Both providers failed: {exc}") from exc


def chat(
    messages: list[dict],
    *,
    model: str = MODEL_SMALL,
    max_tokens: int = 512,
    temperature: float = 0.2,
    json_mode: bool = False,
    reasoning_effort: str | None = "low",
    timeout: float = 30,
) -> str:
    """Single (non-streaming) completion. Returns the assistant's text."""
    payload = _payload(messages, model, max_tokens, temperature, reasoning_effort)
    if json_mode:
        payload["response_format"] = {"type": "json_object"}
    return _complete(payload, timeout).get("content") or ""


def _stream(url: str, headers: dict, payload: dict, timeout: float) -> Iterator[str]:
    """Parse an OpenAI-style SSE stream and yield content pieces."""
    try:
        with httpx.stream("POST", url, headers=headers, json=payload, timeout=timeout) as response:
            if response.status_code >= 400:
                response.read()
                raise LLMError(f"{url} returned {response.status_code}: {response.text[:300]}")
            for line in response.iter_lines():
                if not line.startswith("data: "):
                    continue
                data = line[len("data: "):].strip()
                if data == "[DONE]":
                    break
                choices = json.loads(data).get("choices") or []
                if not choices:
                    continue
                text = choices[0].get("delta", {}).get("content")
                if text:
                    yield text
    except httpx.HTTPError as exc:
        raise LLMError(f"Stream from {url} failed: {exc}") from exc


def stream_chat(
    messages: list[dict],
    *,
    model: str = MODEL_MAIN,
    max_tokens: int = 700,
    temperature: float = 0.3,
    reasoning_effort: str = "low",
    timeout: float = 60,
) -> Iterator[str]:
    """Stream from Groq only."""
    payload = {**_payload(messages, model, max_tokens, temperature, reasoning_effort), "stream": True}
    yield from _stream(GROQ_URL, _bearer("GROQ_API_KEY"), payload, timeout)


def stream_with_fallback(messages: list[dict], *, max_tokens: int = 700, temperature: float = 0.3) -> Iterator[str]:
    """Stream from Groq; if it fails before any text is sent, stream from Gemini instead."""
    started = False
    if os.environ.get("LLM_FORCE_FALLBACK", "").lower() != "true":  # test switch
        try:
            for piece in stream_chat(messages, max_tokens=max_tokens, temperature=temperature):
                started = True
                yield piece
            return
        except LLMError:
            if started:
                raise  # can't switch providers mid-answer
            logger.warning("Groq unavailable; falling back to %s", FALLBACK_MODEL, exc_info=True)

    payload = {
        **_payload(messages, FALLBACK_MODEL, max_tokens + 800, temperature, FALLBACK_REASONING or None),
        "stream": True,
    }
    yield from _stream(GEMINI_URL, _bearer("GEMINI_API_KEY"), payload, FALLBACK_TIMEOUT)


def chat_tools(
    messages: list[dict],
    tools: list[dict],
    *,
    model: str = MODEL_SMALL,
    max_tokens: int = 400,
    timeout: float = 30,
) -> list[dict]:
    """Let the model choose tools. Returns [{"name": ..., "arguments": {...}}] (possibly empty)."""
    payload = {**_payload(messages, model, max_tokens, 0, "low"), "tools": tools, "tool_choice": "auto"}
    message = _complete(payload, timeout)
    calls = []
    for call in message.get("tool_calls") or []:
        function = call.get("function") or {}
        try:
            arguments = json.loads(function.get("arguments") or "{}")
        except json.JSONDecodeError:
            continue
        calls.append({"name": function.get("name"), "arguments": arguments if isinstance(arguments, dict) else {}})
    return calls