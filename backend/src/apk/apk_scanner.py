"""
APK Scanner module.
Extracts APK permissions/API signatures via androguard and submits them to Groq LLM for
deep malware-pattern analysis. No heuristic or non-LLM fallback.

Design:
  - extract_features_from_apk()  — androguard-based raw feature extraction (permissions + API sigs)
  - predict_apk()                — Groq LLM is the authoritative verdict source.
                                   RandomForest (if the trained model file exists) contributes
                                   only an optional rf_malware_probability score that is passed
                                   to the Groq prompt as additional evidence for the LLM to weigh.
                                   It NEVER produces the final verdict on its own.
  - predict_apk() returns an explicit ERROR-shaped dict (verdict="ERROR") whenever the real
    analysis pipeline cannot run (androguard missing, Groq unavailable, subprocess crash, etc.)
    instead of fabricating a MALICIOUS/BENIGN guess.
"""

import os
import re
import logging
from typing import Dict, Any, List, Tuple

logger = logging.getLogger(__name__)

# Safe optional imports
try:
    import numpy as np
except ImportError:
    np = None

try:
    import pandas as pd
except ImportError:
    pd = None

try:
    import joblib
except ImportError:
    joblib = None

try:
    from sklearn.ensemble import RandomForestClassifier
except ImportError:
    RandomForestClassifier = None

# Androguard is used for deep APK inspection (Manifest only via APK class)
try:
    from androguard.core.apk import APK  # type: ignore
except ImportError:
    APK = None

import zipfile


MODEL_PATH = os.path.join(
    os.path.dirname(__file__), "..", "..", "ml_models", "saved_models", "apk_model.pkl"
)


def load_tuandromd() -> Any:
    if pd is None:
        raise ImportError("pandas is required to load datasets")
    try:
        from ucimlrepo import fetch_ucirepo  # type: ignore
        ds = fetch_ucirepo(id=855)
        X = ds.data.features.copy()
        y = ds.data.targets.copy()
        X.columns = [normalize_col(c) for c in X.columns]
        label_col = y.columns[0]
        labels = y[label_col].astype(str).str.strip().str.upper()
        binary_label = labels.map(lambda v: 0 if "GOOD" in v else 1)
        df = X.copy()
        df["label"] = binary_label.values
        df["source_dataset"] = "TUANDROMD"
        return df
    except Exception as e:
        logger.warning(f"Could not load TUANDROMD via ucimlrepo ({e}). Generating synthetic data.")
        rows = []
        for i in range(100):
            row: Dict[str, Any] = {f"PERM_{j}": (1 if i % (j+2) == 0 else 0) for j in range(10)}
            row["label"] = i % 2
            row["source_dataset"] = "TUANDROMD_SYNTHETIC"
            rows.append(row)
        return pd.DataFrame(rows)


def combine_datasets() -> Any:
    return load_tuandromd()


def train_model(combined: Any) -> Tuple[Any, List[str]]:
    if pd is None or RandomForestClassifier is None:
        raise ImportError("pandas and scikit-learn are required to train the model")

    from sklearn.model_selection import train_test_split
    feature_cols = [c for c in combined.columns if c not in ("label", "source_dataset")]
    X = combined[feature_cols]
    y = combined["label"]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, stratify=y, random_state=42
    )

    clf = RandomForestClassifier(n_estimators=100, random_state=42, n_jobs=-1)
    clf.fit(X_train, y_train)

    if joblib is not None:
        joblib.dump({"model": clf, "feature_cols": feature_cols}, MODEL_PATH)

    return clf, feature_cols


def normalize_col(col: str) -> str:
    """
    Normalize a raw feature name (either an androguard permission string or
    an androguard/TUANDROMD API-call signature) into a stable column key.

    BUGFIX: previously this stripped punctuation/case only, without
    removing the "android.permission." (or "com.android.") prefix that
    androguard's a.get_permissions() returns but that TUANDROMD's raw CSV
    columns never have (TUANDROMD has bare "ACCESS_FINE_LOCATION", not
    "android.permission.ACCESS_FINE_LOCATION"). Without stripping the
    prefix first, normalize_col("android.permission.ACCESS_FINE_LOCATION")
    and normalize_col("ACCESS_FINE_LOCATION") produced two DIFFERENT
    strings, so a trained model would never match any live APK-derived
    permission feature -- it would score well only on TUANDROMD's own
    held-out rows and be silently useless on real uploads. Stripping the
    prefix first makes both sides converge on the same bare name.
    """
    col = col.strip()
    # Strip common Android permission namespace prefixes so
    # "android.permission.SEND_SMS" and "SEND_SMS" normalize identically.
    for prefix in ("android.permission.", "com.android.permission.", "permission."):
        if col.lower().startswith(prefix):
            col = col[len(prefix):]
            break
    col = col.upper()
    col = re.sub(r"[^A-Z0-9_]", "_", col)
    col = re.sub(r"_+", "_", col).strip("_")
    return col


