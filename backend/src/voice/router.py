"""
Voice module - FastAPI routes.
Handles audio upload and voice clone detection endpoints.
"""

from fastapi import APIRouter, UploadFile, File, Depends
from .schemas import AudioUploadResponse, VoiceAnalysisResult, VoiceScamAnalysisResult
from .service import analyze_voice, analyze_voice_scam
from ..core.auth import get_current_user

router = APIRouter(prefix="/api/voice", tags=["Voice Clone Detection"])


@router.post("/analyze", response_model=VoiceAnalysisResult)
async def analyze_audio(
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user),
):
    """Upload an audio file for voice clone detection analysis."""
    contents = await file.read()
    result = await analyze_voice(contents, file.filename or "upload.wav", user_id=current_user.get("user_id"))
    return result


@router.post("/scam-detect", response_model=VoiceScamAnalysisResult)
async def analyze_voice_scam_endpoint(
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user),
):
    """
    Upload an audio file for full Voice Scam Detection: returns
    voice_by (Human/AI), voice_authenticity (real/fake), intention,
    recommendation, and trust_score -- the "Start New Analysis" endpoint.
    """
    contents = await file.read()
    result = await analyze_voice_scam(contents, file.filename or "upload.wav", user_id=current_user.get("user_id"))
    return result


@router.get("/health")
async def voice_health():
    """Health check for voice module."""
    return {"status": "ok", "module": "voice"}
