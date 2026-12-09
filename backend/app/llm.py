"""Groq chat completions (OpenAI-compatible API). Streaming is added in Lesson 14."""

import os

import httpx

GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"
MODEL_MAIN = "openai/gpt-oss-120b"   # final answers
MODEL_SMALL = "openai/gpt-oss-20b"   # re-ranking, query rewriting, checks


class LLMError(RuntimeError):
    """Any failure talking to the LLM provider."""


def _headers() -> dict:
    key = os.environ.get("GROQ_API_KEY")
    if not key:
        raise LLMError("GROQ_API_KEY is not set")
    return {"Authorization": f"Bearer {key}"}


def chat(
    messages: list[dict],
    *,
    model: str = MODEL_SMALL,
    max_tokens: int = 512,
    temperature: float = 0.2,
    json_mode: bool = False,
    reasoning_effort: str = "low",
    timeout: float = 30,
) -> str:
    """Single (non-streaming) completion. Returns the assistant's text."""
    payload = {
        "model": model,
        "messages": messages,
        "max_tokens": max_tokens,
        "temperature": temperature,
        "reasoning_effort": reasoning_effort,
    }
    if json_mode:
        payload["response_format"] = {"type": "json_object"}

    try:
        response = httpx.post(GROQ_URL, headers=_headers(), json=payload, timeout=timeout)
        response.raise_for_status()
    except httpx.HTTPError as exc:
        raise LLMError(f"Groq request failed: {exc}") from exc

    return response.json()["choices"][0]["message"].get("content") or ""