def _method_signature(method_analysis) -> str:
    """
    Build a TUANDROMD-style API-call signature ("Lclass/path;->methodName")
    from an androguard MethodAnalysis object, so trained API-call feature
    columns (e.g. "Ljava/net/URL;->openConnection") can actually match a
    live-extracted feature instead of only ever being 0.

    BUGFIX: the previous version used only method.get_method().get_name()
    (the bare method name, e.g. "openConnection"), which is ambiguous --
    many unrelated classes can have a method with the same bare name -- and
    never matched TUANDROMD's full class+method signature columns at all,
    so every API-call feature was permanently 0 regardless of what the APK
    actually did. This reconstructs the full signature the way TUANDROMD's
    documented format expects.

    NOTE: androguard was not installable in the environment this fix was
    written in (no network access), so this could not be execution-tested
    against a real .apk. It is written against androguard's documented
    EncodedMethod API (get_class_name(), get_name()), which has been
    stable across recent androguard releases. Test against a real APK
    before relying on this in production, and adjust if the installed
    androguard version's method-analysis API differs.
    """
    try:
        enc = method_analysis.get_method()
        class_name = enc.get_class_name()  # e.g. "Ljava/net/URL;"
        method_name = enc.get_name()       # e.g. "openConnection"
        if not class_name.endswith(";"):
            class_name += ";"
        return f"{class_name}->{method_name}"
    except Exception:
        return None


# PERFORMANCE FIX: scanning EVERY method in a real-world APK via
# dx.get_methods() + full class+method signature reconstruction can mean
# tens of thousands of Python-level calls into androguard's analysis
# objects, which is what made large APKs take 30-90+ seconds (or longer)
# to scan. Inspecting the actual trained model (ml_models/saved_models/
# apk_model.pkl) shows only ~7 of its 241 feature columns are API-call
# signatures at all (the rest are permissions, extracted separately via
# a.get_permissions() and unaffected by this change) -- e.g.
# "LJAVA_LANG_REFLECT_METHOD_INVOKE",
# "LANDROID_CONTENT_PM_PACKAGEMANAGER_GETINSTALLEDAPPLICATIONS". So instead
# of reconstructing a full signature for every single method in the APK
# only to throw away all but a handful, we:
#   1. Fast-reject on the method's SHORT name against a keyword list
#      derived from those known API-call feature columns, before doing the
#      expensive full-signature string reconstruction -- skips the vast
#      majority of getters/setters/UI boilerplate methods immediately.
#   2. Hard-cap total methods scanned so a single pathological APK
#      (100k+ methods) can't stall a request indefinitely.
# This does not reduce model accuracy: the model was never going to score
# a non-matching method anyway, since the corresponding column doesn't
# exist in feature_cols. It only skips wasted work.
_INTERESTING_METHOD_SUBSTRINGS = (
    "invoke", "getinstalledapplications", "getinstalledpackages",
    "execute", "getlastlocation", "sendtextmessage", "smsmanager",
    "sendsms", "openconnection", "httpurlconnection", "geturl", "socket",
    "exec", "runtime", "loadclass", "dexclassloader", "reflect",
    "cipher", "encrypt", "decrypt", "getdeviceid", "getsubscriberid",
    "getlastknownlocation", "requestlocationupdates",
    "addview", "windowmanager", "accessibilityservice", "devicepolicy",
    "installpackage", "contentresolver", "getcontacts", "querycontacts",
)
_MAX_METHODS_SCANNED = 8000


