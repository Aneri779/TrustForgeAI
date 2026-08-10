"""
Banking module - Pydantic schemas.
"""

from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


class BankingAnalysisRequest(BaseModel):
    """Request schema for banking scam analysis."""
    text: str
    sender_id: Optional[str] = None


class BankingURLAnalysisRequest(BaseModel):
    """Request schema for banking-related URL analysis (fake banking site / phishing link)."""
    url: str
    page_context: Optional[str] = None


class BankingScamAnalysis(BaseModel):
    """Result of banking scam detection analysis."""
    scan_id: str
    is_scam: bool
    confidence: float
    risk_level: str
    scam_type: Optional[str] = None
    evidence: Optional[List[str]] = None
    recommendation: Optional[str] = None
    details: Optional[dict] = None
    analyzed_at: datetime
    # --- Strict ground-level LLM analysis fields ---
    origin: str                              # "Human" or "AI"
    authenticity: str                        # "Real" or "Fake"
    case: str                                # "human-real" | "human-fake" | "ai-real" | "ai-fake"
    classification: str                      # "SPAM" or "HAM"
    threat_category: str
    content_summary: Optional[str] = None    # Descriptive summary (for image inputs)
    intention: Optional[str] = None          # Grounded intention string
    trust_score: float                       # 0-100, higher = more trustworthy
    risk_score: float                        # 0-100, independently evaluated risk
    url_authenticity: Optional[str] = None
