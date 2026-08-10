"""
APK module - Pydantic schemas.
"""

from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class APKScanResult(BaseModel):
    """Result of APK security scan."""
    scan_id: str
    is_malicious: bool
    confidence: float
    risk_level: str
    verdict: Optional[str] = None
    trust_score: Optional[float] = None   # 0-100, fixed 2-decimal, higher = more trustworthy
    risk_score: Optional[float] = None    # 0-100, fixed 2-decimal, = 100 - trust_score
    intention: Optional[str] = None       # grounded in this apk's actual permissions/evidence
    recommendation: Optional[str] = None
    description: Optional[str] = None
    permissions_flagged: Optional[list[str]] = None
    details: Optional[dict] = None
    scanned_at: datetime

