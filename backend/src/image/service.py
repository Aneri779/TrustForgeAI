"""
Image module - Processing logic.

Implements Stage 3c of the TrustForge pipeline (PART B.7 / PART D.4 of the
enterprise pipeline doc): the shared image-security detector that the
standalone /api/image endpoint uses directly, and that banking/recruitment/
romance route their "image" sub_type through.

Two independent axes are combined here into one report, matching the four
example cases requested:
    1. classification: REAL / FAKE   -- tamper/manipulation verdict (ELA)
    2. source:         human / ai    -- capture-vs-generated verdict (FFT residual)

    => Human + Real     => Human + Fake     => AI + Real     => AI + Fake

Bank-scam intent (Stage 4) is layered on top when the image looks like a
screenshot of a message/webpage/QR code: OCR + QR decode feed into the exact
same scam-text/URL scorer used by src/banking/bank_scam_detection.py, so a
scam screenshot uploaded via /api/image gets an identical verdict to one
uploaded via /api/banking/analyze-image -- no duplicated logic, no
inconsistent results depending on which upload button was used.

Per the pipeline doc's own correction: this does not claim 100% accuracy.
Every verdict carries a calibrated confidence and, where evidence is weak or
contradictory, an explicit NEEDS_REVIEW recommendation instead of a forced
answer.
"""

import logging
from datetime import datetime, timezone
from typing import Any, Dict, Optional

from src.core.utils import generate_uuid
from .schemas import ImageAnalysisResult
from .source_classifier import classify_image_source

logger = logging.getLogger(__name__)

try:
    from src.banking.ocr_utils import extract_text_from_image, extract_qr_content
    from src.banking.bank_scam_detection import predict_scam
    _INTENT_AVAILABLE = True
except ImportError:
    _INTENT_AVAILABLE = False


def _quadrant_label(source: str, classification: str) -> str:
    """Maps the two independent axes onto the four example cases requested:
    Human+Real, Human+Fake, AI+Real, AI+Fake."""
    src = "AI" if source == "ai" else "Human" if source == "human" else "Unknown"
    cls = "Real" if classification == "REAL" else "Fake" if classification == "FAKE" else "Unknown"
    return f"{src} + {cls}"


def _quadrant_recommendation(source: str, classification: str, has_scam_intent: bool) -> str:
    """Recommendation text per quadrant, matching the four requested examples
    (Human/Real, Human/Fake, AI/Real, AI/Fake) plus scam-intent overlay."""
    if has_scam_intent:
        return ("DO NOT PROCEED -- this image contains banking-scam intent signals "
                "(phishing/urgency/OTP request) regardless of its source or tamper status. "
                "Do not click links, scan QR codes, or share OTP/PIN from this image.")

    if source == "human" and classification == "REAL":
        return "Image passes both tamper and source checks -- appears to be an authentic, unedited photo."
    if source == "human" and classification == "FAKE":
        return ("Image appears camera-captured but shows signs of editing/compositing -- "
                "treat visible text, numbers, or claims in this image with caution.")
    if source == "ai" and classification == "REAL":
        return ("Image appears AI-generated but internally consistent (no compositing/splice "
                "artifacts detected) -- verify the claimed source/context independently before trusting it.")
    if source == "ai" and classification == "FAKE":
        return ("Image shows both AI-generation and tampering signals -- highest-risk combination. "
                "Do not trust this image's claims without independent verification.")
    return "Source or tamper signal was inconclusive -- NEEDS_REVIEW. Verify independently."


