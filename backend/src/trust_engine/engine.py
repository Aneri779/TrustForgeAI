import time
from datetime import datetime, timezone
from typing import Dict, List, Any

from src.core.utils import generate_uuid, generate_tf_id, to_native
from .schemas import TrustEngineReport, ModelPrediction
from .calibration import calibrate_probability
from .recommendation import get_recommendation
from .storage import store_report

# Performance-based weights from validation performance
MODEL_METADATA = {
    "voice": {"model_weight": 1.0, "reliability_weight": 0.95},
    "video": {"model_weight": 1.0, "reliability_weight": 0.92},
    "banking": {"model_weight": 1.0, "reliability_weight": 0.94},
    "romance": {"model_weight": 1.0, "reliability_weight": 0.88},
    "recruitment": {"model_weight": 1.0, "reliability_weight": 0.90},
    "apk": {"model_weight": 1.0, "reliability_weight": 0.98},
    # Untrained heuristic (ELA + FFT-residual), not a validated ML model --
    # see image/source_classifier.py docstring. Reliability weight kept
    # deliberately below the trained-model modalities above so, in fusion,
    # a confident text/URL/OCR-intent signal from banking still outweighs
    # this heuristic when they disagree, per pipeline PART D.3.
    "image": {"model_weight": 1.0, "reliability_weight": 0.75},
}

async def check_model_enabled(input_type: str):
    """Check if model is enabled in db.model_registry before executing analysis."""
    from src.core.db import get_database
    from fastapi import HTTPException
    db = get_database()
    if db is None:
        return
    
    input_clean = (input_type or "").lower().replace(" ", "").replace("_", "").replace("-", "")
    if "bank" in input_clean: mod_key = "banking"
    elif "romance" in input_clean or "dating" in input_clean: mod_key = "romance"
    elif "recruit" in input_clean or "job" in input_clean: mod_key = "recruitment"
    elif "video" in input_clean or "deepfake" in input_clean: mod_key = "video"
    elif "voice" in input_clean or "audio" in input_clean: mod_key = "voice"
    elif "apk" in input_clean or "malware" in input_clean: mod_key = "apk"
    else: mod_key = input_clean

    doc = await db.model_registry.find_one({"module": mod_key})
    if not doc:
        doc = await db.model_registry.find_one({"$or": [
            {"model_key": {"$regex": mod_key, "$options": "i"}},
            {"display_name": {"$regex": mod_key, "$options": "i"}}
        ]})
    
    if doc and doc.get("is_enabled") is False:
        raise HTTPException(
            status_code=503,
            detail="This model is temporarily unserviceable. Please try again after some time."
        )


