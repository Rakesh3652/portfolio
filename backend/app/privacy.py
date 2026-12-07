"""Private-data rules shared by seeding, ingestion, uploads and output guards."""

import re

# Mirrors the chunks_no_phone constraint in db/schema.sql.
PHONE_PATTERN = re.compile(r"(?<!\d)(?:\+?91[ -]?)?[6-9]\d{4}[ -]?\d{5}(?!\d)")


def contains_phone(text: str) -> bool:
    """Return True if the text contains an Indian mobile number."""
    return bool(PHONE_PATTERN.search(text))


def redact_phone(text: str) -> str:
    """Replace phone-like numbers with a placeholder."""
    return PHONE_PATTERN.sub("[removed]", text)