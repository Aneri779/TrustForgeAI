"""
Banking module - Processing logic.
"""

import logging
import hashlib
import time
from datetime import datetime, timezone
from src.core.utils import generate_uuid
from src.core.history import log_module_history_bg
from src.core.model_scan import insert_model_scan_history_bg
from .schemas import BankingScamAnalysis

logger = logging.getLogger(__name__)


async def analyze_banking_message(text: str, sender_id: str = None, user_id: str = None) -> BankingScamAnalysis:
    from src.trust_engine.engine import check_model_enabled
    await check_model_enabled("banking")
    _t0 = time.perf_counter()
    scan_id = generate_uuid()
    
    from src.core.llm import analyze_banking_sms_llm
    llm_res = analyze_banking_sms_llm(text, sender_id)
    
    if not llm_res:
        # Fallback if API fails
        llm_res = {
            "origin": "Unknown", "authenticity": "Unknown", "case": "unknown",
            "is_scam": False, "confidence_score": 0.0, "trust_score": 50.0, "risk_score": 50.0,
            "classification": "UNKNOWN", "threat_category": "API Failure",
            "intention": "Could not analyze due to API failure.",
            "evidence": ["LLM API returned empty result."], "recommendation": "Try again later."
        }
    else:
        llm_res = {k.lower(): v for k, v in llm_res.items()}
        b_case = str(llm_res.get("case", "unknown")).lower()
        if b_case.endswith("-real"): llm_res["authenticity"] = "Real"
        elif b_case.endswith("-fake"): llm_res["authenticity"] = "Fake"
        
        if b_case.startswith("human-"): llm_res["origin"] = "Human"
        elif b_case.startswith("ai-"): llm_res["origin"] = "AI"

        if b_case == "invalid":
            from fastapi import HTTPException
            raise HTTPException(status_code=400, detail=llm_res.get("recommendation", "please upload bank related sms"))
        
    is_scam = bool(llm_res.get("is_scam", False))
    confidence = float(llm_res.get("confidence_score", 0.0))
    trust_score = float(llm_res.get("trust_score", 50.0))
    risk_score = 100.0 - trust_score
    
    risk_level = "high" if risk_score >= 70 else ("medium" if risk_score >= 30 else "low")
    scam_type = llm_res.get("threat_category", "Unknown")

    log_module_history_bg(
        module="banking",
        report_id=scan_id,
        user_id=user_id,
        input_ref=hashlib.md5(text.encode('utf-8')).hexdigest()[:16],
        ml_model_result=None,
        llm_result=llm_res,
        llm_provider_used="groq",
        llm_model_name="llama-3.3-70b-versatile",
        final_trust_score=trust_score,
        risk_level=risk_level,
        classification=scam_type
    )
    insert_model_scan_history_bg(
        user_id=user_id,
        module="banking",
        model_name="banking_scam_detector_v2_llm",
        input_ref=hashlib.md5(text.encode('utf-8')).hexdigest()[:16],
        trust_score=trust_score,
        confidence=confidence,
        risk_level=risk_level,
        classification=scam_type,
        runtime_ms=int((time.perf_counter() - _t0) * 1000),
    )

    return BankingScamAnalysis(
        scan_id=scan_id,
        is_scam=is_scam,
        confidence=confidence,
        risk_level=risk_level,
        scam_type=scam_type,
        evidence=llm_res.get("evidence", []),
        recommendation=llm_res.get("recommendation", ""),
        details={"analysis_method": "Groq LLM Strict Analysis"},
        analyzed_at=datetime.now(timezone.utc),
        origin=llm_res.get("origin", "Unknown"),
        authenticity=llm_res.get("authenticity", "Unknown"),
        case=llm_res.get("case", "unknown"),
        classification=llm_res.get("classification", "UNKNOWN"),
        threat_category=llm_res.get("threat_category", "Unknown"),
        intention=llm_res.get("intention", ""),
        trust_score=trust_score,
        risk_score=risk_score,
    )


