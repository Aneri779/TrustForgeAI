"""
Voice module - Processing logic.
Core business logic for voice clone detection.
"""

import os
import tempfile
import time
import asyncio
from datetime import datetime, timezone
from fastapi import HTTPException
from ..core.utils import generate_uuid, compute_file_hash
from ..core.history import log_module_history_bg
from ..core.model_scan import insert_model_scan_history_bg
import hashlib
from .schemas import VoiceAnalysisResult, VoiceScamAnalysisResult
from .voice_clone_detection import predict_audio, predict_voice_scam

# ---------------------------------------------------------------------------
# File-type validation (audio only)
# ---------------------------------------------------------------------------
_ALLOWED_AUDIO_EXTENSIONS = {".mp3", ".wav", ".ogg", ".m4a", ".flac", ".aac", ".opus", ".wma"}

# Magic-byte signatures for common audio formats
_AUDIO_MAGIC = [
    b"ID3",               # MP3 with ID3 tag
    b"\xff\xfb",          # MP3 frame header (MPEG1, Layer3, 192kbps)
    b"\xff\xf3",          # MP3 frame header variant
    b"\xff\xf2",          # MP3 frame header variant
    b"RIFF",             # WAV container
    b"OggS",             # OGG container
    b"fLaC",             # FLAC
    b"\x4d\x34\x61",     # M4A/AAC
    b"\x00\x00\x00",     # M4A (4-byte box length prefix — relax check)
]


def _validate_audio_file(filename: str, file_bytes: bytes) -> None:
    """Raise HTTPException(400) if the upload is not a recognised audio file."""
    ext = os.path.splitext(filename)[1].lower() if filename else ""
    if ext and ext not in _ALLOWED_AUDIO_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail={
                "error": True,
                "field": "audio",
                "message": "Please upload a voice/audio file only.",
                "supported": list(_ALLOWED_AUDIO_EXTENSIONS),
            }
        )
    # For files without a clear audio extension, check magic bytes
    if ext not in _ALLOWED_AUDIO_EXTENSIONS and file_bytes:
        header = file_bytes[:8]
        if not any(header.startswith(sig) for sig in _AUDIO_MAGIC):
            raise HTTPException(
                status_code=400,
                detail={
                    "error": True,
                    "field": "audio",
                    "message": "Please upload a voice/audio file only.",
                }
            )


async def analyze_voice(file_bytes: bytes, filename: str, user_id: str = None) -> VoiceAnalysisResult:
    from src.trust_engine.engine import check_model_enabled
    await check_model_enabled("voice")
    # --- Audio file-type validation (before any expensive processing) ---
    _validate_audio_file(filename, file_bytes)
    _t0 = time.perf_counter()
    """
    Analyze audio file for voice cloning indicators.
    Saves bytes to temporary file, runs deepfake voice analysis, and maps the output.
    """
    file_id = generate_uuid()
    
    # Save the audio bytes to a temp file
    suffix = os.path.splitext(filename)[1] if filename else ".wav"
    if not suffix:
        suffix = ".wav"

    temp_fd, temp_path = tempfile.mkstemp(suffix=suffix)
    try:
        with os.fdopen(temp_fd, "wb") as f:
            f.write(file_bytes)
            
        # Voice Relevance Check: Verify the audio actually contains speech
        from .voice_clone_detection import extract_simple_features
        feats = extract_simple_features(temp_path)
        if feats:
            silence = feats.get("silence_ratio", 0.0)
            pitch = feats.get("estimated_pitch_hz", 0.0)
            if silence >= 0.95 or pitch == 0.0:
                raise HTTPException(
                    status_code=422,
                    detail={
                        "error": True,
                        "field": "audio",
                        "message": "Please upload a voice recording. No speech detected."
                    }
                )
        
        # Analyze using voice clone detection engine
        analysis = predict_audio(temp_path)
    finally:
        # Clean up temp file safely
        if os.path.exists(temp_path):
            try:
                os.remove(temp_path)
            except Exception:
                pass

    is_cloned = (analysis.get("description") == "fake")
    confidence_pct = analysis.get("confidence", 0.0)
    trust_score_val = round((1.0 - confidence_pct / 100.0) * 100.0 if is_cloned else confidence_pct, 2)
    classification_str = "fake" if is_cloned else "real"

    # Determine risk level based on classification and confidence
    if is_cloned:
        risk_level = "critical" if confidence_pct >= 85 else "high"
    else:
        risk_level = "low"

    log_module_history_bg(
        module="voice",
        report_id=file_id,
        user_id=user_id,
        input_ref=filename or "audio_upload",
        ml_model_result={"is_cloned": is_cloned, "confidence": confidence_pct},
        llm_result=None,
        llm_provider_used=None,
        llm_model_name=None,
        final_trust_score=trust_score_val,
        risk_level=risk_level,
        classification=classification_str
    )
    insert_model_scan_history_bg(
        user_id=user_id,
        module="voice",
        model_name="voice_clone_detector_v1",
        input_ref=filename or "audio_upload",
        trust_score=trust_score_val,
        confidence=confidence_pct / 100.0,
        risk_level=risk_level,
        classification=classification_str,
        runtime_ms=int((time.perf_counter() - _t0) * 1000),
    )

    return VoiceAnalysisResult(
        file_id=file_id,
        is_cloned=is_cloned,
        confidence=confidence_pct / 100.0,
        risk_level=risk_level,
        verdict=analysis.get("verdict"),
        recommendation=analysis.get("recommendation"),
        details={
            "filename": filename,
            "hash": compute_file_hash(file_bytes),
            "analysis_method": analysis.get("method")
        },
        analyzed_at=datetime.now(timezone.utc)
    )


