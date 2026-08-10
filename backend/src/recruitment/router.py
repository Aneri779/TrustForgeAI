"""
Recruitment module - FastAPI routes.
Handles recruitment scam detection endpoints.
"""

from fastapi import APIRouter, Depends, UploadFile, File, Form
from typing import Optional
from ..core.auth import get_current_user
from .schemas import RecruitmentAnalysisRequest, RecruitmentScamAnalysis
from .service import analyze_recruitment

router = APIRouter(prefix="/api/recruitment", tags=["Recruitment Scam Detection"])


@router.post("/analyze", response_model=RecruitmentScamAnalysis)
async def analyze_job_details(
    payload: RecruitmentAnalysisRequest,
    current_user: dict = Depends(get_current_user),
):
    """Analyze text-based job description, company details, or offer letter for scam indicators."""
    result = await analyze_recruitment(payload, user_id=current_user.get("user_id"))
    return result


@router.post("/scan", response_model=RecruitmentScamAnalysis)
async def scan_job_assets(
    job_description: Optional[str] = Form(""),
    company_profile: Optional[str] = Form(""),
    requirements: Optional[str] = Form(""),
    offer_letter_text: Optional[str] = Form(""),
    file: Optional[UploadFile] = File(None),
    current_user: dict = Depends(get_current_user),
):
    """Submit a combination of text fields and an optional screenshot image of an offer letter to scan for scams."""
    payload = RecruitmentAnalysisRequest(
        job_description=job_description,
        company_profile=company_profile,
        requirements=requirements,
        offer_letter_text=offer_letter_text
    )
    
    image_bytes = None
    image_filename = None
    if file:
        image_bytes = await file.read()
        image_filename = file.filename
        
    result = await analyze_recruitment(payload, image_bytes, image_filename, user_id=current_user.get("user_id"))
    return result


@router.get("/health")
async def recruitment_health():
    """Health check for recruitment module."""
    return {"status": "ok", "module": "recruitment"}
