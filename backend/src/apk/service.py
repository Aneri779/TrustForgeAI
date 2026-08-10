"""
APK module - Processing logic.
"""

import os
import asyncio
import logging
import multiprocessing
import tempfile
import time
from datetime import datetime, timezone
from fastapi import HTTPException
from src.core.utils import generate_uuid, compute_file_hash
from src.core.history import log_module_history_bg
from src.core.model_scan import insert_model_scan_history_bg
import hashlib
from .schemas import APKScanResult

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# APK file-type validation (extension + ZIP/APK magic bytes)
# ---------------------------------------------------------------------------
# APK files are ZIP archives. The PK ZIP magic bytes are 50 4B 03 04.
_APK_MAGIC = b"\x50\x4b\x03\x04"


# EXE magic bytes are MZ (4D 5A)
_EXE_MAGIC = b"\x4d\x5a"

def _validate_apk_file(filename: str, file_bytes: bytes) -> None:
    """Raise HTTPException(400) if the upload is not a genuine APK/EXE/BAT file."""
    ext = os.path.splitext(filename)[1].lower() if filename else ""
    supported = [".apk", ".exe", ".bat"]
    
    if ext not in supported:
        raise HTTPException(
            status_code=400,
            detail={
                "error": True,
                "field": "apk",
                "message": f"Unsupported file type. Please upload one of: {', '.join(supported)}",
                "supported": supported,
            }
        )
    
    # Verify magic bytes for binary formats
    if file_bytes and len(file_bytes) >= 2:
        if ext == ".apk" and len(file_bytes) >= 4 and file_bytes[:4] != _APK_MAGIC:
            raise HTTPException(
                status_code=400,
                detail={
                    "error": True,
                    "field": "apk",
                    "message": "The uploaded file does not have a valid APK/ZIP signature.",
                }
            )
        elif ext == ".exe" and file_bytes[:2] != _EXE_MAGIC:
            raise HTTPException(
                status_code=400,
                detail={
                    "error": True,
                    "field": "apk",
                    "message": "The uploaded file does not have a valid Windows PE/EXE signature.",
                }
            )
        # .bat files are plain text, no universal magic bytes required

# ---------------------------------------------------------------------------
# TWO-STAGE APK ANALYSIS ARCHITECTURE
# ---------------------------------------------------------------------------
# The APK pipeline is split into two distinct stages:
#
# STAGE 1 — Androguard feature extraction (subprocess, hard-timeout protected)
#   androguard's AnalyzeAPK() has no internal timeout and can hang for minutes
#   on large or obfuscated APKs. Running it in a genuine child PROCESS allows
#   forcible termination (SIGTERM/SIGKILL) on timeout, actually freeing CPU/memory
#   instead of leaving zombie threads running. The subprocess runs ONLY androguard —
#   no Groq API call, no asyncio, no MongoDB. This avoids:
#     (a) RuntimeError: no running event loop (asyncio not available in subprocess)
#     (b) API key loading issues (pydantic_settings re-reads .env in subprocess,
#         but working directory must match — avoiding this entirely is safer)
#     (c) The combined androguard + Groq time exceeding the subprocess timeout
#
# STAGE 2 — Groq LLM analysis (main async process, after subprocess returns)
#   Groq is called from the FastAPI event loop, which guarantees:
#     (a) GROQ_API_KEY is available from settings (loaded at startup)
#     (b) asyncio event loop is available for log_llm_usage()
#     (c) Only the androguard extraction time counts against the subprocess timeout
#
APK_ANDROGUARD_TIMEOUT_SECONDS = 25  # Timeout for androguard extraction only


def _extract_features_subprocess_target(apk_path: str, result_queue: "multiprocessing.Queue") -> None:
    """Runs in the child process. Extracts androguard features ONLY (no Groq/asyncio/MongoDB).
    Puts the feature dict on the queue, or an error marker on failure."""
    try:
        from src.apk.apk_scanner import extract_features_only
        result = extract_features_only(apk_path)
        result_queue.put(("ok", result))
    except Exception as e:  # pragma: no cover -- defensive, child-process boundary
        result_queue.put(("error", str(e)))