async def analyze_voice_scam(file_bytes: bytes, filename: str, user_id: str = None) -> VoiceScamAnalysisResult:
    from src.trust_engine.engine import check_model_enabled
    await check_model_enabled("voice")
    # --- Audio file-type validation (before any expensive processing) ---
    _validate_audio_file(filename, file_bytes)
    _t0 = time.perf_counter()
    """
    Full Voice Scam Detection: runs the AI-vs-Human origin model AND the
    genuine-vs-cloned model, combines them into the 2x2 verdict
    (voice_by x voice_authenticity) with intention, recommendation, and a
    blended trust score.
    """
    file_id = generate_uuid()
    suffix = os.path.splitext(filename)[1] if filename else ".wav"
    if not suffix:
        suffix = ".wav"

    temp_fd, temp_path = tempfile.mkstemp(suffix=suffix)
    try:
        with os.fdopen(temp_fd, "wb") as f:
            f.write(file_bytes)
        result = predict_voice_scam(temp_path)
    finally:
        if os.path.exists(temp_path):
            try:
                os.remove(temp_path)
            except Exception:
                pass

    trust_score = result.get("trust_score")
    if isinstance(trust_score, (int, float)):
        trust_score = round(float(trust_score), 2)
    risk_score = round(100.0 - trust_score, 2) if isinstance(trust_score, (int, float)) else None

    voice_auth = result.get("voice_authenticity", "unknown")
    voice_by = result.get("voice_by", "Unknown")
    is_fake = str(voice_auth).lower() == "fake" or str(voice_by).lower() == "ai"
    scam_risk_level = "high" if is_fake else "low"
    confidence_val = result.get("origin_confidence") or result.get("confidence") or 0.0
    if isinstance(confidence_val, (int, float)) and confidence_val > 1.0:
        confidence_val = confidence_val / 100.0
    classification_str = f"{voice_by.lower()}_{voice_auth.lower()}"

    if user_id:
        log_module_history_bg(
            module="voice",
            report_id=file_id,
            user_id=user_id,
            input_ref=filename or "audio_upload",
            ml_model_result={"voice_by": voice_by, "voice_authenticity": voice_auth},
            llm_result=None,
            llm_provider_used=None,
            llm_model_name=None,
            final_trust_score=trust_score or 0.0,
            risk_level=scam_risk_level,
            classification=classification_str
        )
        insert_model_scan_history_bg(
            user_id=user_id,
            module="voice",
            model_name="voice_scam_detector_v1",
            input_ref=filename or "audio_upload",
            trust_score=trust_score or 0.0,
            confidence=float(confidence_val),
            risk_level=scam_risk_level,
            classification=classification_str,
            runtime_ms=int((time.perf_counter() - _t0) * 1000),
        )

    return VoiceScamAnalysisResult(
        file_id=file_id,
        voice_by=result.get("voice_by", "Unknown"),
        voice_authenticity=result.get("voice_authenticity", "unknown"),
        verdict=result.get("verdict"),
        intention=result.get("intention"),
        recommendation=result.get("recommendation"),
        trust_score=trust_score,
        risk_score=risk_score,
        origin_confidence=result.get("origin_confidence") or result.get("confidence"),
        clone_confidence=result.get("clone_confidence"),
        model_used=result.get("model_used"),
        error=result.get("error"),
        details={
            "filename": filename,
            "hash": compute_file_hash(file_bytes),
        },
        analyzed_at=datetime.now(timezone.utc),
        review_flag=result.get("review_flag"),
        review_note=result.get("review_note"),
        confidence_margin=result.get("confidence_margin"),
    )


