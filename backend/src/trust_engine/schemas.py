from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime

class ModelPrediction(BaseModel):
    """Normalized output from an individual detection model/service."""
    model_name: str
    is_threat: bool
    confidence: float  # 0.0 to 1.0
    evidence: List[str]
    method: str
    raw_scores: Optional[Dict[str, Any]] = None
    # Domain-specific classification labels the underlying model already
    # computes (e.g. voice: {"voice_by": "AI", "voice_authenticity": "Fake",
    # "intention": "...", "recommendation": "...", "trust_score": 12.0}).
    # Carried through untouched so the API/frontend can show the exact
    # labels each module's trained model produced, instead of only the
    # generic is_threat/confidence booleans.
    classification: Optional[Dict[str, Any]] = None


class TrustEngineReport(BaseModel):
    """Unified security report computed by the Trust Engine."""
    report_id: str
    input_type: str  # "voice", "video", "banking", "romance", "recruitment", "apk"
    verdict: str  # "SAFE", "SUSPICIOUS", "DANGEROUS"
    trust_score: float  # 0.0 to 100.0
    risk_score: float  # 0.0 to 100.0
    confidence: float  # 0.0 to 1.0 (calibrated)
    evidence: List[str]
    recommendation: str
    model_results: Dict[str, ModelPrediction]
    pipeline_timeline: List[Dict[str, Any]]
    final_decision: str
    # Flattened copy of the primary model's classification dict, so the
    # frontend can read report.classification directly without digging
    # into model_results[modality].classification.
    classification: Optional[Dict[str, Any]] = None
    intention: Optional[str] = None
    details: Optional[Dict[str, Any]] = None

    analyzed_at: datetime
    user_id: Optional[str] = None
    user_email: Optional[str] = None

class TrustEngineTextRequest(BaseModel):
    """Request payload for text-based checks.

    input_kind tells the recruitment pipeline which specific field the
    frontend's `text` actually is (which tab the user was on: Job
    Description / Offer Letter / Email / Company Website), so it lands in
    the matching RecruitmentAnalysisRequest field instead of always being
    stuffed into job_description regardless of source. Ignored by the
    banking/romance branches, which only ever use a single `text` field.
    """
    text: str
    input_kind: Optional[str] = None  # "job_description" | "offer_letter_text" | "company_profile" | "requirements" | "email"
    job_title: Optional[str] = None
    company_profile: Optional[str] = None
    requirements: Optional[str] = None