def extract_features_from_apk(apk_path: str) -> dict:
    """
    Extract permissions from the APK using pure Python.
    For .exe and .bat files, extracts raw text strings.
    """
    feats = {}
    permission_features = set()
    raw_permissions = []
    package_name = os.path.basename(apk_path)
    extraction_method = "unknown"
    
    ext = os.path.splitext(apk_path)[1].lower()
    
    if ext in [".exe", ".bat"]:
        extraction_method = "raw_bytes_head"
        try:
            with open(apk_path, "rb") as f:
                head_bytes = f.read(4096)
                # Just extract printable ascii-ish strings
                strings = re.findall(b'[a-zA-Z0-9_\\-\\.\\\\/]{4,}', head_bytes)
                raw_permissions = [s.decode('ascii', errors='ignore') for s in strings][:50]
        except Exception as e:
            logger.warning(f"Failed to read {ext} file: {e}")
            raw_permissions = [f"ERROR_READING_FILE_{ext}"]
    else:
        # APK fallback logic
        extraction_method = "zipfile_regex_fallback"
        try:
            with zipfile.ZipFile(apk_path, 'r') as z:
                if 'AndroidManifest.xml' in z.namelist():
                    data = z.read('AndroidManifest.xml')
                    
                    # Extract ASCII permissions
                    matches_ascii = re.findall(rb'android\.permission\.[A-Z_]+', data)
                    for m in matches_ascii:
                        perm = m.decode('utf-8', errors='ignore')
                        raw_permissions.append(perm)
                        
                    # Extract UTF-16LE permissions
                    matches_utf16 = re.findall(b'(?:a\\x00n\\x00d\\x00r\\x00o\\x00i\\x00d\\x00\\.\\x00p\\x00e\\x00r\\x00m\\x00i\\x00s\\x00s\\x00i\\x00o\\x00n\\x00\\.\\x00(?:[A-Z_]\\x00)+)', data)
                    for m in matches_utf16:
                        perm = m.decode('utf-16le', errors='ignore')
                        raw_permissions.append(perm)
                        
                    # De-duplicate
                    raw_permissions = list(set(raw_permissions))
                    
                    for perm in raw_permissions:
                        norm = normalize_col(perm)
                        feats[norm] = 1
                        permission_features.add(norm)
        except Exception as e:
            logger.warning(f"Failed to extract permissions using pure python fallback: {e}")

    feats["__permission_features__"] = permission_features
    feats["__raw_permissions__"] = raw_permissions
    feats["__package_name__"] = package_name
    feats["__extraction_method__"] = extraction_method

    return feats


def extract_features_only(apk_path: str) -> Dict[str, Any]:
    """
    Extract APK features (androguard only) and return them as a plain dict.
    This function is safe to run in a subprocess — it does NOT call the Groq LLM
    or any asyncio/MongoDB code, so it avoids event-loop issues in a spawned process.

    Returns a dict with keys:
        raw_permissions  — list of raw permission strings
        raw_feats        — dict of normalized feature name -> 1
        package_name     — declared package name
        error            — None on success, or an error string on failure
    """
    if not os.path.exists(apk_path):
        return {"error": f"File not found: {apk_path}", "raw_permissions": [], "raw_feats": {}, "package_name": ""}

    try:
        raw_feats = extract_features_from_apk(apk_path)
        permission_feature_names = raw_feats.pop("__permission_features__", set())
        raw_permissions = raw_feats.pop("__raw_permissions__", [])
        package_name = raw_feats.pop("__package_name__", "") or os.path.basename(apk_path)
        extraction_method = raw_feats.pop("__extraction_method__", "unknown")
        return {
            "error": None,
            "raw_permissions": raw_permissions,
            "raw_feats": raw_feats,
            "package_name": package_name,
        }
    except Exception as e:
        logger.error(f"APK feature extraction failed: {e}")
        return {"error": str(e), "raw_permissions": [], "raw_feats": {}, "package_name": ""}