async def _extract_features_with_timeout(temp_path: str) -> dict:
    """Run androguard feature extraction in a subprocess with a hard timeout.
    Returns a feature dict on success, or an error-shaped dict on failure."""
    # CROSS-PLATFORM: 'fork' does not exist on Windows (only 'spawn' is available).
    # 'spawn' works identically on Windows, macOS, and Linux.
    ctx = multiprocessing.get_context("spawn")
    result_queue: multiprocessing.Queue = ctx.Queue()
    proc = ctx.Process(
        target=_extract_features_subprocess_target,
        args=(temp_path, result_queue)
    )
    proc.start()

    def _wait_for_process() -> None:
        proc.join(timeout=APK_ANDROGUARD_TIMEOUT_SECONDS)

    # This to_thread call is safe to await without its own timeout: proc.join()
    # with a timeout argument always returns within that bound by design.
    await asyncio.to_thread(_wait_for_process)

    if proc.is_alive():
        logger.warning(
            f"APK feature extraction exceeded {APK_ANDROGUARD_TIMEOUT_SECONDS}s "
            f"(likely a large/obfuscated DEX) -- terminating the extraction process."
        )
        proc.terminate()
        proc.join(timeout=3)
        if proc.is_alive():
            proc.kill()
            proc.join(timeout=3)
        return {"error": "timeout", "raw_permissions": [], "raw_feats": {}, "package_name": ""}

    if not result_queue.empty():
        status, payload = result_queue.get()
        if status == "ok":
            return payload
        logger.error(f"APK extraction subprocess raised an exception: {payload}")
        return {"error": payload, "raw_permissions": [], "raw_feats": {}, "package_name": ""}

    logger.error("APK extraction subprocess exited without a result (OOM or unexpected crash).")
    return {"error": "subprocess_crashed", "raw_permissions": [], "raw_feats": {}, "package_name": ""}