async def predict_normalized(file_bytes: bytes, filename: str):
    """
    Normalized wrapper for the Trust Engine.

    BUGFIX: previously called predict_audio() (2-class clone-only detector)
    and discarded everything except is_threat/confidence. The Voice Scam
    module is trained as a 4-class model (voice_by: Human/AI x
    voice_authenticity: Real/Fake) with intention + recommendation +
    trust_score already computed by predict_voice_scam(). Now routes
    through the same rich analyzer /api/voice/scam uses, and carries the
    full classification dict through instead of dropping it.
    """
    from src.trust_engine.schemas import ModelPrediction

    suffix = os.path.splitext(filename)[1] if filename else ".wav"
    if not suffix:
        suffix = ".wav"

    temp_fd, temp_path = tempfile.mkstemp(suffix=suffix)
    try:
        with os.fdopen(temp_fd, "wb") as f:
            f.write(file_bytes)
        result = predict_voice_scam(temp_path)
    finally:
        if os.path.exists(temp_path):
            try:
                os.remove(temp_path)
            except Exception:
                pass

    voice_by = result.get("voice_by", "Unknown")
    voice_authenticity = result.get("voice_authenticity", "unknown")
    is_threat = str(voice_authenticity).lower() == "fake" or str(voice_by).lower() == "ai"
    trust_score = result.get("trust_score")
    confidence = result.get("origin_confidence") or result.get("confidence") or 0.0
    confidence = float(confidence)
    if confidence > 1.0:
        confidence = confidence / 100.0

    # BUGFIX: the model's own class-probability margin (review_flag/
    # review_note) was already computed in predict_voice_scam() but
    # silently discarded here, meaning a genuinely low-confidence,
    # close-to-50/50 call (e.g. between "human_real" and "ai_real") was
    # reported with the same confident wording as a decisive call. When
    # the model itself flags this as too close to call, treat it as
    # worth flagging and pull the trust score down instead of trusting a
    # low-margin "safe" top-1 pick at face value.
    review_flag = result.get("review_flag")
    review_note = result.get("review_note")
    top2_class = result.get("top2_class")

    if review_flag == "review_recommended":
        is_threat = True
        if isinstance(trust_score, (int, float)):
            trust_score = min(trust_score, 50.0)

    # Ensure trust_score is always a fixed 2-decimal float here too, even
    # though _trust_score() already rounds -- this is the single point
    # every caller of this wrapper reads from, so it's the right place to
    # guarantee the format regardless of any future upstream change.
    if isinstance(trust_score, (int, float)):
        trust_score = round(float(trust_score), 2)
    risk_score = round(100.0 - trust_score, 2) if isinstance(trust_score, (int, float)) else None

    evidence = result.get("evidence") or [f"Voice classified as {voice_by} origin, {voice_authenticity} authenticity."]
    if review_note:
        evidence = evidence + [review_note]

    return ModelPrediction(
        model_name="Voice Scam Detector",
        is_threat=is_threat,
        confidence=confidence,
        evidence=evidence,
        method=result.get("model_used", "4-class Voice Scam Classifier"),
        raw_scores={"trust_score": trust_score, "clone_confidence": result.get("clone_confidence")},
        classification={
            "voice_by": voice_by,
            "voice_authenticity": voice_authenticity,
            "verdict": result.get("verdict"),
            "intention": result.get("intention"),
            "recommendation": result.get("recommendation"),
            "trust_score": trust_score,
            "risk_score": risk_score,
            "review_flag": review_flag,
            "review_note": review_note,
            "top2_class": top2_class,
        },
    )

