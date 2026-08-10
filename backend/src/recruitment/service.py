"""
Recruitment module - Processing logic.
"""

import os
import tempfile
import logging
import time
from typing import Optional, Any, Tuple
from datetime import datetime, timezone
from fastapi import HTTPException
from ..core.utils import generate_uuid
from ..core.history import log_module_history_bg
from ..core.model_scan import insert_model_scan_history_bg
import hashlib
from .schemas import RecruitmentScamAnalysis, RecruitmentAnalysisRequest
from ..core.llm import analyze_job_description_llm, analyze_offer_letter_llm, analyze_recruitment_image_llm

logger = logging.getLogger(__name__)

def extract_text_from_pdf(file_path: str) -> str:
    """Extract text from a PDF file using pypdf."""
    try:
        import pypdf
        reader = pypdf.PdfReader(file_path)
        text = ""
        for page in reader.pages:
            t = page.extract_text()
            if t:
                text += t + "\n"
        return text.strip()
    except Exception as e:
        logger.error(f"Error extracting text from PDF: {e}")
        return ""

def extract_text_from_docx(file_path: str) -> str:
    """Extract text from a DOCX file using python-docx."""
    try:
        import docx
        doc = docx.Document(file_path)
        text = "\n".join([p.text for p in doc.paragraphs])
        return text.strip()
    except Exception as e:
        logger.error(f"Error extracting text from DOCX: {e}")
        return ""

def process_recruitment_file(
    req: RecruitmentAnalysisRequest, file_bytes: bytes, filename: str
) -> Tuple[RecruitmentAnalysisRequest, str]:
    """
    Saves a file asset to a temp file, extracts text if it is a document (PDF, Word, TXT),
    or returns the temp image path if it is a pixel image.
    """
    ext = os.path.splitext(filename)[1].lower() if filename else ""
    temp_path = ""

    suffix = ext if ext else ".tmp"
    temp_fd, temp_path = tempfile.mkstemp(suffix=suffix)
    try:
        with os.fdopen(temp_fd, "wb") as f:
            f.write(file_bytes)

        if ext == ".pdf":
            extracted_text = extract_text_from_pdf(temp_path)
            if extracted_text:
                req.offer_letter_text = (req.offer_letter_text or "") + "\n" + extracted_text
                req.offer_letter_text = req.offer_letter_text.strip()
            if os.path.exists(temp_path): os.remove(temp_path)
            temp_path = ""
        elif ext in (".docx", ".doc"):
            extracted_text = extract_text_from_docx(temp_path)
            if extracted_text:
                req.offer_letter_text = (req.offer_letter_text or "") + "\n" + extracted_text
                req.offer_letter_text = req.offer_letter_text.strip()
            if os.path.exists(temp_path): os.remove(temp_path)
            temp_path = ""
        elif ext == ".txt":
            try: extracted_text = file_bytes.decode("utf-8", errors="ignore")
            except Exception: extracted_text = ""
            if extracted_text:
                req.offer_letter_text = (req.offer_letter_text or "") + "\n" + extracted_text
                req.offer_letter_text = req.offer_letter_text.strip()
            if os.path.exists(temp_path): os.remove(temp_path)
            temp_path = ""
        elif ext in (".png", ".jpg", ".jpeg", ".webp", ".gif"):
            pass # Keep temp path for OCR
        else:
            if os.path.exists(temp_path): os.remove(temp_path)
            temp_path = ""
    except Exception as e:
        logger.error(f"Error processing recruitment file asset: {e}")
        if temp_path and os.path.exists(temp_path):
            try: os.remove(temp_path)
            except Exception: pass
        temp_path = ""

    return req, temp_path

