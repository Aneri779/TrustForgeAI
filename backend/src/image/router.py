"""
Image module - FastAPI routes.
Handles image security pipeline endpoints.
"""

from fastapi import APIRouter, UploadFile, File, Depends
from ..core.auth import get_current_user
from .schemas import ImageAnalysisResult
from .service import analyze_image_security

router = APIRouter(prefix="/api/image", tags=["Image Security Pipeline"])


@router.post("/analyze", response_model=ImageAnalysisResult)
async def analyze_image(
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user),
):
    """Upload an image for security analysis: tamper check (ELA), AI-vs-human
    source check (FFT residual), and banking-scam intent overlay (OCR/QR)."""
    contents = await file.read()
    result = await analyze_image_security(contents, filename=file.filename)
    return result


@router.get("/health")
async def image_health():
    """Health check for image module."""
    return {"status": "ok", "module": "image"}
