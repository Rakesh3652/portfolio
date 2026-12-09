"""Groq chat completions (OpenAI-compatible API): single replies, token streaming and tool calls."""

import json
import os
from collections.abc import Iterator

import httpx

GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"
MODEL_MAIN = "openai/gpt-oss-120b"   # final answers
MODEL_SMALL = "openai/gpt-oss-20b"   # re-ranking, query rewriting, tool choice, checks


class LLMError(RuntimeError):
    """Any failure talking to the LLM provider."""


def _headers() -> dict:
    key = os.environ.get("GROQ_API_KEY")
    if not key:
        raise LLMError("GROQ_API_KEY is not set")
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
    payload = _payload(messages, model, max_tokens, temperature, reasoning_effort)
    if json_mode:
        payload["response_format"] = {"type": "json_object"}
    try:
        response = httpx.post(GROQ_URL, headers=_headers(), json=payload, timeout=timeout)
        response.raise_for_status()
    except httpx.HTTPError as exc:
        raise LLMError(f"Groq request failed: {exc}") from exc
    return response.json()["choices"][0]["message"].get("content") or ""


def stream_chat(
    messages: list[dict],
    *,
    model: str = MODEL_MAIN,
    max_tokens: int = 700,
    temperature: float = 0.3,
    reasoning_effort: str = "low",
    timeout: float = 60,
) -> Iterator[str]:
    """Yield answer text pieces as Groq generates them (reasoning tokens are not forwarded)."""
    payload = {**_payload(messages, model, max_tokens, temperature, reasoning_effort), "stream": True}
    try:
        with httpx.stream("POST", GROQ_URL, headers=_headers(), json=payload, timeout=timeout) as response:
            if response.status_code >= 400:
                response.read()
                raise LLMError(f"Groq returned {response.status_code}: {response.text[:300]}")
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
        raise LLMError(f"Groq stream failed: {exc}") from exc


def chat_tools(
    messages: list[dict],
    tools: list[dict],
    *,
    model: str = MODEL_SMALL,
    max_tokens: int = 400,
    timeout: float = 30,
) -> list[dict]:
    """Let the model choose tools. Returns [{"name": ..., "arguments": {...}}] (possibly empty)."""
    payload = {
        **_payload(messages, model, max_tokens, 0, "low"),
        "tools": tools,
        "tool_choice": "auto",
    }
    try:
        response = httpx.post(GROQ_URL, headers=_headers(), json=payload, timeout=timeout)
        response.raise_for_status()
    except httpx.HTTPError as exc:
        raise LLMError(f"Groq tool call failed: {exc}") from exc

    message = response.json()["choices"][0]["message"]
    calls = []
    for call in message.get("tool_calls") or []:
        function = call.get("function") or {}
        try:
            arguments = json.loads(function.get("arguments") or "{}")
        except json.JSONDecodeError:
            continue  # malformed arguments: skip this call
        calls.append({"name": function.get("name"), "arguments": arguments if isinstance(arguments, dict) else {}})
    return calls