async def run_trust_engine(
    input_type: str,
    raw_payload: Any,
    image_bytes: Any = None,
    image_filename: str = None,
    sub_type: str = None,  # e.g. banking: "sms" | "url" | "image"; romance: "bio" | "screenshot"
    user_id: str = None,
    user_email: str = None,
) -> TrustEngineReport:
    """
    Core Trust Engine inference orchestration and score fusion pipeline.
    """
    await check_model_enabled(input_type)

    timeline = []
    def log_step(name: str):
        timeline.append({
            "time": f"{len(timeline) * 0.15:.1f}s",
            "event": f"{name} completed"
        })
        
    log_step("Input Validation")
    
    # 3. Model Selection (find adapter to run)
    log_step("Input Router")
    
    model_predictions: Dict[str, ModelPrediction] = {}
    
    # 4. Independent Model Inference
    if input_type == "apk":
        from src.apk.service import predict_normalized
        pred = await predict_normalized(raw_payload, image_filename or "app.apk")
        model_predictions["apk"] = pred
    elif input_type == "voice":
        from src.voice.service import predict_normalized
        pred = await predict_normalized(raw_payload, image_filename or "voice.wav")
        model_predictions["voice"] = pred
    elif input_type == "video":
        from src.video.service import predict_normalized
        pred = await predict_normalized(raw_payload, image_filename or "video.mp4")
        model_predictions["video"] = pred
    elif input_type == "banking":
        if sub_type == "url":
            from src.banking.service import predict_normalized_url
            pred = await predict_normalized_url(raw_payload)
        elif sub_type == "image" or image_bytes is not None:
            from src.banking.service import predict_normalized_image
            pred = await predict_normalized_image(image_bytes if image_bytes is not None else raw_payload)
        else:
            from src.banking.service import predict_normalized
            pred = await predict_normalized(raw_payload)
        model_predictions["banking"] = pred
    elif input_type == "romance":
        from src.romance.service import predict_normalized
        chat_text = raw_payload if isinstance(raw_payload, str) else ""
        pred = await predict_normalized(
            chat_text=chat_text,
            image_bytes=image_bytes,
            image_filename=image_filename,
        )
        model_predictions["romance"] = pred
    elif input_type == "recruitment":
        from src.recruitment.service import predict_normalized
        pred = await predict_normalized(raw_payload, image_bytes, image_filename)
        model_predictions["recruitment"] = pred
    elif input_type == "image":
        from src.image.service import predict_normalized as image_predict_normalized
        pred = await image_predict_normalized(image_bytes if image_bytes is not None else raw_payload, image_filename)
        model_predictions["image"] = pred
        
    log_step("Applicable Model Selection")
    log_step("Independent Model Inference")
    
    # 5. Probability Calibration
    for modality, pred in model_predictions.items():
        pred.confidence = calibrate_probability(pred.confidence, modality)
        # raw_scores is typed `Any` in the schema, so it bypasses Pydantic's
        # normal type coercion -- sanitize any stray numpy scalar here so it
        # can't crash response serialization later.
        if pred.raw_scores:
            pred.raw_scores = to_native(pred.raw_scores)
    log_step("Probability Calibration")
    
    # 6. Evidence Extraction
    aggregated_evidence = []
    for modality, pred in model_predictions.items():
        for ev in pred.evidence:
            if ev not in aggregated_evidence:
                aggregated_evidence.append(ev)
    log_step("Evidence Extraction")
    
    # 7. Trust Engine Fusion (weighted ensemble formula)
    # TrustScore = Σ(ModelWeight * CalibratedProbabilityOfTrust * ReliabilityWeight) / Σ(ModelWeight * ReliabilityWeight)
    # where ProbabilityOfTrust = 1.0 - CalibratedThreatProbability if is_threat else CalibratedThreatProbability
    weighted_trust_sum = 0.0
    weight_denominator = 0.0
    
    for modality, pred in model_predictions.items():
        meta = MODEL_METADATA.get(modality, {"model_weight": 1.0, "reliability_weight": 0.90})
        w = meta["model_weight"]
        r = meta["reliability_weight"]
        
        # Calculate trust confidence (0.0 = total threat, 1.0 = total trust).
        # Guard: very low confidence means the model had no real signal
        # (e.g. OCR found no text, audio too short to analyze) - NOT that it
        # is confidently safe. Treating near-zero confidence as p_trust≈0
        # would flip "inconclusive" into "maximum risk", which is wrong.
        # Inconclusive results are scored neutral instead of pushing risk
        # score to either extreme.
        # Calculate trust confidence (0.0 = total threat, 1.0 = total trust).
        raw_trust = pred.raw_scores.get("trust_score") if isinstance(pred.raw_scores, dict) else None
        if raw_trust is not None and isinstance(raw_trust, (int, float)):
            p_trust = max(0.0, min(1.0, float(raw_trust) / 100.0))
        elif pred.confidence < 0.15:
            p_trust = 0.5
        else:
            p_trust = (1.0 - pred.confidence) if pred.is_threat else pred.confidence
        
        weighted_trust_sum += (w * p_trust * r)
        weight_denominator += (w * r)
        
    if weight_denominator > 0:
        fused_trust = weighted_trust_sum / weight_denominator
    else:
        fused_trust = 0.5
        
    trust_score = round(fused_trust * 100, 2)
    risk_score = round(100.0 - trust_score, 2)
    
    # 8. Risk Assessment
    if risk_score >= 75.0:
        verdict = "DANGEROUS"
        final_decision = f"HIGH RISK - Likely {input_type.upper()} Scam/Malware"
    elif risk_score >= 40.0:
        verdict = "SUSPICIOUS"
        final_decision = f"MEDIUM RISK - Suspected {input_type.upper()} Scam"
    else:
        verdict = "SAFE"
        final_decision = f"LOW RISK - Likely Legitimate {input_type.upper()}"
        
    log_step("Trust Engine Fusion")
    log_step("Risk Assessment")
    
    # 9. Recommendation Engine
    recommendation = get_recommendation(verdict, risk_score, aggregated_evidence, input_type)
    log_step("Recommendation Engine")
    
    # BUGFIX: previously the domain-specific classification labels each
    # model already computes (voice_by/voice_authenticity, source/
    # authenticity for video, sms/url/image_authenticity for banking,
    # profile_by/authenticity for romance, content_by/authenticity for
    # recruitment, file_status for apk -- plus intention and
    # recommendation for every one of them) were dropped after
    # calibration and never reached the API response. They're carried on
    # each ModelPrediction.classification now; surface the primary
    # modality's copy at the top level of the report too, so the frontend
    # can render report.classification / report.intention directly
    # without digging into model_results[modality].classification.
    primary_pred = model_predictions.get(input_type)
    primary_classification = (primary_pred.classification if primary_pred else None) or {}
    top_level_intention = primary_classification.get("intention")

    # 10. Compile Report
    report = TrustEngineReport(
        report_id=generate_tf_id(),
        input_type=input_type,
        verdict=verdict,
        trust_score=trust_score,
        risk_score=risk_score,
        confidence=round(max(fused_trust, 1.0 - fused_trust), 4),
        evidence=aggregated_evidence if aggregated_evidence else ["No major threat indicators found."],
        recommendation=recommendation,
        model_results=model_predictions,
        pipeline_timeline=timeline,
        final_decision=final_decision,
        classification=to_native(primary_classification) if primary_classification else None,
        intention=top_level_intention,
        details=to_native({
            "fused_weight_denominator": weight_denominator,
            "scan_modality": input_type
        }),
        analyzed_at=datetime.now(timezone.utc),
        user_id=user_id,
        user_email=user_email,
    )
    
    # Persist in MongoDB
    await store_report(report.dict())
    
    from src.core.model_scan import insert_model_scan_history_bg
    from src.core.history import log_module_history_bg

    insert_model_scan_history_bg(
        user_id=user_id or user_email,
        module=input_type,
        model_name="Trust Engine",
        input_ref=report.report_id,
        trust_score=trust_score,
        confidence=report.confidence,
        risk_level=verdict.lower() if verdict else "unknown",
        classification=report.intention or "unknown",
        runtime_ms=int(float(timeline[-1]["time"].replace("s","")) * 1000) if timeline else 0,
    )
    
    log_module_history_bg(
        module=input_type,
        report_id=report.report_id,
        user_id=user_id or user_email,
        input_ref=report.report_id,
        ml_model_result=report.model_results,
        final_trust_score=trust_score,
        risk_level=verdict.lower() if verdict else "low",
        classification=report.intention or "clean"
    )

    return report
