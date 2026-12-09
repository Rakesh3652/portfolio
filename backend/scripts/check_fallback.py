"""Diagnose the Gemini fallback: list Flash models, then time a tiny streaming answer.

Usage (from the backend folder):
    python -m scripts.check_fallback                 # tests FALLBACK_MODEL or gemini-flash-latest
    python -m scripts.check_fallback <model-id>      # tests a specific model
"""

import json
import os
import sys
import time
from pathlib import Path

import httpx
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

BASE = "https://generativelanguage.googleapis.com/v1beta/openai"


def list_flash_models(headers: dict) -> None:
    response = httpx.get(f"{BASE}/models", headers=headers, timeout=20)
    response.raise_for_status()
    ids = sorted(model["id"] for model in response.json().get("data", []))
    print("Flash models your key can use:")
    for model_id in ids:
        if "flash" in model_id:
            print(f"   {model_id}")


def time_stream(headers: dict, model: str, effort: str | None) -> None:
    print(f"\n{model}  reasoning_effort={effort}")
    payload = {
        "model": model,
        "messages": [{"role": "user", "content": "Reply with one short sentence about Python."}],
        "max_tokens": 1500,
        "stream": True,
    }
    if effort:
        payload["reasoning_effort"] = effort

    start = time.perf_counter()
    first_text = None
    pieces: list[str] = []
    try:
        with httpx.stream(
            "POST", f"{BASE}/chat/completions", headers=headers, json=payload, timeout=httpx.Timeout(60, connect=10)
        ) as response:
            print(f"   status {response.status_code} after {time.perf_counter() - start:.1f}s")
            if response.status_code >= 400:
                response.read()
                print(f"   {response.text[:300]}")
                return
            for line in response.iter_lines():
                if not line.startswith("data: ") or line.endswith("[DONE]"):
                    continue
                choices = json.loads(line[len("data: "):]).get("choices") or []
                piece = choices[0].get("delta", {}).get("content") if choices else None
                if piece:
                    first_text = first_text or time.perf_counter() - start
                    pieces.append(piece)
    except httpx.HTTPError as exc:
        print(f"   failed after {time.perf_counter() - start:.1f}s: {exc!r}")
        return

    print(f"   first text after {first_text:.1f}s" if first_text else "   no text received")
    print(f"   total {time.perf_counter() - start:.1f}s: {''.join(pieces)[:120]!r}")


def main() -> None:
    headers = {"Authorization": f"Bearer {os.environ['GEMINI_API_KEY']}"}
    model = sys.argv[1] if len(sys.argv) > 1 else os.environ.get("FALLBACK_MODEL", "gemini-flash-latest")
    list_flash_models(headers)
    for effort in ("low", "none"):
        time_stream(headers, model, effort)


if __name__ == "__main__":
    main()