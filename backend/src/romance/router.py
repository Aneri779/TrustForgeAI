"""
Romance module - FastAPI routes.
Handles romance scam detection endpoints.
"""

from fastapi import APIRouter, Depends, UploadFile, File, Form
from typing import Optional
from src.core.auth import get_current_user, get_optional_current_user
from .schemas import RomanceCombinedAnalysis
from .service import analyze_romance_combined

router = APIRouter(prefix="/api/romance", tags=["Romance Scam Detection"])


@router.post("/scan", response_model=RomanceCombinedAnalysis)
async def scan_romance_assets(
    chat_text: Optional[str] = Form(""),
    file: Optional[UploadFile] = File(None),
    current_user: dict = Depends(get_optional_current_user),
):
    """
    Combined Romance Scam Detection: submit chat text and/or a profile-photo
    image (no separate bio field). Runs Stage 3 source classification
    (human vs AI, text + image), image tamper detection, and Stage 4
    intention mapping, returning one fused report -- the romance-module
    equivalent of the recruitment module's /scan endpoint. A pasted bio can
    still be analyzed by submitting it as chat_text.
    """
    image_bytes = None
    image_filename = None
    if file:
        image_bytes = await file.read()
        image_filename = file.filename

    result = await analyze_romance_combined(
        chat_text=chat_text or "",
        image_bytes=image_bytes,
        image_filename=image_filename,
        user_id=current_user.get("user_id"))
    return result


@router.get("/health")
async def romance_health():
    """Health check for romance module."""
    return {"status": "ok", "module": "romance"}
