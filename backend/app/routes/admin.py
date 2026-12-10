"""Admin API: proposals (text, paste, upload), approve/reject, and item management.

Reads need a valid session; every change also needs the CSRF header (see app/auth.py).
"""

import io
import logging
import re
from datetime import date
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, Depends, File, HTTPException, Response, UploadFile
from pydantic import BaseModel, Field
from pypdf import PdfReader

from app.auth import require_admin, require_csrf
from app.db import get_conn
from app.knowledge import (
    KINDS,
    approve,
    delete_item,
    list_items,
    list_proposals,
    propose_from_text,
    propose_note,
    refresh_knowledge,
    reject,
    update_item,
)
from app.llm import LLMError

logger = logging.getLogger(__name__)

MAX_UPLOAD_BYTES = 2_000_000
MAX_PDF_PAGES = 30
ALLOWED_EXTENSIONS = {".pdf", ".md", ".txt"}


def _no_store(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store"


router = APIRouter(prefix="/api/admin", tags=["admin"], dependencies=[Depends(require_admin), Depends(_no_store)])


class ProposeRequest(BaseModel):
    text: str = Field(min_length=1, max_length=20_000)
    mode: Literal["extract", "note"] = "extract"
    title: str | None = Field(default=None, max_length=120)


class DecisionRequest(BaseModel):
    data: dict | None = None


class ItemUpdate(BaseModel):
    data: dict


def _http_error(exc: Exception) -> HTTPException:
    if isinstance(exc, LookupError):
        return HTTPException(status_code=404, detail=str(exc))
    if isinstance(exc, LLMError):
        logger.exception("LLM failure in admin")
        return HTTPException(status_code=503, detail="The AI is unavailable right now. Try again shortly.")
    return HTTPException(status_code=400, detail=str(exc)[:300])


def _check_kind(kind: str) -> None:
    if kind not in KINDS:
        raise HTTPException(status_code=404, detail="Unknown item type.")


@router.get("/items")
def get_items() -> dict:
    with get_conn() as conn:
        return list_items(conn)


@router.get("/proposals")
def get_proposals(status: Literal["pending", "approved", "rejected"] = "pending") -> list[dict]:
    with get_conn() as conn:
        return list_proposals(conn, status)


@router.post("/proposals", dependencies=[Depends(require_csrf)])
def create_proposals(body: ProposeRequest) -> dict:
    try:
        with get_conn() as conn:
            if body.mode == "note":
                title = body.title or f"Note {date.today().isoformat()}"
                saved, problems = propose_note(conn, title, body.text)
            else:
                saved, problems = propose_from_text(conn, body.text)
    except (ValueError, LLMError) as exc:
        raise _http_error(exc)
    return {"proposals": saved, "problems": problems}


def _extract_text(filename: str, data: bytes) -> str:
    extension = Path(filename).suffix.lower()
    if extension not in ALLOWED_EXTENSIONS:
        raise ValueError("Only .pdf, .md and .txt files are allowed.")
    if extension == ".pdf":
        if not data.startswith(b"%PDF-"):  # magic bytes: the real file type, not just the name
            raise ValueError("That file is not a real PDF.")
        reader = PdfReader(io.BytesIO(data))
        if len(reader.pages) > MAX_PDF_PAGES:
            raise ValueError(f"PDFs are limited to {MAX_PDF_PAGES} pages.")
        text = "\n\n".join(page.extract_text() or "" for page in reader.pages)
    else:
        text = data.decode("utf-8", errors="replace")
    text = text.strip()
    if not text:
        raise ValueError("No text could be read from that file.")
    return text


@router.post("/upload", dependencies=[Depends(require_csrf)])
def upload(file: UploadFile = File(...)) -> dict:
    data = file.file.read(MAX_UPLOAD_BYTES + 1)
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Files are limited to 2 MB.")
    filename = file.filename or "upload.txt"
    try:
        text = _extract_text(filename, data)
        title = re.sub(r"[^\w .-]", "", Path(filename).stem)[:120] or "Uploaded document"
        with get_conn() as conn:
            saved, problems = propose_note(conn, title, text)
    except Exception as exc:  # pypdf raises many exception types on broken files
        logger.warning("Upload rejected: %s", exc)
        raise _http_error(exc if isinstance(exc, (ValueError, LookupError)) else ValueError("Could not read that file."))
    return {"proposals": saved, "problems": problems}


@router.post("/proposals/{proposal_id}/approve", dependencies=[Depends(require_csrf)])
def approve_proposal(proposal_id: int, body: DecisionRequest) -> dict:
    try:
        with get_conn() as conn:
            return approve(conn, proposal_id, body.data)
    except (ValueError, LookupError) as exc:
        raise _http_error(exc)


@router.post("/proposals/{proposal_id}/reject", dependencies=[Depends(require_csrf)])
def reject_proposal(proposal_id: int) -> dict:
    try:
        with get_conn() as conn:
            reject(conn, proposal_id)
    except LookupError as exc:
        raise _http_error(exc)
    return {"ok": True}


@router.put("/items/{kind}/{item_id}", dependencies=[Depends(require_csrf)])
def edit_item(kind: str, item_id: int, body: ItemUpdate) -> dict:
    _check_kind(kind)
    try:
        with get_conn() as conn:
            update_item(conn, kind, item_id, body.data)
            conn.commit()
            return {"ok": True, "knowledge": refresh_knowledge(conn)}
    except (ValueError, LookupError) as exc:
        raise _http_error(exc)


@router.delete("/items/{kind}/{item_id}", dependencies=[Depends(require_csrf)])
def remove_item(kind: str, item_id: int) -> dict:
    _check_kind(kind)
    try:
        with get_conn() as conn:
            delete_item(conn, kind, item_id)
            conn.commit()
            return {"ok": True, "knowledge": refresh_knowledge(conn)}
    except (ValueError, LookupError) as exc:
        raise _http_error(exc)