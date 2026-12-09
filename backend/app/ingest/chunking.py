"""Markdown-aware chunking: split by headings, then paragraphs, with overlap."""

import re

MAX_CHARS = 1200  # roughly 300 tokens
OVERLAP_CHARS = 150
HEADING = re.compile(r"^(#{1,6})\s+(.+?)\s*#*\s*$")


def clean_markdown(text: str) -> str:
    """Remove noise that hurts retrieval: HTML, comments, images/badges, link URLs."""
    text = re.sub(r"<!--.*?-->", "", text, flags=re.DOTALL)
    text = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", text)  # images and badges
    text = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", text)  # [text](url) -> text
    text = re.sub(r"<[^>]+>", "", text)  # HTML tags
    text = re.sub(r"[ \t]+\n", "\n", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def split_sections(markdown: str) -> list[tuple[str, str]]:
    """Return [(heading_path, body)]. Headings inside code fences are ignored."""
    sections: list[tuple[str, str]] = []
    path: list[str] = []
    body: list[str] = []
    in_code = False

    def flush() -> None:
        text = "\n".join(body).strip()
        if text:
            sections.append((" > ".join(path), text))
        body.clear()

    for line in markdown.splitlines():
        if line.strip().startswith("```"):
            in_code = not in_code
        match = None if in_code else HEADING.match(line)
        if match:
            flush()
            level = len(match.group(1))
            path[:] = path[: level - 1] + [match.group(2)]
        else:
            body.append(line)
    flush()
    return sections


def _tail(text: str) -> str:
    """Last ~OVERLAP_CHARS of text, starting at a word boundary."""
    if len(text) <= OVERLAP_CHARS:
        return text
    cut = text[-OVERLAP_CHARS:]
    space = cut.find(" ")
    return cut[space + 1 :] if space != -1 else cut


def split_long(text: str) -> list[str]:
    """Split a section into pieces <= MAX_CHARS, by paragraph, then sentence, with overlap."""
    if len(text) <= MAX_CHARS:
        return [text]

    units: list[str] = []
    for paragraph in text.split("\n\n"):
        if len(paragraph) <= MAX_CHARS:
            units.append(paragraph)
        else:
            units.extend(re.split(r"(?<=[.!?])\s+", paragraph))

    pieces: list[str] = []
    current = ""
    for unit in units:
        while len(unit) > MAX_CHARS:  # a single giant sentence or code line
            pieces.append(unit[:MAX_CHARS])
            unit = unit[MAX_CHARS - OVERLAP_CHARS :]
        candidate = f"{current}\n\n{unit}" if current else unit
        if len(candidate) <= MAX_CHARS:
            current = candidate
        else:
            pieces.append(current)
            current = f"{_tail(current)} {unit}"
    if current:
        pieces.append(current)
    return pieces


def chunk_document(title: str, markdown: str) -> list[str]:
    """Each chunk starts with 'Title > Heading path' so it carries its own context."""
    chunks: list[str] = []
    for path, body in split_sections(clean_markdown(markdown)):
        header = f"{title} > {path}" if path else title
        for piece in split_long(body):
            chunks.append(f"{header}\n{piece}")
    return chunks