async def analyze_recruitment(
    payload: RecruitmentAnalysisRequest,
    image_bytes: Optional[bytes] = None,
    image_filename: Optional[str] = None,
    user_id: Optional[str] = None
) -> RecruitmentScamAnalysis:
    from src.trust_engine.engine import check_model_enabled
    await check_model_enabled("recruitment")
    _t0 = time.perf_counter()
    
    req = payload
    temp_path = ""
    if image_bytes and image_filename:
        req, temp_path = process_recruitment_file(req, image_bytes, image_filename)

    from src.core.llm import validate_image_domain_llm
    
    # 1. Image Validation
    if image_bytes:
        try:
            dom_val = validate_image_domain_llm(ocr_text="", target_domain="recruitment", image_bytes=image_bytes)
            if dom_val and str(dom_val.get("is_valid", True)).lower() == "false":
                det_dom = dom_val.get("detected_domain", "other")
                reason = dom_val.get("reason") or f"Content appears to be a {det_dom} document, not recruitment."
                raise HTTPException(
                    status_code=422,
                    detail={
                        "error": True,
                        "field": "image",
                        "message": "Please enter recruitment related image advertisement.",
                        "detail": reason,
                    }
                )
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Domain validation LLM failed for recruitment image: {e}")
            raise HTTPException(
                status_code=422,
                detail={
                    "error": True,
                    "field": "image",
                    "message": "Domain validation failed for the image. Please try again.",
                }
            )

    # 2. Job Description Validation
    if req.job_description and req.job_description.strip():
        dom_val = validate_image_domain_llm(req.job_description.strip(), target_domain="recruitment")
        if dom_val and str(dom_val.get("is_valid", True)).lower() == "false":
            det_dom = dom_val.get("detected_domain", "other")
            reason = dom_val.get("reason") or f"Content appears to be a {det_dom} document, not recruitment."
            raise HTTPException(
                status_code=422,
                detail={
                    "error": True,
                    "field": "job_description",
                    "message": "Please enter recruitment related job description.",
                    "detail": reason,
                }
            )

    # 3. Company Profile Validation
    if req.company_profile and req.company_profile.strip():
        dom_val = validate_image_domain_llm(req.company_profile.strip(), target_domain="recruitment")
        if dom_val and str(dom_val.get("is_valid", True)).lower() == "false":
            det_dom = dom_val.get("detected_domain", "other")
            reason = dom_val.get("reason") or f"Content appears to be a {det_dom} document, not recruitment."
            raise HTTPException(
                status_code=422,
                detail={
                    "error": True,
                    "field": "company_profile",
                    "message": "Please enter recruitment related company profile.",
                    "detail": reason,
                }
            )

    # 4. Requirements Validation
    if req.requirements and req.requirements.strip():
        dom_val = validate_image_domain_llm(req.requirements.strip(), target_domain="recruitment")
        if dom_val and str(dom_val.get("is_valid", True)).lower() == "false":
            det_dom = dom_val.get("detected_domain", "other")
            reason = dom_val.get("reason") or f"Content appears to be a {det_dom} document, not recruitment."
            raise HTTPException(
                status_code=422,
                detail={
                    "error": True,
                    "field": "requirements",
                    "message": "Please enter recruitment related requirements.",
                    "detail": reason,
                }
            )

    # 5. Offer Letter Validation
    if req.offer_letter_text and req.offer_letter_text.strip():
        dom_val = validate_image_domain_llm(req.offer_letter_text.strip(), target_domain="recruitment")
        if dom_val and str(dom_val.get("is_valid", True)).lower() == "false":
            det_dom = dom_val.get("detected_domain", "other")
            reason = dom_val.get("reason") or f"Content appears to be a {det_dom} document, not recruitment."
            raise HTTPException(
                status_code=422,
                detail={
                    "error": True,
                    "field": "offer_letter_text",
                    "message": "Please enter recruitment related offer letter.",
                    "detail": reason,
                }
            )

    # If it's an image
    if temp_path and os.path.exists(temp_path) and image_bytes:
        ocr_text = ""
        try:
            import pytesseract
            from PIL import Image
            img = Image.open(temp_path)
            ocr_text = pytesseract.image_to_string(img)
        except Exception:
            pass
        finally:
            if os.path.exists(temp_path):
                os.remove(temp_path)

        # 3. RECRUITMENT AD IMAGE -> GEMINI
        llm_res = analyze_recruitment_image_llm(ocr_text, image_bytes)
        
    # If Offer Letter is present
    elif req.offer_letter_text and req.offer_letter_text.strip():
        # 2. OFFER LETTER -> GROQ
        llm_res = analyze_offer_letter_llm(req.offer_letter_text, req.company_profile or "")
        
    # If Job Description is present
    elif req.job_description and req.job_description.strip():
        # 1. JOB DESCRIPTION -> GROQ
        llm_res = analyze_job_description_llm(req.job_description, req.company_profile or "", req.requirements or "")
        
    else:
        raise HTTPException(status_code=400, detail="No recruitment content provided for analysis.")

    if not llm_res:
        raise HTTPException(status_code=500, detail="Failed to get analysis from AI model.")

    scan_id = generate_uuid()
    
    # Extract strict fields
    is_scam = llm_res.get("is_scam", False)
    confidence = float(llm_res.get("confidence_score", 0.8))
    trust_score = float(llm_res.get("trust_score", 50.0))
    risk_score = 100.0 - trust_score
    classification = llm_res.get("classification", "REAL")
    risk_level = llm_res.get("risk_level", "low")
    origin = llm_res.get("origin", "Unknown")
    authenticity = llm_res.get("authenticity", "Unknown")
    case = llm_res.get("case", "unknown")
    threat_category = llm_res.get("threat_category", "Unknown")
    content_summary = llm_res.get("content_summary")
    intention = llm_res.get("intention", "Unknown")
    evidence = llm_res.get("evidence", [])
    recommendation = llm_res.get("recommendation", "Exercise caution.")

    combined_text = f"{req.job_description or ''} {req.offer_letter_text or ''}".strip()
    
    log_module_history_bg(
        module="recruitment",
        report_id=scan_id,
        user_id=user_id,
        input_ref=hashlib.md5(combined_text.encode('utf-8')).hexdigest()[:16] if combined_text else "image_input",
        ml_model_result=llm_res,
        llm_result=llm_res,
        llm_provider_used="Groq" if not image_bytes else "Gemini",
        llm_model_name="llama3-70b" if not image_bytes else "gemini-1.5-pro",
        final_trust_score=trust_score,
        risk_level=risk_level,
        classification=classification
    )

    insert_model_scan_history_bg(
        user_id=user_id,
        module="recruitment",
        model_name="recruitment_scam_detector_v1",
        input_ref=hashlib.md5(combined_text.encode('utf-8')).hexdigest()[:16] if combined_text else "image_input",
        trust_score=trust_score,
        confidence=confidence,
        risk_level=risk_level,
        classification=classification,
        runtime_ms=int((time.perf_counter() - _t0) * 1000),
    )

    return RecruitmentScamAnalysis(
        scan_id=scan_id,
        is_scam=is_scam,
        confidence=confidence,
        risk_level=risk_level,
        classification=classification,
        trust_score=trust_score,
        risk_score=risk_score,
        origin=origin,
        authenticity=authenticity,
        case=case,
        threat_category=threat_category,
        content_summary=content_summary,
        intention=intention,
        evidence=evidence,
        recommendation=recommendation,
        details={"raw_llm_response": llm_res},
        analyzed_at=datetime.now(timezone.utc)
    )

