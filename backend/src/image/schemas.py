"""
Image module - Pydantic schemas.
"""

from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class ImageAnalysisResult(BaseModel):
    """Result of image security analysis."""
    scan_id: str
    is_manipulated: bool
    confidence: float
    risk_level: str
    manipulation_type: Optional[str] = None
    details: Optional[dict] = None
    analyzed_at: datetime
