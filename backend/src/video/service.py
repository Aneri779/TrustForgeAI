"""
Video module - Processing logic.
Core business logic for deepfake video detection.
"""

import os
import tempfile
import time
import asyncio
try:
    import torch
except ImportError:
    torch = None
from datetime import datetime, timezone
from fastapi import HTTPException
from src.core.utils import generate_uuid
from src.core.history import log_module_history_bg
from src.core.model_scan import insert_model_scan_history_bg
import hashlib
from .schemas import VideoAnalysisResult
from .video_analysis import load_model, generate_report

# ---------------------------------------------------------------------------
# File-type validation (video only)
# ---------------------------------------------------------------------------
_ALLOWED_VIDEO_EXTENSIONS = {".mp4", ".mov", ".avi", ".mkv", ".webm", ".flv", ".wmv", ".m4v"}

# Magic-byte signatures for common video containers
_VIDEO_MAGIC = [
    # MP4 / MOV / M4V — 4-byte size prefix then 'ftyp' or 'mdat'
    b"\x00\x00\x00",     # ISO base media (varies in 1st 4 bytes)
    b"ftyp",             # MP4/MOV ftyp box at offset 4
    b"moov",
    b"mdat",
    b"\x1a\x45\xdf\xa3",  # EBML header (MKV/WebM)
    b"RIFF",              # AVI
    b"FLV",               # Flash Video
]


def _validate_video_file(filename: str, file_bytes: bytes) -> None:
    """Raise HTTPException(400) if the upload is not a recognised video file."""
    ext = os.path.splitext(filename)[1].lower() if filename else ""
    if ext and ext not in _ALLOWED_VIDEO_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail={
                "error": True,
                "field": "video",
                "message": "Please upload a video file only.",
                "supported": list(_ALLOWED_VIDEO_EXTENSIONS),
            }
        )
    # Secondary magic-byte check for unknown extensions
    if ext not in _ALLOWED_VIDEO_EXTENSIONS and file_bytes:
        header = file_bytes[:12]
        is_mp4 = header[4:8] in (b"ftyp", b"mdat", b"moov", b"free") if len(header) >= 8 else False
        other_video = any(header.startswith(sig) for sig in _VIDEO_MAGIC)
        if not is_mp4 and not other_video:
            raise HTTPException(
                status_code=400,
                detail={
                    "error": True,
                    "field": "video",
                    "message": "Please upload a video file only.",
                }
            )

# Initialize model lazily/safely on startup if checkpoint is found
device = "cuda" if (torch is not None and torch.cuda.is_available()) else "cpu"
model_path = os.path.join(os.path.dirname(__file__), "best_model.pt")
model = None

if os.path.exists(model_path):
    model = load_model(model_path, device)


