"""
Video module - Pydantic schemas.
"""

from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class VideoAnalysisResult(BaseModel):
    """Result of deepfake video detection analysis."""
    file_id: str
    is_deepfake: bool
    confidence: float
    risk_level: str
    frame_analysis: Optional[list[dict]] = None
    analyzed_at: datetime
    verdict: Optional[str] = None
    source: Optional[str] = None          # "Human" | "AI" (derived view, see model docs)
    authenticity: Optional[str] = None    # "Real" | "Fake" (trained signal)
    trust_score: Optional[float] = None
    risk_score: Optional[float] = None
    evidence: Optional[list[str]] = None
    intention: Optional[str] = None       # grounded in this video's source/authenticity + evidence
    recommendation: Optional[str] = None
    final_decision: Optional[str] = None
    frames_analyzed: Optional[int] = None

