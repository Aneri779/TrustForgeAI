"""
Banking module - FastAPI routes.
Handles banking scam detection endpoints.
"""

from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from src.core.auth import get_current_user
from .schemas import BankingAnalysisRequest, BankingURLAnalysisRequest, BankingScamAnalysis
from .service import analyze_banking_message, analyze_banking_image, analyze_banking_url

router = APIRouter(prefix="/api/banking", tags=["Banking Scam Detection"])


@router.post("/analyze", response_model=BankingScamAnalysis)
async def analyze_banking_text(
    payload: BankingAnalysisRequest,
    current_user: dict = Depends(get_current_user),
):
    """Submit banking-related SMS or chat text to analyze for scams.
    Returns 422 with a structured error if the text is not bank-related."""
    result = await analyze_banking_message(
        text=payload.text,
        sender_id=payload.sender_id,
        user_id=current_user.get("user_id")
    )
    return result


@router.post("/analyze-url", response_model=BankingScamAnalysis)
async def analyze_banking_url_endpoint(
    payload: BankingURLAnalysisRequest,
    current_user: dict = Depends(get_current_user),
):
    result = await analyze_banking_url(
        url=payload.url,
        page_context=payload.page_context,
        user_id=current_user.get("user_id")
    )
    return result


@router.post("/analyze-image", response_model=BankingScamAnalysis)
async def analyze_banking_image_endpoint(
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user),
):
    """Upload a banking screenshot (SMS screenshot, fake bank page, QR payment request) to analyze.
    Returns 422 with a structured error if the image is not bank-related."""
    contents = await file.read()
    result = await analyze_banking_image(contents, user_id=current_user.get("user_id"))
    return result


@router.get("/health")
async def banking_health():
    """Health check for banking module."""
    return {"status": "ok", "module": "banking"}