async def _run_predict_apk_with_timeout(temp_path: str) -> dict:
    """
    Full two-stage APK analysis pipeline:
      Stage 1: androguard feature extraction in subprocess (hard-timeout protected)
      Stage 2: Groq LLM analysis in the main async process (reliable, event-loop-safe)

    Returns a predict_apk-compatible result dict with keys:
      verdict, confidence, trust_score, permissions_flagged,
      recommendation, description, intention, method, evidence
    """
    # ── Stage 1: Extract APK features (androguard, subprocess) ──────────────
    features = await _extract_features_with_timeout(temp_path)

    extraction_error = features.get("error")
    raw_permissions: list = features.get("raw_permissions", [])
    raw_feats: dict = features.get("raw_feats", {})
    package_name: str = features.get("package_name", "") or os.path.basename(temp_path)

    # Handle hard extraction failures
    if extraction_error == "timeout":
        return {
            "verdict": "ERROR",
            "confidence": 0.0,
            "trust_score": 0.0,
            "permissions_flagged": [],
            "recommendation": (
                f"APK scan could not complete within {APK_ANDROGUARD_TIMEOUT_SECONDS} seconds "
                f"(the DEX analysis process was forcibly terminated). "
                f"Please retry, or try a smaller/less-obfuscated APK."
            ),
            "description": (
                "Deep static analysis timed out before producing a result. "
                "No verdict can be given — this is not a malicious/safe determination."
            ),
            "intention": "N/A — analysis timed out before completion.",
            "method": "deep_scan_timeout",
            "evidence": []
        }

    if extraction_error == "androguard_missing":
        return {
            "verdict": "ERROR",
            "confidence": 0.0,
            "trust_score": 0.0,
            "permissions_flagged": [],
            "recommendation": (
                "androguard is not installed. Install it with `pip install androguard` "
                "to enable APK analysis."
            ),
            "description": (
                "APK analysis requires the androguard library for permission and API-call "
                "extraction. The library is not available in this environment."
            ),
            "intention": "N/A — androguard dependency missing.",
            "method": "dependency_missing",
            "evidence": []
        }

    if extraction_error and extraction_error not in (None, ""):
        return {
            "verdict": "ERROR",
            "confidence": 0.0,
            "trust_score": 0.0,
            "permissions_flagged": [],
            "recommendation": (
                "An error occurred during APK feature extraction. Please retry. "
                f"Error detail: {str(extraction_error)[:200]}"
            ),
            "description": (
                "The APK analysis feature extraction raised an exception and could not produce a verdict. "
                "No malicious/safe determination is available."
            ),
            "intention": "N/A — extraction error.",
            "method": "analysis_failed",
            "evidence": []
        }

    # ── Stage 2 (optional): RandomForest supporting signal ──────────────────
    # RF is supplementary only — Groq LLM is the authoritative verdict.
    rf_probability_note = ""
    try:
        import numpy as np
        import pandas as pd
        import joblib
        from src.apk.apk_scanner import MODEL_PATH

        if os.path.exists(MODEL_PATH) and raw_feats:
            bundle = joblib.load(MODEL_PATH)
            pipeline = bundle.get("pipeline") or bundle.get("model")
            feature_cols = bundle["feature_cols"]
            row = {c: raw_feats.get(c, 0) for c in feature_cols}
            X_new = pd.DataFrame([row])[feature_cols]
            rf_proba = float(pipeline.predict_proba(X_new)[0][1])
            rf_probability_note = (
                f"\n\nSupporting signal (RandomForest trained on TUANDROMD dataset): "
                f"rf_malware_probability={rf_proba:.3f} "
                f"({'high' if rf_proba >= 0.7 else 'medium' if rf_proba >= 0.4 else 'low'} risk by RF alone). "
                f"Use this as one supporting data point only — your LLM reasoning is the authoritative verdict."
            )
            logger.info(f"RF supporting signal: malware_prob={rf_proba:.3f} for {package_name}")
    except Exception as rf_err:
        logger.debug(f"RF supporting signal skipped (optional): {rf_err}")

    # ── Stage 3: Call Groq LLM — authoritative verdict (main async process) ─
    # Groq runs here in the FastAPI event loop (NOT in the subprocess), which:
    #   - Has GROQ_API_KEY from settings loaded at startup
    #   - Has a live asyncio event loop for log_llm_usage()
    #   - Does not add to the subprocess timeout
    from src.core.llm import analyze_apk_malware_llm

    effective_package_name = package_name + rf_probability_note

    try:
        # analyze_apk_malware_llm is synchronous (uses requests), run in thread pool
        llm_result = await asyncio.to_thread(
            analyze_apk_malware_llm,
            raw_permissions,
            effective_package_name
        )
    except Exception as llm_exc:
        logger.error(f"Groq LLM call raised an exception: {llm_exc}")
        llm_result = None

    if llm_result is None:
        # Groq returned None → API failure / rate limit / missing key.
        # Do NOT guess or fall back. Surface the error explicitly.
        logger.error(
            "[APK] Groq LLM returned None — API failure, rate limit, or missing GROQ_API_KEY. "
            "Returning explicit ERROR result (no heuristic fallback)."
        )
        return {
            "verdict": "ERROR",
            "confidence": 0.0,
            "trust_score": 0.0,
            "permissions_flagged": raw_permissions,
            "recommendation": (
                "APK analysis service is currently unavailable (Groq API failure or rate limit). "
                "Please retry in a few minutes."
            ),
            "description": (
                "The Groq LLM analysis service did not return a result. "
                "This may be due to an API key issue, rate limiting, or a temporary outage."
            ),
            "intention": "N/A — LLM analysis could not be completed.",
            "method": "groq_unavailable",
            "evidence": []
        }

    # ── Stage 4: Map Groq JSON response to the return schema ────────────────
    is_malicious = bool(llm_result.get("is_malicious", False))
    # Also accept the older "is_malware" key the LLM might emit during transition
    if not is_malicious and llm_result.get("is_malware"):
        is_malicious = True

    verdict = llm_result.get("verdict", "MALICIOUS" if is_malicious else "BENIGN")
    # Normalize verdict to MALICIOUS/BENIGN regardless of what the LLM returned
    if verdict not in ("MALICIOUS", "BENIGN"):
        verdict = "MALICIOUS" if is_malicious else "BENIGN"

    confidence_score = float(llm_result.get("confidence_score", 0.5))
    trust_score = float(llm_result.get(
        "trust_score",
        (100.0 - confidence_score * 100) if is_malicious else (confidence_score * 100)
    ))
    trust_score = round(min(max(trust_score, 0.0), 100.0), 2)

    # permissions_flagged: use LLM's list if provided, else fall back to all extracted perms
    permissions_flagged = llm_result.get("permissions_flagged") or raw_permissions

    intention = llm_result.get("intention", "")
    evidence = llm_result.get("evidence", [])
    if isinstance(evidence, str):
        evidence = [evidence]

    recommendation = llm_result.get("recommendation", "")
    if not recommendation:
        recommendation = (
            "DO NOT PROCEED. Quarantine or delete the file immediately."
            if is_malicious
            else "PROCEED with caution. Verify the publisher before installing."
        )

    description = (
        "This APK's permission/API profile was analyzed by Groq LLM (llama-3.3-70b-versatile) "
        "and exhibits patterns strongly associated with malicious behavior."
        if is_malicious
        else
        "This APK's permission/API profile was analyzed by Groq LLM (llama-3.3-70b-versatile) "
        "and does not exhibit patterns associated with known malware families."
    )

    logger.info(
        f"[APK] Groq LLM verdict: {verdict} (confidence={confidence_score:.2f}, "
        f"trust={trust_score}) for {package_name}"
    )

    return {
        "verdict": verdict,
        "confidence": confidence_score,
        "trust_score": trust_score,
        "permissions_flagged": permissions_flagged,
        "recommendation": recommendation,
        "description": description,
        "intention": intention,
        "method": "Groq LLM Deep Analysis (llama-3.3-70b-versatile)",
        "evidence": evidence
    }


