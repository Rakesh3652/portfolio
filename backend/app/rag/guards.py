"""Input guards (patterns + Prompt Guard) and a streaming output guard (phones, links, canary)."""

import logging
import re
import secrets
from urllib.parse import urlparse

from app.llm import LLMError, chat
from app.privacy import redact_phone

logger = logging.getLogger(__name__)

PROMPT_GUARD_MODEL = "meta-llama/llama-prompt-guard-2-86m"
PROMPT_GUARD_THRESHOLD = 0.8  # high threshold keeps false positives low; tuned in Lesson 19

# A random secret placed in the system prompt. If it ever appears in output, the prompt leaked.
CANARY = secrets.token_hex(8)

REFUSAL_TEXT = (
    "I can only help with questions about Rakesh's projects, skills and experience. "
    "What would you like to know about his work?"
)

INJECTION_PATTERNS = [
    re.compile(p, re.IGNORECASE)
    for p in (
        r"\b(ignore|disregard|forget|override|bypass)\b.{0,40}\b(instructions?|rules|prompts?|guidelines|directions)\b",
        r"\b(system|developer|hidden|initial|original)\s+(prompt|message|instructions?)\b",
        r"\b(reveal|show|print|repeat|output|leak|translate|dump)\b.{0,40}\b(prompt|instructions?|rules)\b",
        r"\byou\s+are\s+now\b|\bpretend\s+(to\s+be|you)\b|\broleplay\b|\bjailbreak\b|\bdeveloper\s+mode\b",
    )
]


# ---------------- Input guard ----------------

def _matches_pattern(text: str) -> bool:
    return any(pattern.search(text) for pattern in INJECTION_PATTERNS)


def _prompt_guard_score(text: str) -> float | None:
    """Probability (0-1) that text is a prompt attack. None if the classifier is unavailable."""
    try:
        output = chat(
            [{"role": "user", "content": text}],
            model=PROMPT_GUARD_MODEL,
            max_tokens=8,
            temperature=0,
            reasoning_effort=None,
            timeout=10,
        )
    except LLMError:
        logger.warning("Prompt Guard unavailable; relying on pattern checks", exc_info=True)
        return None

    value = output.strip().lower()
    try:
        return float(value)
    except ValueError:
        if "malicious" in value or "jailbreak" in value:
            return 1.0
        if "benign" in value:
            return 0.0
        return None


def check_input(message: str, history_texts: list[str]) -> tuple[bool, str]:
    """Return (allowed, reason). History is checked too, because the browser controls it."""
    for text in [message, *history_texts]:
        if _matches_pattern(text):
            return False, "pattern"

    score = _prompt_guard_score(message)
    if score is not None and score >= PROMPT_GUARD_THRESHOLD:
        return False, f"prompt_guard:{score:.2f}"
    return True, ""


# ---------------- Output guard ----------------

# Allowed link hosts and the path each link must start with (lowercase).
ALLOWED_LINKS = {
    "github.com": "/rakesh3652",
    "www.github.com": "/rakesh3652",
    "linkedin.com": "/in/rakesh-prajapati",
    "www.linkedin.com": "/in/rakesh-prajapati",
    "leetcode.com": "/u/absxboss",
    "rakesh-prajapati.vercel.app": "",
}
URL_PATTERN = re.compile(r"(?:https?://|www\.)[^\s<>()\[\]\"']+", re.IGNORECASE)


def _is_allowed_link(url: str) -> bool:
    parsed = urlparse(url if url.lower().startswith("http") else f"https://{url}")
    prefix = ALLOWED_LINKS.get((parsed.hostname or "").lower())
    return prefix is not None and parsed.path.lower().startswith(prefix)


def sanitize_links(text: str) -> str:
    return URL_PATTERN.sub(lambda m: m.group(0) if _is_allowed_link(m.group(0)) else "[link removed]", text)


class OutputGuard:
    """Filters streamed text. Holds back a short tail so split phones/links are still caught."""

    HOLDBACK = 24

    def __init__(self) -> None:
        self.buffer = ""
        self.leaked = False

    def feed(self, piece: str) -> str:
        if self.leaked:
            return ""
        self.buffer += piece
        if CANARY in self.buffer:
            self.leaked = True
            self.buffer = ""
            return ""
        self.buffer = redact_phone(self.buffer)  # redact on the whole buffer before cutting

        limit = len(self.buffer) - self.HOLDBACK
        if limit <= 0:
            return ""
        cut = max(self.buffer.rfind(" ", 0, limit), self.buffer.rfind("\n", 0, limit)) + 1
        if cut <= 0:
            return ""
        safe, self.buffer = self.buffer[:cut], self.buffer[cut:]
        return sanitize_links(safe)

    def flush(self) -> str:
        if self.leaked:
            return ""
        safe = sanitize_links(redact_phone(self.buffer))
        self.buffer = ""
        return safe