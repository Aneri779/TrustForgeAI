"""
Romance module - Processing logic.
"""

import os
import logging
import tempfile
import time
from datetime import datetime, timezone
from typing import Optional, Any
from fastapi import HTTPException
from src.core.utils import generate_uuid
from src.core.history import log_module_history_bg
from src.core.model_scan import insert_model_scan_history_bg
import hashlib
from .schemas import RomanceCombinedAnalysis, RomanceModalityResult
from src.core.llm import analyze_romance_chatlog_llm, analyze_romance_profile_image_llm

logger = logging.getLogger(__name__)

async def analyze_romance_combined(
    chat_text: str = "",
    image_bytes: Optional[bytes] = None,
    image_filename: Optional[str] = None,
    user_id: str = None) -> RomanceCombinedAnalysis:
    """
    Combined Romance Scam Detection purely via LLMs.
    """
    from src.trust_engine.engine import check_model_enabled
    await check_model_enabled("romance")
    _t0 = time.perf_counter()

    from src.core.llm import validate_image_domain_llm

    # --- Relevance pre-checks (Strict Per-Field Domain Validation) ---
    if chat_text and chat_text.strip():
        dom_val = validate_image_domain_llm(chat_text.strip(), target_domain="romance")
        if dom_val and str(dom_val.get("is_valid", True)).lower() == "false":
            det_dom = dom_val.get("detected_domain", "other")
            reason = dom_val.get("reason") or f"Content appears to be a {det_dom} document, not romance."
            raise HTTPException(
                status_code=422,
                detail={
                    "error": True,
                    "field": "chat_text",
                    "message": f"The submitted chat log does not appear to be romance-related. Detected domain: {det_dom}.",
                    "detail": reason,
                }
            )

    if image_bytes:
        try:
            dom_val = validate_image_domain_llm(ocr_text="", target_domain="romance", image_bytes=image_bytes)
            if not dom_val:
                raise ValueError("Domain validation engine returned no response.")
            if dom_val and str(dom_val.get("is_valid", True)).lower() == "false":
                det_dom = dom_val.get("detected_domain", "other")
                reason = dom_val.get("reason") or f"Content appears to be a {det_dom} document, not romance."
                raise HTTPException(
                    status_code=422,
                    detail={
                        "error": True,
                        "field": "image",
                        "message": f"The submitted profile image does not appear to be romance-related. Detected domain: {det_dom}.",
                        "detail": reason,
                    }
                )
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Domain validation LLM failed for romance image: {e}")
            raise HTTPException(
                status_code=422,
                detail={
                    "error": True,
                    "field": "image",
                    "message": "Domain validation failed for the profile image. Please try a clearer image.",
                }
            )
            
    scan_id = generate_uuid()
    
    chat_res = None
    image_res = None
    
    # Analyze Chat Text using Groq
    if chat_text and chat_text.strip():
        chat_llm_raw = analyze_romance_chatlog_llm(chat_text.strip())
        if not chat_llm_raw:
            raise HTTPException(status_code=500, detail="Failed to get chat analysis from AI model.")
            
        chat_llm_dict = {k.lower(): v for k, v in chat_llm_raw.items()}
        
        c_case = str(chat_llm_dict.get("case", "unknown")).lower()
        c_auth = str(chat_llm_dict.get("authenticity", "Unknown"))
        c_orig = str(chat_llm_dict.get("origin", "Unknown"))
        
        if c_case.endswith("-real"): c_auth = "Real"
        elif c_case.endswith("-fake"): c_auth = "Fake"
        
        if c_case.startswith("human-"): c_orig = "Human"
        elif c_case.startswith("ai-"): c_orig = "AI"
            
        c_trust = float(chat_llm_dict.get("trust_score", 50.0))
        c_risk = 100.0 - c_trust
            
        chat_res = RomanceModalityResult(
            present=True,
            origin=c_orig,
            authenticity=c_auth,
            case=c_case,
            is_scam=chat_llm_dict.get("is_scam", False),
            confidence_score=float(chat_llm_dict.get("confidence_score", 0.0)),
            trust_score=c_trust,
            risk_score=c_risk,
            classification=chat_llm_dict.get("classification", "UNKNOWN"),
            risk_level=chat_llm_dict.get("risk_level", "unknown"),
            threat_category=chat_llm_dict.get("threat_category", "unknown"),
            intention=chat_llm_dict.get("intention", "unknown"),
            evidence=chat_llm_dict.get("evidence", []),
            recommendation=chat_llm_dict.get("recommendation", "unknown"),
            content_summary=None
        )

    # Analyze Profile Image using Gemini Multimodal
    if image_bytes:
        temp_path = ""
        ocr_text = ""
        suffix = os.path.splitext(image_filename)[1] if image_filename else ".jpg"
        if not suffix:
            suffix = ".jpg"
        temp_fd, temp_path = tempfile.mkstemp(suffix=suffix)
        try:
            with os.fdopen(temp_fd, "wb") as f:
                f.write(image_bytes)
                
            try:
                import pytesseract
                from PIL import Image
                img = Image.open(temp_path)
                ocr_text = pytesseract.image_to_string(img)
            except Exception:
                pass
        except Exception as e:
            logger.error(f"Error handling temp romance image: {e}")
        finally:
            if os.path.exists(temp_path):
                try: os.remove(temp_path)
                except Exception: pass
                
        image_llm_raw = analyze_romance_profile_image_llm(ocr_text, image_bytes)
        if not image_llm_raw:
            raise HTTPException(status_code=500, detail="Failed to get image analysis from AI model.")
            
        image_llm_dict = {k.lower(): v for k, v in image_llm_raw.items()}
        
        i_case = str(image_llm_dict.get("case", "unknown")).lower()
        i_auth = str(image_llm_dict.get("authenticity", "Unknown"))
        i_orig = str(image_llm_dict.get("origin", "Unknown"))
        
        if i_case.endswith("-real"): i_auth = "Real"
        elif i_case.endswith("-fake"): i_auth = "Fake"
        
        if i_case.startswith("human-"): i_orig = "Human"
        elif i_case.startswith("ai-"): i_orig = "AI"
            
        i_trust = float(image_llm_dict.get("trust_score", 50.0))
        i_risk = 100.0 - i_trust
            
        image_res = RomanceModalityResult(
            present=True,
            origin=i_orig,
            authenticity=i_auth,
            case=i_case,
            is_scam=image_llm_dict.get("is_scam", False),
            confidence_score=float(image_llm_dict.get("confidence_score", 0.0)),
            trust_score=i_trust,
            risk_score=i_risk,
            classification=image_llm_dict.get("classification", "UNKNOWN"),
            risk_level=image_llm_dict.get("risk_level", "unknown"),
            threat_category=image_llm_dict.get("threat_category", "unknown"),
            intention=image_llm_dict.get("intention", "unknown"),
            evidence=image_llm_dict.get("evidence", []),
            recommendation=image_llm_dict.get("recommendation", "unknown"),
            content_summary=image_llm_dict.get("content_summary", None)
        )

    if not chat_res and not image_res:
        raise HTTPException(status_code=400, detail="No romance content provided for analysis.")

    # Combine Results (Prioritize image if both present, or merge conceptually if needed)
    # For now, we will select the lowest trust_score as the definitive combined verdict.
    primary_res = image_res if image_res and (not chat_res or image_res.trust_score < chat_res.trust_score) else chat_res
    
    # Surface intention correctly depending on if it's a list or string
    intentions = primary_res.intention
    intentions_list = [primary_res.intention] if isinstance(primary_res.intention, str) else []
    
    # Build combined evidence
    combined_evidence = []
    if chat_res:
        combined_evidence.extend(chat_res.evidence)
    if image_res:
        combined_evidence.extend(image_res.evidence)

    combined_text = chat_text if chat_text else "image_upload"
    input_hash = hashlib.md5(combined_text.encode("utf-8")).hexdigest()[:16]

    log_module_history_bg(
        module="romance",
        report_id=scan_id,
        user_id=user_id,
        input_ref=input_hash,
        ml_model_result={"classification": primary_res.classification, "trust_score": primary_res.trust_score},
        llm_result=None,
        llm_provider_used="Gemini" if primary_res == image_res else "Groq",
        llm_model_name="gemini-1.5-pro" if primary_res == image_res else "llama3-70b",
        final_trust_score=primary_res.trust_score,
        risk_level=primary_res.risk_level,
        classification=primary_res.classification
    )

    insert_model_scan_history_bg(
        user_id=user_id,
        module="romance",
        model_name="romance_scam_detector_llm_v2",
        input_ref=input_hash,
        trust_score=primary_res.trust_score,
        confidence=primary_res.confidence_score,
        risk_level=primary_res.risk_level,
        classification=primary_res.classification,
        runtime_ms=int((time.perf_counter() - _t0) * 1000),
    )

    return RomanceCombinedAnalysis(
        scan_id=scan_id,
        origin=primary_res.origin,
        authenticity=primary_res.authenticity,
        case=primary_res.case,
        is_scam=primary_res.is_scam,
        confidence_score=primary_res.confidence_score,
        trust_score=primary_res.trust_score,
        risk_score=primary_res.risk_score,
        classification=primary_res.classification,
        risk_level=primary_res.risk_level,
        threat_category=primary_res.threat_category,
        intention=primary_res.intention,
        evidence=combined_evidence,
        recommendation=primary_res.recommendation,
        content_summary=primary_res.content_summary,
        method="LLM Zero-Shot Reasoning",
        analyzed_at=datetime.now(timezone.utc),
        chat_result=chat_res,
        image_result=image_res,
    )

