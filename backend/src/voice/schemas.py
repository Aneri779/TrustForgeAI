"""
Voice module - Pydantic schemas.
Defines request/response models for voice endpoints.
"""

from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class AudioUploadResponse(BaseModel):
    """Response after uploading audio."""
    file_id: str
    filename: str
    size_bytes: int
    uploaded_at: datetime


class VoiceAnalysisResult(BaseModel):
    """Result of voice clone detection analysis."""
    file_id: str
    is_cloned: bool
    confidence: float
    risk_level: str  # "low", "medium", "high", "critical"
    verdict: Optional[str] = None
    recommendation: Optional[str] = None
    details: Optional[dict] = None
    analyzed_at: datetime


class VoiceScamAnalysisResult(BaseModel):
    """
    Result of the combined Voice Scam Detection analysis (2x2 matrix):
    voice_by (Human/AI) x voice_authenticity (real/fake), plus intention,
    recommendation, and a blended trust score.
    """
    file_id: str
    voice_by: str                 # "Human" | "AI" (only "Unknown" if audio couldn't be decoded -- see `error`)
    voice_authenticity: str       # "real" | "fake" (only "unknown" if audio couldn't be decoded -- see `error`)
    verdict: Optional[str] = None
    intention: Optional[str] = None
    recommendation: Optional[str] = None
    trust_score: Optional[float] = None   # 0-100, fixed 2-decimal, higher = more trustworthy
    risk_score: Optional[float] = None    # 0-100, fixed 2-decimal, = 100 - trust_score
    origin_confidence: Optional[float] = None
    clone_confidence: Optional[float] = None
    model_used: Optional[str] = None
    error: Optional[str] = None
    details: Optional[dict] = None
    analyzed_at: datetime
    # Surfaces the model's own class-probability margin so a low-confidence
    # top-1 pick isn't silently reported as a crisp, trustworthy verdict.
    review_flag: Optional[str] = None
    review_note: Optional[str] = None
    confidence_margin: Optional[float] = None