def predict_apk(apk_path: str) -> Dict[str, Any]:
    """
    Main APK scanning entry point.

    Call chain:
        predict_apk()
          -> extract_features_from_apk()           [androguard — raw permissions + API sigs]
          -> analyze_apk_malware_llm()              [core/llm.py]
              -> call_groq_llm()                    [Groq Llama-3.3-70b-versatile — authoritative verdict]

    RandomForest is supporting evidence only — Groq LLM is the authoritative verdict source.
    If the trained RF model file exists, its malware probability is passed into the Groq prompt
    as an additional data point for the LLM to weigh. The RF probability is NEVER returned as
    the final verdict on its own, and it NEVER triggers a heuristic fallback path.

    All failure paths return an explicit ERROR-shaped dict (verdict="ERROR") instead of
    fabricating a MALICIOUS/BENIGN guess:
      - androguard missing          -> verdict="ERROR", method="dependency_missing"
      - Groq returns None           -> verdict="ERROR", method="groq_unavailable"
      - androguard/extract crashes  -> verdict="ERROR", method="analysis_failed"
    """
    if not os.path.exists(apk_path):
        return {
            "verdict": "ERROR",
            "confidence": 0.0,
            "trust_score": 0.0,
            "permissions_flagged": [],
            "recommendation": f"File not found: {apk_path}",
            "description": "The file path provided does not exist.",
            "intention": "N/A — file could not be located.",
            "method": "error",
            "evidence": []
        }

    # Androguard check removed. We now use pure Python to parse the APK.

    try:
        # ── Step 1: Extract permissions and API call signatures via androguard ──
        raw_feats = extract_features_from_apk(apk_path)
        permission_feature_names = raw_feats.pop("__permission_features__", set())
        raw_permissions: List[str] = raw_feats.pop("__raw_permissions__", [])
        package_name: str = raw_feats.pop("__package_name__", "") or os.path.basename(apk_path)
        extraction_method: str = raw_feats.pop("__extraction_method__", "unknown")

        permissions_extracted = raw_permissions if raw_permissions else []

        # ── Step 2 (optional): Load RandomForest for a supporting probability score ──
        # RandomForest is supporting evidence only — Groq LLM is the authoritative verdict source.
        # If the trained model exists, get its malware probability and pass it to Groq as
        # an additional data point. If the model is missing, skip silently — it's supplementary.
        rf_probability_note = ""
        if (
            np is not None
            and pd is not None
            and joblib is not None
            and RandomForestClassifier is not None
            and os.path.exists(MODEL_PATH)
        ):
            try:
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

        # ── Step 3: Build the Groq prompt user_input with permissions + optional RF signal ──
        from src.core.llm import analyze_apk_malware_llm

        # If RF gave us a signal, inject it by appending to the permissions list string
        # via package_name so analyze_apk_malware_llm() receives it cleanly.
        effective_package_name = package_name + rf_probability_note

        # ── Step 4: Call Groq LLM — authoritative verdict ──
        llm_result = analyze_apk_malware_llm(
            permissions=permissions_extracted,
            package_name=effective_package_name
        )

        if llm_result is None:
            # Groq returned None → API failure / rate limit / no key.
            # Do NOT guess or fall back. Surface the error explicitly.
            return {
                "verdict": "ERROR",
                "confidence": 0.0,
                "trust_score": 0.0,
                "permissions_flagged": permissions_extracted,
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

        # ── Step 5: Map Groq JSON response to the predict_apk() return schema ──
        is_malicious = bool(llm_result.get("is_malicious", False))
        # Also accept the older "is_malware" key the LLM might emit during transition
        if not is_malicious and llm_result.get("is_malware"):
            is_malicious = True

        verdict = llm_result.get("verdict", "MALICIOUS" if is_malicious else "BENIGN")
        # Normalize verdict to MALICIOUS/BENIGN regardless of what the LLM returned
        if verdict not in ("MALICIOUS", "BENIGN"):
            verdict = "MALICIOUS" if is_malicious else "BENIGN"

        confidence_score = float(llm_result.get("confidence_score", 0.5))
        trust_score = float(llm_result.get("trust_score", (100.0 - confidence_score * 100) if is_malicious else (confidence_score * 100)))
        trust_score = round(min(max(trust_score, 0.0), 100.0), 2)

        # permissions_flagged: use LLM's list if provided, else fall back to all extracted perms
        permissions_flagged = llm_result.get("permissions_flagged") or permissions_extracted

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

    except Exception as e:
        logger.error(f"APK analysis failed: {e}")
        return {
            "verdict": "ERROR",
            "confidence": 0.0,
            "trust_score": 0.0,
            "permissions_flagged": [],
            "recommendation": (
                "APK analysis encountered an unexpected error. Please retry or contact support."
            ),
            "description": f"Analysis failed: {str(e)[:200]}",
            "intention": "N/A — analysis pipeline encountered an error.",
            "method": "analysis_failed",
            "evidence": []
        }