async def analyze_banking_image(image_bytes: bytes, user_id: str = None) -> BankingScamAnalysis:
    from src.trust_engine.engine import check_model_enabled
    await check_model_enabled("banking")
    scan_id = generate_uuid()
    
    from .ocr_utils import extract_text_from_image, extract_qr_content
    ocr_text = extract_text_from_image(image_bytes)
    qr_content = extract_qr_content(image_bytes)
    combined_text = ocr_text
    if qr_content:
        combined_text = f"{ocr_text}\nQR CODE PAYLOAD: {qr_content}".strip()
        
    from src.core.llm import analyze_banking_image_llm
    llm_res = analyze_banking_image_llm(combined_text, image_bytes)
    
    if not llm_res:
        llm_res = {
            "origin": "Unknown", "authenticity": "Unknown", "case": "unknown",
            "is_scam": False, "confidence_score": 0.0, "trust_score": 50.0, "risk_score": 50.0,
            "classification": "UNKNOWN", "threat_category": "API Failure",
            "intention": "Could not analyze due to API failure.",
            "evidence": ["LLM API returned empty result."], "recommendation": "Try again later."
        }
    else:
        llm_res = {k.lower(): v for k, v in llm_res.items()}
        b_case = str(llm_res.get("case", "unknown")).lower()
        if b_case.endswith("-real"): llm_res["authenticity"] = "Real"
        elif b_case.endswith("-fake"): llm_res["authenticity"] = "Fake"
        
        if b_case.startswith("human-"): llm_res["origin"] = "Human"
        elif b_case.startswith("ai-"): llm_res["origin"] = "AI"

        if b_case == "invalid":
            from fastapi import HTTPException
            raise HTTPException(status_code=400, detail=llm_res.get("recommendation", "please upload bank related image"))
        
    is_scam = bool(llm_res.get("is_scam", False))
    confidence = float(llm_res.get("confidence_score", 0.0))
    trust_score = float(llm_res.get("trust_score", 50.0))
    risk_score = 100.0 - trust_score
    
    risk_level = "high" if risk_score >= 70 else ("medium" if risk_score >= 30 else "low")
    scam_type = llm_res.get("threat_category", "Unknown")

    if user_id:
        log_module_history_bg(
            module="banking",
            report_id=scan_id,
            user_id=user_id,
            input_ref="image_upload",
            ml_model_result=None,
            llm_result=llm_res,
            llm_provider_used="gemini",
            llm_model_name="gemini-multimodal",
            final_trust_score=trust_score,
            risk_level=risk_level,
            classification=scam_type
        )

    return BankingScamAnalysis(
        scan_id=scan_id,
        is_scam=is_scam,
        confidence=confidence,
        risk_level=risk_level,
        scam_type=scam_type,
        evidence=llm_res.get("evidence", []),
        recommendation=llm_res.get("recommendation", ""),
        details={
            "analysis_method": "Gemini Multimodal LLM Strict Analysis",
            "ocr_text": ocr_text,
            "qr_content": qr_content
        },
        analyzed_at=datetime.now(timezone.utc),
        origin=llm_res.get("origin", "Unknown"),
        authenticity=llm_res.get("authenticity", "Unknown"),
        case=llm_res.get("case", "unknown"),
        classification=llm_res.get("classification", "UNKNOWN"),
        threat_category=llm_res.get("threat_category", "Unknown"),
        content_summary=llm_res.get("content_summary"),
        intention=llm_res.get("intention", ""),
        trust_score=trust_score,
        risk_score=risk_score,
    )


