"""
Recruitment module - Pydantic schemas.
"""

from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


class RecruitmentAnalysisRequest(BaseModel):
    """Request schema for recruitment scam analysis."""
    job_description: Optional[str] = ""
    company_profile: Optional[str] = ""
    requirements: Optional[str] = ""
    offer_letter_text: Optional[str] = ""


class RecruitmentScamAnalysis(BaseModel):
    """Result of recruitment scam detection analysis."""
    scan_id: str
    is_scam: bool
    confidence: float
    risk_level: str
    classification: str
    trust_score: float
    risk_score: float
    # --- Strict ground-level LLM analysis fields ---
    origin: str                              # "Human" or "AI"
    authenticity: str                        # "Real" or "Fake"
    case: str                                # "human-real" | "human-fake" | "ai-real" | "ai-fake"
    threat_category: str
    content_summary: Optional[str] = None    # Descriptive summary (for image inputs)
    intention: str                           # Grounded intention string
    evidence: List[str]
    recommendation: str
    details: Optional[dict] = None
    analyzed_at: datetime
