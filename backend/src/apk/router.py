"""
APK module - FastAPI routes.
Handles APK file scanning endpoints.
"""

from fastapi import APIRouter, UploadFile, File, Depends
from src.core.auth import get_current_user
from .schemas import APKScanResult
from .service import analyze_apk

router = APIRouter(prefix="/api/apk", tags=["APK Scanner"])


@router.post("/scan", response_model=APKScanResult)
async def scan_apk_file(
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user),
):
    """Upload an APK file for security scanning."""
    contents = await file.read()
    result = await analyze_apk(contents, file.filename or "unknown.apk", user_id=current_user.get("user_id"))
    return result


@router.get("/health")
async def apk_health():
    """Health check for APK module."""
    return {"status": "ok", "module": "apk"}
