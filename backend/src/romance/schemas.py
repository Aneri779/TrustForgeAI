"""
Romance module - Pydantic schemas.
"""

from pydantic import BaseModel
from typing import Optional, List, Dict
from datetime import datetime


class RomanceModalityResult(BaseModel):
    """Individual, per-input result for ONE modality (chat text OR profile image)."""
    present: bool
    origin: Optional[str] = None
    authenticity: Optional[str] = None
    case: Optional[str] = None
    is_scam: Optional[bool] = None
    confidence_score: Optional[float] = None
    trust_score: Optional[float] = None
    risk_score: Optional[float] = None
    classification: Optional[str] = None
    risk_level: Optional[str] = None
    threat_category: Optional[str] = None
    intention: Optional[str] = None
    evidence: Optional[List[str]] = None
    recommendation: Optional[str] = None
    content_summary: Optional[str] = None


class RomanceCombinedAnalysis(BaseModel):
    """Result of the combined chat + image Romance Scam Detection pipeline."""
    scan_id: str
    origin: str
    authenticity: str
    case: str
    is_scam: bool
    confidence_score: float
    trust_score: float
    risk_score: float
    classification: str
    risk_level: str
    threat_category: str
    intention: str
    evidence: List[str]
    recommendation: str
    content_summary: Optional[str] = None
    method: str
    analyzed_at: datetime
    chat_result: Optional[RomanceModalityResult] = None
    image_result: Optional[RomanceModalityResult] = None