async def analyze_video(file_bytes: bytes, filename: str, user_id: str = None) -> VideoAnalysisResult:
    from src.trust_engine.engine import check_model_enabled
    await check_model_enabled("video")
    # --- Video file-type validation (before any expensive processing) ---
    _validate_video_file(filename, file_bytes)
    _t0 = time.perf_counter()
    """
    Analyze video file for deepfake indicators.
    Saves bytes to temporary file, runs deepfake detection, and parses the report.
    """
    file_id = generate_uuid()
    
    # Save the uploaded video bytes to a temp file
    suffix = os.path.splitext(filename)[1] if filename else ".mp4"
    if not suffix:
        suffix = ".mp4"
        
    temp_fd, temp_path = tempfile.mkstemp(suffix=suffix)
    try:
        with os.fdopen(temp_fd, "wb") as f:
            f.write(file_bytes)
        # Analyze using our video_analysis engine
        report = generate_report(model, temp_path, device, is_url=False)
        
        # Enforce video relevance: if no faces/frames could be extracted, it's not a valid deepfake target
        if report.get("error"):
            raise HTTPException(
                status_code=422,
                detail={
                    "error": True,
                    "field": "video",
                    "message": "Please upload a video containing a person/face."
                }
            )
    finally:
        # Clean up temp file safely
        if os.path.exists(temp_path):
            try:
                os.remove(temp_path)
            except Exception:
                pass

    if "error" in report:
        # Return negative result with error/empty details if failed to detect frames/faces

        if user_id:
            log_module_history_bg(
                module="video",
                report_id=file_id,
                user_id=user_id,
                input_ref=filename or "video_upload",
                ml_model_result={"error": report["error"]},
                llm_result=None,
                llm_provider_used=None,
                llm_model_name=None,
                final_trust_score=0.0,
                risk_level="unknown",
                classification="error"
            )
            insert_model_scan_history_bg(
                user_id=user_id,
                module="video",
                model_name="video_deepfake_detector_v1",
                input_ref=filename or "video_upload",
                trust_score=0.0,
                confidence=0.0,
                risk_level="unknown",
                classification="error",
                status="error",
                error_message=report["error"],
                runtime_ms=int((time.perf_counter() - _t0) * 1000),
            )
    
        return VideoAnalysisResult(
            file_id=file_id,
            is_deepfake=False,
            confidence=0.0,
            risk_level="unknown",
            frame_analysis=[],
            analyzed_at=datetime.now(timezone.utc),
            verdict="Error",
            recommendation=report["error"],
            final_decision="Inconclusive analysis"
        )

    # Determine risk level based on risk score
    risk_score = report.get("risk_score", 0)
    if risk_score >= 75:
        risk_level = "high"
    elif risk_score > 50:
        risk_level = "medium"
    else:
        risk_level = "low"

    
    trust_score_v = report.get("trust_score", 0.0) or 0.0
    confidence_v = report.get("confidence_pct", 0.0) / 100.0
    is_deepfake_v = report.get("ai_generated", False)
    class_v = "deepfake" if is_deepfake_v else "authentic"
    log_module_history_bg(
        module="video",
        report_id=file_id,
        user_id=user_id,
        input_ref=filename or "video_upload",
        ml_model_result={"ai_generated": is_deepfake_v, "confidence_pct": report.get("confidence_pct")},
        llm_result=None,
        llm_provider_used=None,
        llm_model_name=None,
        final_trust_score=trust_score_v,
        risk_level=risk_level,
        classification=class_v
    )
    insert_model_scan_history_bg(
        user_id=user_id,
        module="video",
        model_name="video_deepfake_detector_v1",
        input_ref=filename or "video_upload",
        trust_score=trust_score_v,
        confidence=confidence_v,
        risk_level=risk_level,
        classification=class_v,
        runtime_ms=int((time.perf_counter() - _t0) * 1000),
    )

    return VideoAnalysisResult(
        file_id=file_id,
        is_deepfake=report.get("ai_generated", False),
        confidence=report.get("confidence_pct", 0.0) / 100.0,
        risk_level=risk_level,
        frame_analysis=[],
        analyzed_at=datetime.now(timezone.utc),
        verdict=report.get("verdict"),
        source=report.get("source"),
        authenticity=report.get("authenticity"),
        trust_score=report.get("trust_score"),
        risk_score=report.get("risk_score"),
        evidence=report.get("evidence"),
        intention=report.get("intention"),
        recommendation=report.get("recommendation"),
        final_decision=report.get("final_decision"),
        frames_analyzed=report.get("frames_analyzed")
    )


async def predict_normalized(file_bytes: bytes, filename: str):
    """Normalized wrapper for the Trust Engine."""
    # --- Video file-type validation ---
    _validate_video_file(filename, file_bytes)
    from src.trust_engine.schemas import ModelPrediction
    
    suffix = os.path.splitext(filename)[1] if filename else ".mp4"
    if not suffix:
        suffix = ".mp4"

    temp_fd, temp_path = tempfile.mkstemp(suffix=suffix)
    try:
        with os.fdopen(temp_fd, "wb") as f:
            f.write(file_bytes)
        report = generate_report(model, temp_path, device, is_url=False)
    finally:
        if os.path.exists(temp_path):
            try:
                os.remove(temp_path)
            except Exception:
                pass

    if "error" in report:
        return ModelPrediction(
            model_name="Video Deepfake Detector",
            is_threat=False,
            confidence=0.0,
            evidence=[report["error"]],
            method="error",
            raw_scores={"error": report["error"]}
        )

    is_deepfake = report.get("ai_generated", False)
    confidence = report.get("confidence_pct", 0.0) / 100.0
    evidence = report.get("evidence", [])

    # BUGFIX: previously dropped source (Human/AI), authenticity (Real/Fake),
    # trust_score, risk_score and recommendation that generate_report()
    # already computes -- these are exactly the fields the video scam
    # report needs to show. Now carried through via classification.
    return ModelPrediction(
        model_name="Video Deepfake Detector",
        is_threat=is_deepfake,
        confidence=confidence,
        evidence=evidence,
        method="CNN Deepfake Model / Heuristics",
        raw_scores={"risk_score": report.get("risk_score", 0.0)},
        classification={
            "video_by": report.get("source"),           # "Human" | "AI"
            "video_authenticity": report.get("authenticity"),  # "Real" | "Fake"
            "verdict": report.get("verdict"),
            "intention": report.get("intention"),
            "recommendation": report.get("recommendation"),
            "trust_score": report.get("trust_score"),
            "risk_score": report.get("risk_score"),
            "frames_analyzed": report.get("frames_analyzed"),
        },
    )

