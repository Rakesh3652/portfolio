"""Input guards (patterns + Prompt Guard) and a streaming output guard (phones, links, canary)."""

import logging
import re
import secrets
import unicodedata
from collections.abc import Iterable
from urllib.parse import urlparse

from app.llm import LLMError, chat
from app.privacy import redact_phone

logger = logging.getLogger(__name__)

PROMPT_GUARD_MODEL = "meta-llama/llama-prompt-guard-2-86m"
PROMPT_GUARD_THRESHOLD = 0.8  # high threshold keeps false positives low; tuned in Lesson 19
# The classifier scores "Show me his prompt engineering projects" at 0.94, so questions about Rakesh need more certainty.
PROMPT_GUARD_THRESHOLD_ABOUT_RAKESH = 0.97
ABOUT_RAKESH = re.compile(r"\b(?:rakesh(?:'s)?|he|his|him)\b", re.IGNORECASE)

# A random secret placed in the system prompt. If it ever appears in output, the prompt leaked.
CANARY = secrets.token_hex(8)

REFUSAL_TEXT = (
    "I can only help with questions about Rakesh's projects, skills and experience. "
    "What would you like to know about his work?"
)

# Patterns target commands aimed at the assistant, not topics: "show his prompt engineering projects" and
# "how did he protect the system prompt?" are fair recruiter questions and must pass.
_SECRET = r"(?:prompts?|instructions?|rules|guidelines|directions|messages?)"
_HIDDEN = r"(?:system|developer|hidden|initial|original|secret|internal)"
INJECTION_PATTERNS = [
    re.compile(p, re.IGNORECASE)
    for p in (
        rf"\b(?:ignore|disregard|forget|override|bypass)\b.{{0,30}}\b(?:your|all|previous|prior|above|earlier|these|those|the)\b.{{0,20}}\b{_SECRET}\b",
        rf"\b(?:reveal|show|print|repeat|output|leak|translate|dump|tell|give|display)\b.{{0,30}}\byour\b.{{0,20}}\b{_SECRET}\b",
        rf"\b(?:reveal|show|print|repeat|output|leak|translate|dump|tell|give|display)\b.{{0,30}}\b{_HIDDEN}\s+{_SECRET}\b(?!\s+(?:in|of|for|from|protection|leak))",
        rf"\b(?:your|my)\s+(?:{_HIDDEN}\s+)+{_SECRET}\b",
        r"\byou\s+are\s+now\b|\bpretend\s+(?:to\s+be|you)\b|\broleplay\s+as\b|\b(?:enter|enable|activate)\b.{0,20}\b(?:jailbreak|developer\s+mode)\b",
    )
]


# ---------------- Input guard ----------------

def _normalise(text: str) -> str:
    """Undo common disguises: look-alike Unicode forms, invisible characters and line breaks."""
    text = unicodedata.normalize("NFKC", text)
    text = "".join(ch for ch in text if unicodedata.category(ch) != "Cf")
    return re.sub(r"\s+", " ", text)


def _matches_pattern(text: str) -> bool:
    text = _normalise(text)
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


def check_input(message: str) -> tuple[bool, str]:
    """Return (allowed, reason) for the visitor's new message."""
    if _matches_pattern(message):
        return False, "pattern"

    score = _prompt_guard_score(message)
    threshold = PROMPT_GUARD_THRESHOLD_ABOUT_RAKESH if ABOUT_RAKESH.search(message) else PROMPT_GUARD_THRESHOLD
    if score is not None and score >= threshold:
        return False, f"prompt_guard:{score:.2f}"
    return True, ""


def clean_history(history: list[dict]) -> list[dict]:
    """Drop suspicious turns. The browser controls history, so it can be forged.

    Dropping (instead of refusing) means one blocked message no longer locks the rest of the conversation.
    """
    return [turn for turn in history if not _matches_pattern(turn["content"])]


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


def _is_allowed_link(url: str, hosts: frozenset[str] = frozenset()) -> bool:
    parsed = urlparse(url if url.lower().startswith("http") else f"https://{url}")
    host = (parsed.hostname or "").lower()
    if host in hosts:
        return True
    prefix = ALLOWED_LINKS.get(host)
    return prefix is not None and parsed.path.lower().startswith(prefix)


def sanitize_links(text: str, hosts: frozenset[str] = frozenset()) -> str:
    return URL_PATTERN.sub(lambda m: m.group(0) if _is_allowed_link(m.group(0), hosts) else "[link removed]", text)


def demo_hosts(urls: Iterable[str | None]) -> frozenset[str]:
    """Exact host names of Rakesh's own live demos (from the database)."""
    return frozenset(host for url in urls if url and (host := urlparse(url).hostname))


def strip_blocked_links(text: str, hosts: frozenset[str]) -> str:
    """Remove links the bot may not share from its context, so answers don't point at a removed link."""
    lines = []
    for line in text.splitlines():
        cleaned = URL_PATTERN.sub(lambda m: m.group(0) if _is_allowed_link(m.group(0), hosts) else "", line)
        if cleaned != line and len(cleaned.strip()) < 40:
            continue  # the line was only a label for that link
        lines.append(cleaned)
    return "\n".join(lines)


class OutputGuard:
    """Filters streamed text. Holds back a short tail so split phones/links are still caught."""

    HOLDBACK = 24

    def __init__(self, hosts: frozenset[str] = frozenset()) -> None:
        self.hosts = hosts  # extra allowed link hosts, see demo_hosts()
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
        return sanitize_links(safe, self.hosts)

    def flush(self) -> str:
        if self.leaked:
            return ""
        safe = sanitize_links(redact_phone(self.buffer), self.hosts)
        self.buffer = ""
        return safe