async def analyze_image_security(image_bytes: bytes, filename: Optional[str] = None) -> ImageAnalysisResult:
    """
    Core Stage-3c analysis: tamper check (ELA) + AI-vs-human source check
    (FFT residual), plus scam-intent overlay (OCR/QR -> banking text/URL
    scorer) when the image contains readable text or a QR payload.
    """
    scan_id = generate_uuid()
    src_result = classify_image_source(image_bytes=image_bytes)

    classification = src_result["classification"]     # REAL | FAKE | UNKNOWN
    source = src_result["source"]                       # human | ai | unknown
    source_band = src_result["source_band"]             # high | medium | low
    evidence = list(src_result["evidence"])

    # Stage 4 intent overlay: OCR + QR -> reuse banking's scam-text/URL scorer
    # so results are identical regardless of which endpoint the image came in
    # through, per pipeline doc PART B.7.
    has_scam_intent = False
    intent_evidence = []
    ocr_text = ""
    qr_content = None
    if _INTENT_AVAILABLE:
        try:
            ocr_text = extract_text_from_image(image_bytes)
            qr_content = extract_qr_content(image_bytes)
            combined_text = ocr_text
            if qr_content:
                combined_text = f"{ocr_text}\nQR CODE PAYLOAD: {qr_content}".strip()
            if combined_text.strip():
                intent_result = predict_scam(combined_text)
                has_scam_intent = bool(intent_result["is_scam"])
                if has_scam_intent:
                    intent_evidence = [f"[Scam intent] {e}" for e in intent_result["evidence"]]
        except Exception as e:
            logger.warning(f"Intent overlay failed, continuing with source/tamper result only: {e}")

    evidence.extend(intent_evidence)

    quadrant = _quadrant_label(source, classification)
    recommendation = _quadrant_recommendation(source, classification, has_scam_intent)

    # is_manipulated combines both "was this edited" and "does it carry scam
    # intent" -- either is enough to call the image untrustworthy for a
    # banking-scam-detection use case, even if it's not compositing-tampered.
    is_manipulated = (classification == "FAKE") or has_scam_intent

    # risk_level: needs_review is surfaced honestly rather than forcing a
    # confident verdict when source_band is "low" and there's no scam intent
    # to fall back on.
    if has_scam_intent or classification == "FAKE":
        risk_level = "high"
    elif source_band == "low" and classification == "UNKNOWN":
        risk_level = "needs_review"
    elif source == "ai":
        risk_level = "medium"
    else:
        risk_level = "low"

    manipulation_type = quadrant if not has_scam_intent else f"{quadrant} + Banking Scam Intent"

    # threat_confidence != source_confidence_calibrated. source_confidence
    # answers "how sure am I this is AI vs human" -- a completely different
    # question from "how sure am I this image is safe or dangerous", which
    # is what the Trust Engine's fusion step needs (ModelPrediction.confidence
    # must mean confidence-in-is_threat, or the weighted-ensemble fusion in
    # engine.py silently corrupts the fused trust score). Build it explicitly:
    #   - scam intent found (OCR/QR) -> high confidence threat, regardless of
    #     the (separately low-confidence) source axis
    #   - tampering (ELA) fired -> confidence scales with how far above the
    #     calibrated threshold the manipulation score sits
    #   - neither fired -> confident-safe, using the ELA margin below
    #     threshold as the safe-side confidence (not the unrelated source axis)
    manipulation_score = src_result.get("manipulation_score", 0.0)
    TAMPER_THRESHOLD = 1.2  # kept in sync with source_classifier.py's calibrated value
    if has_scam_intent:
        threat_confidence = 0.9
    elif classification == "FAKE":
        # scale 0.6-0.97 based on how far past threshold the ELA score is
        margin = min((manipulation_score - TAMPER_THRESHOLD) / (TAMPER_THRESHOLD * 3), 1.0)
        threat_confidence = round(0.6 + 0.37 * max(margin, 0.0), 4)
    else:
        # confidently safe -- scale by how far *below* threshold ELA sits
        margin = min((TAMPER_THRESHOLD - manipulation_score) / TAMPER_THRESHOLD, 1.0) if TAMPER_THRESHOLD > 0 else 1.0
        threat_confidence = round(0.6 + 0.35 * max(margin, 0.0), 4)

    return ImageAnalysisResult(
        scan_id=scan_id,
        is_manipulated=is_manipulated,
        confidence=threat_confidence,
        risk_level=risk_level,
        manipulation_type=manipulation_type,
        details={
            "quadrant": quadrant,
            "source": source,
            "source_band": source_band,
            "source_confidence": round(src_result.get("source_confidence_calibrated", 0.0), 4),
            "tamper_classification": classification,
            "trust_score": src_result.get("trust_score"),
            "has_scam_intent": has_scam_intent,
            "recommendation": recommendation,
            "evidence": evidence,
            "method": src_result.get("method"),
            "ocr_text": ocr_text,
            "qr_content": qr_content,
            "raw_scores": src_result.get("raw_scores"),
            "filename": filename,
        },
        analyzed_at=datetime.now(timezone.utc),
    )


async def predict_normalized(image_bytes: bytes, filename: Optional[str] = None):
    """Normalized wrapper for the Trust Engine (standalone /api/image modality,
    and the shared entry point banking/recruitment/romance call for their
    image sub_type -- see pipeline doc PART B.7 concrete-next-step note)."""
    from src.trust_engine.schemas import ModelPrediction

    report = await analyze_image_security(image_bytes, filename)
    details = report.details or {}

    return ModelPrediction(
        model_name="Image Security Detector (ELA + FFT source classifier)",
        is_threat=report.is_manipulated,
        confidence=report.confidence,
        evidence=details.get("evidence", []),
        method=details.get("method", "ela+fft+ocr_intent"),
        raw_scores={
            "quadrant": details.get("quadrant"),
            "source": details.get("source"),
            "tamper_classification": details.get("tamper_classification"),
            "trust_score": details.get("trust_score"),
            "has_scam_intent": details.get("has_scam_intent"),
        },
    )