async def analyze_apk(file_bytes: bytes, filename: str, user_id: str = None) -> APKScanResult:
    _t0 = time.perf_counter()
    # --- APK file-type validation (extension + magic bytes) ---
    _validate_apk_file(filename, file_bytes)
    scan_id = generate_uuid()

    # Save the APK bytes to a temp file
    suffix = os.path.splitext(filename)[1] if filename else ".apk"
    if not suffix:
        suffix = ".apk"

    temp_fd, temp_path = tempfile.mkstemp(suffix=suffix)
    try:
        with os.fdopen(temp_fd, "wb") as f:
            f.write(file_bytes)

        # Analyze using two-stage APK pipeline
        report = await _run_predict_apk_with_timeout(temp_path)
    finally:
        # Clean up temp file safely
        if os.path.exists(temp_path):
            try:
                os.remove(temp_path)
            except Exception:
                pass

    is_malicious = (report.get("verdict") == "MALICIOUS")
    confidence = report.get("confidence", 0.0)

    # Determine risk level based on classification and confidence
    if is_malicious:
        risk_level = "high" if confidence >= 0.8 else "medium"
    else:
        risk_level = "low"

    trust_score = report.get("trust_score")
    if isinstance(trust_score, (int, float)):
        trust_score = round(float(trust_score), 2)
    risk_score = round(100.0 - trust_score, 2) if isinstance(trust_score, (int, float)) else None

    log_module_history_bg(
        module="apk",
        report_id=scan_id,
        user_id=user_id,
        input_ref=filename or "apk_upload",
        ml_model_result={"verdict": report.get("verdict"), "confidence": confidence},
        llm_result=None,
        llm_provider_used=None,
        llm_model_name=None,
        final_trust_score=trust_score or 0.0,
        risk_level=risk_level,
        classification=report.get("verdict", "UNKNOWN")
    )
    insert_model_scan_history_bg(
        user_id=user_id,
        module="apk",
        model_name="apk_malware_detector_v1",
        input_ref=filename or "apk_upload",
        trust_score=trust_score or 0.0,
        confidence=confidence,
        risk_level=risk_level,
        classification=report.get("verdict", "UNKNOWN"),
        runtime_ms=int((time.perf_counter() - _t0) * 1000),
    )

    return APKScanResult(
        scan_id=scan_id,
        is_malicious=is_malicious,
        confidence=confidence,
        risk_level=risk_level,
        verdict=report.get("verdict"),
        trust_score=trust_score,
        risk_score=risk_score,
        intention=report.get("intention"),
        recommendation=report.get("recommendation"),
        description=report.get("description"),
        permissions_flagged=report.get("permissions_flagged"),
        details={
            "filename": filename,
            "hash": compute_file_hash(file_bytes),
            "analysis_method": report.get("method"),
            "top_evidence_signals": report.get("evidence", [])
        },
        scanned_at=datetime.now(timezone.utc)
    )