async def analyze_banking_url(url: str, page_context: str = None, user_id: str = None) -> BankingScamAnalysis:
    from src.trust_engine.engine import check_model_enabled
    await check_model_enabled("banking")
    scan_id = generate_uuid()
    
    from src.core.llm import analyze_banking_url_llm
    llm_res = analyze_banking_url_llm(url, page_context)
    
    if not llm_res:
        llm_res = {
            "origin": "Unknown", "authenticity": "Unknown", "case": "unknown",
            "is_scam": False, "confidence_score": 0.0, "trust_score": 50.0, "risk_score": 50.0,
            "classification": "UNKNOWN", "threat_category": "API Failure",
            "intention": "Could not analyze due to API failure.",
            "evidence": ["LLM API returned empty result."], "recommendation": "Try again later."
        }
    else:
        llm_res = {k.lower(): v for k, v in llm_res.items()}
        b_case = str(llm_res.get("case", "unknown")).lower()
        if b_case.endswith("-real"): llm_res["authenticity"] = "Real"
        elif b_case.endswith("-fake"): llm_res["authenticity"] = "Fake"
        
        if b_case.startswith("human-"): llm_res["origin"] = "Human"
        elif b_case.startswith("ai-"): llm_res["origin"] = "AI"

        if b_case == "invalid":
            from fastapi import HTTPException
            raise HTTPException(status_code=400, detail=llm_res.get("recommendation", "please upload bank related URL"))
        
    is_scam = bool(llm_res.get("is_scam", False))
    confidence = float(llm_res.get("confidence_score", 0.0))
    trust_score = float(llm_res.get("trust_score", 50.0))
    risk_score = 100.0 - trust_score
    
    risk_level = "high" if risk_score >= 70 else ("medium" if risk_score >= 30 else "low")
    scam_type = llm_res.get("threat_category", "Unknown")

    if user_id:
        log_module_history_bg(
            module="banking",
            report_id=scan_id,
            user_id=user_id,
            input_ref=url,
            ml_model_result=None,
            llm_result=llm_res,
            llm_provider_used="groq",
            llm_model_name="llama-3.3-70b-versatile",
            final_trust_score=trust_score,
            risk_level=risk_level,
            classification=scam_type
        )

    return BankingScamAnalysis(
        scan_id=scan_id,
        is_scam=is_scam,
        confidence=confidence,
        risk_level=risk_level,
        scam_type=scam_type,
        evidence=llm_res.get("evidence", []),
        recommendation=llm_res.get("recommendation", ""),
        details={
            "analysis_method": "Groq LLM Strict Analysis",
            "url": url,
            "page_context": page_context
        },
        analyzed_at=datetime.now(timezone.utc),
        origin=llm_res.get("origin", "Unknown"),
        authenticity=llm_res.get("authenticity", "Unknown"),
        case=llm_res.get("case", "unknown"),
        classification=llm_res.get("classification", "UNKNOWN"),
        threat_category=llm_res.get("threat_category", "Unknown"),
        intention=llm_res.get("intention", ""),
        trust_score=trust_score,
        risk_score=risk_score,
        url_authenticity=llm_res.get("authenticity", "Unknown"),
    )


async def predict_normalized(text: str, sender_id: str = None):
    """Normalized wrapper for the Trust Engine (SMS/chat text path)."""
    from src.trust_engine.schemas import ModelPrediction
    
    report = await analyze_banking_message(text, sender_id)
    
    return ModelPrediction(
        model_name="Banking Scam Detector (SMS)",
        is_threat=report.is_scam,
        confidence=report.confidence,
        evidence=report.evidence or [],
        method=report.details.get("analysis_method", "LLM Strict Analysis"),
        raw_scores={"raw_confidence": report.confidence},
        classification={
            "input_type": "sms",
            "sms_by": report.origin,
            "sms_authenticity": report.authenticity,
            "intention": report.intention or "Not determined",
            "recommendation": report.recommendation,
            "trust_score": report.trust_score,
            "risk_score": report.risk_score,
        },
    )


async def predict_normalized_image(image_bytes: bytes):
    """Normalized wrapper for the Trust Engine (banking screenshot path)."""
    from src.trust_engine.schemas import ModelPrediction
    report = await analyze_banking_image(image_bytes)
    
    return ModelPrediction(
        model_name="Banking Scam Detector (Image/OCR)",
        is_threat=report.is_scam,
        confidence=report.confidence,
        evidence=report.evidence or [],
        method=report.details.get("analysis_method", "LLM Strict Analysis"),
        raw_scores={"raw_confidence": report.confidence},
        classification={
            "input_type": "image",
            "image_by": report.origin,
            "image_authenticity": report.authenticity,
            "intention": report.intention or "Not determined",
            "recommendation": report.recommendation,
            "trust_score": report.trust_score,
            "risk_score": report.risk_score,
        },
    )


async def predict_normalized_url(url: str, page_context: str = None):
    """Normalized wrapper for the Trust Engine (banking URL path)."""
    from src.trust_engine.schemas import ModelPrediction
    report = await analyze_banking_url(url, page_context)
    
    return ModelPrediction(
        model_name="Banking Scam Detector (URL)",
        is_threat=report.is_scam,
        confidence=report.confidence,
        evidence=report.evidence or [],
        method=report.details.get("analysis_method", "LLM Strict Analysis"),
        raw_scores={"raw_confidence": report.confidence},
        classification={
            "input_type": "url",
            "url_by": report.origin,
            "url_authenticity": report.url_authenticity,
            "intention": report.intention or "Not determined",
            "recommendation": report.recommendation,
            "trust_score": report.trust_score,
            "risk_score": report.risk_score,
        },
    )