async def predict_normalized(chat_text: str = "", image_bytes: Optional[bytes] = None, image_filename: Optional[str] = None):
    """
    Normalized wrapper for the Trust Engine. Chat text + optional profile image.
    """
    from src.trust_engine.schemas import ModelPrediction


    report_obj = await analyze_romance_combined(
        chat_text=chat_text, image_bytes=image_bytes, image_filename=image_filename
    )

    return ModelPrediction(
        model_name="Romance Scam Analyzer (LLM Ground Truth)",
        is_threat=report_obj.is_scam,
        confidence=report_obj.confidence_score,
        evidence=report_obj.evidence,
        method=report_obj.method,
        raw_scores={"trust_score": report_obj.trust_score},
        classification={
            "input_type": (
                "chat_and_profile_image" if (chat_text and chat_text.strip() and image_bytes)
                else "profile_image" if image_bytes
                else "chat_log"
            ),
            "profile_by": report_obj.origin,
            "authenticity": report_obj.authenticity,
            "case": report_obj.case,
            "intention": report_obj.intention,
            "recommendation": report_obj.recommendation,
            "trust_score": report_obj.trust_score,
            "risk_score": report_obj.risk_score,
            "chat_result": report_obj.chat_result.model_dump() if report_obj.chat_result else None,
            "image_result": report_obj.image_result.model_dump() if report_obj.image_result else None,
        },
    )
