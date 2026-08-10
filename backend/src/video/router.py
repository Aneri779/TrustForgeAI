"""
Video module - FastAPI routes.
Handles video upload and deepfake detection endpoints.
"""

from fastapi import APIRouter, UploadFile, File, Depends
from .schemas import VideoAnalysisResult
from .service import analyze_video
from src.core.auth import get_current_user

router = APIRouter(prefix="/api/video", tags=["Video Deepfake Detection"])


@router.post("/analyze", response_model=VideoAnalysisResult)
async def analyze_video_file(
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user),
):
    """Upload a video file for deepfake detection analysis."""
    contents = await file.read()
    result = await analyze_video(contents, file.filename or "upload.mp4", user_id=current_user.get("user_id"))
    return result


@router.get("/health")
async def video_health():
    """Health check for video module."""
    return {"status": "ok", "module": "video"}