async def predict_normalized(payload: Any, image_bytes: Optional[bytes] = None, image_filename: Optional[str] = None):
    """Normalized wrapper for the global Trust Engine to tap into this module."""
    from src.trust_engine.schemas import ModelPrediction
    
    req = None
    if isinstance(payload, bytes):
        req = RecruitmentAnalysisRequest()
        image_bytes = payload
    elif isinstance(payload, RecruitmentAnalysisRequest):
        req = payload
    elif isinstance(payload, str):
        req = RecruitmentAnalysisRequest(job_description=payload)
    elif isinstance(payload, dict):
        req = RecruitmentAnalysisRequest(**payload)
    elif hasattr(payload, "job_description"):
        req = payload
    else:
        req = RecruitmentAnalysisRequest(job_description=str(payload))

    try:
        analysis = await analyze_recruitment(req, image_bytes, image_filename)
        
        # Build input_type reflecting what was actually scanned
        provided_parts = []
        if req.job_description and str(req.job_description).strip() and str(req.job_description).strip() != "None": provided_parts.append("job_description")
        if req.offer_letter_text and str(req.offer_letter_text).strip() and str(req.offer_letter_text).strip() != "None": provided_parts.append("offer_letter")
        if image_bytes: provided_parts.append("image_advertisement")
        input_type = "_and_".join(provided_parts) if provided_parts else "unknown"

        return ModelPrediction(
            model_name="Recruitment Scam Detector (LLM Ground Truth)",
            is_threat=analysis.is_scam,
            confidence=analysis.confidence,
            evidence=analysis.evidence,
            method="LLM Zero-Shot Reasoning",
            raw_scores={"trust_score": analysis.trust_score},
            classification={
                "input_type": input_type,
                "content_by": analysis.origin,
                "authenticity": analysis.classification,
                "case": analysis.case,
                "intention": analysis.intention,
                "recommendation": analysis.recommendation,
                "trust_score": analysis.trust_score,
                "risk_score": analysis.risk_score,
            },
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in recruitment predict_normalized: {e}")
        return ModelPrediction(
            model_name="Recruitment Scam Detector",
            is_threat=False,
            confidence=0.5,
            evidence=[],
            method="Error Fallback",
            raw_scores={"trust_score": 50.0},
            classification={}
        )