async def predict_normalized(file_bytes: bytes, filename: str):
    """Normalized wrapper for the Trust Engine."""
    # --- APK file-type validation ---
    _validate_apk_file(filename, file_bytes)
    from src.trust_engine.schemas import ModelPrediction

    # Save the APK bytes to a temp file
    suffix = os.path.splitext(filename)[1] if filename else ".apk"
    if not suffix:
        suffix = ".apk"

    temp_fd, temp_path = tempfile.mkstemp(suffix=suffix)
    try:
        with os.fdopen(temp_fd, "wb") as f:
            f.write(file_bytes)
        report = await _run_predict_apk_with_timeout(temp_path)
    finally:
        if os.path.exists(temp_path):
            try:
                os.remove(temp_path)
            except Exception:
                pass

    is_malicious = (report.get("verdict") == "MALICIOUS")
    is_error = (report.get("verdict") == "ERROR")
    confidence = report.get("confidence", 0.0)

    # Extract evidence
    flagged_perms = report.get("permissions_flagged", []) or []
    if is_malicious:
        evidence = [f"Flagged permission: {p}" for p in flagged_perms]
        evidence.append("APK binary contains patterns matching known threat signatures.")
    elif is_error:
        evidence = [report.get("description", "Analysis could not be completed.")]
    else:
        evidence = ["No high-severity overlay or SMS bypass permissions requested."]

    # Intention: build from the actual flagged permissions/LLM description
    base_description = report.get("description", "")
    llm_intention = report.get("intention", "")
    if llm_intention:
        intention = llm_intention
    elif is_malicious and flagged_perms:
        perm_list = ", ".join(flagged_perms[:5])
        intention = (
            f"{base_description} Specifically flagged in this file: {perm_list}"
            f"{' (+' + str(len(flagged_perms) - 5) + ' more)' if len(flagged_perms) > 5 else ''}."
        )
    elif is_malicious:
        intention = base_description or "Flagged as malicious based on model classification, though no individual high-risk permission stood out."
    elif is_error:
        intention = report.get("recommendation", "Analysis failed — no verdict available.")
    else:
        intention = base_description or "No malware-associated permission or API-call pattern was found in this file."

    trust_score = report.get("trust_score")
    trust_score_rounded = round(float(trust_score), 2) if trust_score is not None else None

    # Determine file_status for the ResultCard
    if is_malicious:
        file_status = "Malware"
    elif is_error:
        file_status = "Analysis Failed"
    else:
        file_status = "Safe"

    return ModelPrediction(
        model_name="APK Malware Detector",
        is_threat=is_malicious,
        confidence=confidence,
        evidence=evidence,
        method=report.get("method", "Groq LLM Deep Analysis (llama-3.3-70b-versatile)"),
        raw_scores={"trust_score": trust_score_rounded, "permissions_count": len(flagged_perms)},
        classification={
            "input_type": "apk",
            "file_status": file_status,
            "intention": intention,
            "recommendation": report.get("recommendation"),
            "trust_score": trust_score_rounded,
            "risk_score": round(100.0 - trust_score_rounded, 2) if trust_score_rounded is not None else None,
        },
    )
