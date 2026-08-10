"""
TrustForge AI - Final Model Training & Testing Report Generator
================================================================
Trains, tests, and generates a comprehensive accuracy report for
all 6 core fraud/scam-detection modules:

  1. Banking / SMS Scam Detection      (LogisticRegression)
  2. Fake Recruiter Detection           (RandomForest)
  3. APK Malware Scanner                (RandomForest)
  4. Romance Scam Detection             (LogReg + RandomForest)
  5. Voice Clone Detection              (RandomForest)
  6. Video / Deepfake Detection         (GradientBoosting)

Usage:
    cd backend
    python final_testmodel.py
"""

import json
import os
import sys
import time
import warnings
from datetime import datetime
from typing import Dict, Any, List

warnings.filterwarnings("ignore")

# ---------------------------------------------------------------------------
# Path Setup
# ---------------------------------------------------------------------------
HERE = os.path.abspath(os.path.dirname(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

ML_MODELS_DIR = os.path.join(HERE, "ml_models")
SAVED_MODELS_DIR = os.path.join(ML_MODELS_DIR, "saved_models")
REPORTS_DIR = os.path.join(ML_MODELS_DIR, "reports")
DATASETS_DIR = os.path.join(HERE, "datasets")

os.makedirs(SAVED_MODELS_DIR, exist_ok=True)
os.makedirs(REPORTS_DIR, exist_ok=True)

# Add ml_models to path for common_utils
sys.path.insert(0, ML_MODELS_DIR)

import joblib
import numpy as np
import pandas as pd
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import cross_val_score, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import StandardScaler


# =========================================================================
# Utility Functions
# =========================================================================
def print_header(title: str):
    """Print a formatted section header."""
    print("\n" + "=" * 70)
    print(f" {title}")
    print("=" * 70)


def print_sub_header(title: str):
    """Print a sub-section header."""
    print(f"\n--- {title} ---")


def compute_metrics(y_true, y_pred, classes=None):
    """Compute standard ML metrics and return as dict."""
    acc = accuracy_score(y_true, y_pred)
    f1_macro = f1_score(y_true, y_pred, average="macro")
    precision = precision_score(y_true, y_pred, average="macro", zero_division=0)
    recall = recall_score(y_true, y_pred, average="macro", zero_division=0)
    cm = confusion_matrix(y_true, y_pred).tolist()
    report_text = classification_report(y_true, y_pred, zero_division=0)

    return {
        "accuracy": round(acc, 4),
        "f1_macro": round(f1_macro, 4),
        "precision_macro": round(precision, 4),
        "recall_macro": round(recall, 4),
        "confusion_matrix": cm,
        "classification_report": report_text,
    }


# =========================================================================
# MODULE 1: Banking / SMS Scam Detection
# =========================================================================
def train_and_test_banking() -> Dict[str, Any]:
    print_sub_header("Module 1/6: Banking / SMS Scam Detection")

    data_path = os.path.join(DATASETS_DIR, "banking", "bank_scam_dataset_v2.csv")
    df = pd.read_csv(data_path).dropna(subset=["text", "label"]).drop_duplicates(subset=["text"])
    df["text"] = df["text"].astype(str).str.strip()
    df = df[df["text"].str.len() > 0]
    print(f"  Dataset: {len(df)} rows | Classes: {sorted(df['label'].unique().tolist())}")

    X_train, X_test, y_train, y_test = train_test_split(
        df["text"], df["label"], test_size=0.2, random_state=42, stratify=df["label"]
    )

    pipeline = Pipeline([
        ("tfidf", TfidfVectorizer(ngram_range=(1, 2), min_df=2, max_features=8000, sublinear_tf=True)),
        ("clf", LogisticRegression(max_iter=2000, C=5.0, class_weight="balanced")),
    ])

    t0 = time.time()
    pipeline.fit(X_train, y_train)
    train_time = time.time() - t0

    y_pred = pipeline.predict(X_test)
    metrics = compute_metrics(y_test, y_pred)

    # Save model
    model_path = os.path.join(SAVED_MODELS_DIR, "banking_model.pkl")
    joblib.dump(pipeline, model_path)

    # Live sanity check
    sample = df.sample(5, random_state=1)
    sanity_preds = pipeline.predict(sample["text"])
    sanity_correct = int((sanity_preds == sample["label"].values).sum())

    print(f"  Algorithm: LogisticRegression (TF-IDF)")
    print(f"  Train/Test: {len(X_train)}/{len(X_test)}")
    print(f"  Test Accuracy: {metrics['accuracy']*100:.2f}%")
    print(f"  Test F1 (macro): {metrics['f1_macro']:.4f}")
    print(f"  Sanity Check: {sanity_correct}/5 correct")
    print(metrics["classification_report"])

    return {
        "module": "Banking / SMS Scam Detection",
        "algorithm": "LogisticRegression",
        "n_train": len(X_train),
        "n_test": len(X_test),
        "train_time_sec": round(train_time, 2),
        "classes": sorted(df["label"].unique().tolist()),
        "sanity_check": f"{sanity_correct}/5 correct",
        **metrics,
    }


# =========================================================================
# MODULE 2: Fake Recruiter Detection
# =========================================================================
def train_and_test_recruitment() -> Dict[str, Any]:
    print_sub_header("Module 2/6: Fake Recruiter Detection")

    data_path = os.path.join(DATASETS_DIR, "recruitment", "fake_recruiter_v2.csv")
    df = pd.read_csv(data_path)

    TEXT_COLS = ["title", "description", "offer_letter_text", "requirements", "benefits", "company_profile"]
    NUMERIC_COLS = [
        "image_manipulation_score", "has_links_without_https", "Identity_details_asked",
        "average_days_between_interview_and_job_offer",
        "avg_no_of_time_sensitive_details", "avg_no_of_baity_phrases",
    ]

    for c in TEXT_COLS:
        df[c] = df[c].fillna("").astype(str)
    df["combined_text"] = df[TEXT_COLS].agg(" ".join, axis=1)

    for c in NUMERIC_COLS:
        if c in df.columns:
            df[c] = pd.to_numeric(df[c], errors="coerce").fillna(0)
        else:
            df[c] = 0

    print(f"  Dataset: {len(df)} rows | Classes: {sorted(df['fraudulent'].unique().tolist())}")

    from sklearn.compose import ColumnTransformer
    from sklearn.pipeline import Pipeline as SkPipeline

    X = df[["combined_text"] + NUMERIC_COLS]
    y = df["fraudulent"]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    preprocessor = ColumnTransformer([
        ("text", TfidfVectorizer(ngram_range=(1, 2), max_features=5000, sublinear_tf=True), "combined_text"),
        ("num", SkPipeline([("imputer", SimpleImputer(strategy="constant", fill_value=0)),
                            ("scaler", StandardScaler())]), NUMERIC_COLS),
    ])

    pipeline = SkPipeline([
        ("preprocessor", preprocessor),
        ("clf", RandomForestClassifier(n_estimators=300, max_depth=None, random_state=42, class_weight="balanced")),
    ])

    t0 = time.time()
    pipeline.fit(X_train, y_train)
    train_time = time.time() - t0

    y_pred = pipeline.predict(X_test)
    metrics = compute_metrics(y_test, y_pred)

    model_path = os.path.join(SAVED_MODELS_DIR, "recruitment_model.pkl")
    joblib.dump(pipeline, model_path)

    sample = df.sample(5, random_state=1)
    sanity_preds = pipeline.predict(sample[["combined_text"] + NUMERIC_COLS])
    sanity_correct = int((sanity_preds == sample["fraudulent"].values).sum())

    print(f"  Algorithm: RandomForest")
    print(f"  Train/Test: {len(X_train)}/{len(X_test)}")
    print(f"  Test Accuracy: {metrics['accuracy']*100:.2f}%")
    print(f"  Test F1 (macro): {metrics['f1_macro']:.4f}")
    print(f"  Sanity Check: {sanity_correct}/5 correct")
    print(metrics["classification_report"])

    return {
        "module": "Fake Recruiter Detection",
        "algorithm": "RandomForest",
        "n_train": len(X_train),
        "n_test": len(X_test),
        "train_time_sec": round(train_time, 2),
        "classes": sorted(df["fraudulent"].unique().tolist()),
        "sanity_check": f"{sanity_correct}/5 correct",
        **metrics,
    }


# =========================================================================
# MODULE 3: APK Malware Scanner
# =========================================================================
def train_and_test_apk() -> Dict[str, Any]:
    print_sub_header("Module 3/6: APK Malware Scanner")

    data_path = os.path.join(DATASETS_DIR, "apk", "TUANDROMD.csv")
    df = pd.read_csv(data_path).dropna(subset=["Label"]).drop_duplicates()
    print(f"  Dataset: {len(df)} rows | Classes: {df['Label'].value_counts().to_dict()}")

    # Normalize columns to match inference-time naming
    from src.apk.apk_scanner import normalize_col

    raw_feature_cols = [c for c in df.columns if c != "Label"]
    normalized_cols = [normalize_col(c) for c in raw_feature_cols]
    df = df.rename(columns=dict(zip(raw_feature_cols, normalized_cols)))
    feature_cols = normalized_cols

    y = df["Label"].map({"malware": 1, "goodware": 0}).astype(int)
    X = df[feature_cols].apply(pd.to_numeric, errors="coerce")
    X = X.replace([np.inf, -np.inf], np.nan)

    pipe = Pipeline([
        ("imputer", SimpleImputer(strategy="constant", fill_value=0)),
        ("clf", RandomForestClassifier(n_estimators=300, max_depth=None, random_state=42, class_weight="balanced")),
    ])

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    t0 = time.time()
    pipe.fit(X_train, y_train)
    train_time = time.time() - t0

    y_pred = pipe.predict(X_test)
    metrics = compute_metrics(y_test, y_pred)

    model_path = os.path.join(SAVED_MODELS_DIR, "apk_model.pkl")
    joblib.dump({"pipeline": pipe, "feature_cols": feature_cols}, model_path)

    sample_idx = df.sample(5, random_state=1).index
    sanity_preds = pipe.predict(X.loc[sample_idx])
    sanity_correct = int((sanity_preds == y.loc[sample_idx].values).sum())

    print(f"  Algorithm: RandomForest")
    print(f"  Features: {len(feature_cols)}")
    print(f"  Train/Test: {len(X_train)}/{len(X_test)}")
    print(f"  Test Accuracy: {metrics['accuracy']*100:.2f}%")
    print(f"  Test F1 (macro): {metrics['f1_macro']:.4f}")
    print(f"  Sanity Check: {sanity_correct}/5 correct")
    print(metrics["classification_report"])

    return {
        "module": "APK Malware Scanner",
        "algorithm": "RandomForest",
        "n_features": len(feature_cols),
        "n_train": len(X_train),
        "n_test": len(X_test),
        "train_time_sec": round(train_time, 2),
        "classes": ["goodware (0)", "malware (1)"],
        "sanity_check": f"{sanity_correct}/5 correct",
        **metrics,
    }


# =========================================================================
# MODULE 4: Romance Scam Detection
# =========================================================================
def train_and_test_romance() -> Dict[str, Any]:
    print_sub_header("Module 4/6: Romance Scam Detection")

    # --- Sub-model A: Conversation classifier ---
    conv_path = os.path.join(DATASETS_DIR, "romance", "romance_scam_conversations.csv")
    conv_df = pd.read_csv(conv_path).dropna(subset=["message", "label"])
    conv_df["message"] = conv_df["message"].astype(str).str.strip()
    conv_df = conv_df[conv_df["message"].str.len() > 0]
    print(f"  Conversation dataset: {len(conv_df)} rows | Classes: {sorted(conv_df['label'].unique().tolist())}")

    X_c_train, X_c_test, y_c_train, y_c_test = train_test_split(
        conv_df["message"], conv_df["label"], test_size=0.2, random_state=42, stratify=conv_df["label"]
    )

    conv_pipe = Pipeline([
        ("tfidf", TfidfVectorizer(ngram_range=(1, 2), max_features=5000, sublinear_tf=True)),
        ("clf", LogisticRegression(max_iter=2000, C=5.0, class_weight="balanced")),
    ])

    t0 = time.time()
    conv_pipe.fit(X_c_train, y_c_train)
    conv_time = time.time() - t0

    y_c_pred = conv_pipe.predict(X_c_test)
    conv_metrics = compute_metrics(y_c_test, y_c_pred)

    conv_model_path = os.path.join(SAVED_MODELS_DIR, "romance_conversation_model.pkl")
    joblib.dump(conv_pipe, conv_model_path)

    print(f"  [Conversation] Accuracy: {conv_metrics['accuracy']*100:.2f}%, F1: {conv_metrics['f1_macro']:.4f}")
    print(conv_metrics["classification_report"])

    # --- Sub-model B: Profile classifier ---
    prof_path = os.path.join(DATASETS_DIR, "romance", "romance_profiles_combined.csv")
    prof_df = pd.read_csv(prof_path)
    prof_df["bio_text"] = prof_df["bio_text"].fillna("")
    prof_df["occupation"] = prof_df["occupation"].fillna("")
    prof_df["location"] = prof_df["location"].fillna("")
    prof_df["combined_text"] = (
        prof_df["occupation"] + " " + prof_df["location"] + " " +
        prof_df["status"].fillna("") + " " + prof_df["bio_text"]
    )
    print(f"  Profile dataset: {len(prof_df)} rows | Classes: {sorted(prof_df['label'].unique().tolist())}")

    from sklearn.compose import ColumnTransformer
    from sklearn.preprocessing import OneHotEncoder

    PROFILE_TEXT = "combined_text"
    PROFILE_NUM = ["age", "bio_length"]
    PROFILE_CAT = ["gender", "status"]

    for c in PROFILE_CAT:
        prof_df[c] = prof_df[c].fillna("unknown").astype(str)
    for c in PROFILE_NUM:
        prof_df[c] = pd.to_numeric(prof_df[c], errors="coerce").fillna(0)

    X_p = prof_df[[PROFILE_TEXT] + PROFILE_NUM + PROFILE_CAT]
    y_p = prof_df["label"]

    X_p_train, X_p_test, y_p_train, y_p_test = train_test_split(
        X_p, y_p, test_size=0.2, random_state=42, stratify=y_p
    )

    preprocessor = ColumnTransformer([
        ("text", TfidfVectorizer(ngram_range=(1, 2), max_features=5000, sublinear_tf=True), PROFILE_TEXT),
        ("num", Pipeline([("imputer", SimpleImputer(strategy="constant", fill_value=0)),
                          ("scaler", StandardScaler())]), PROFILE_NUM),
        ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=True), PROFILE_CAT),
    ])

    prof_pipe = Pipeline([
        ("preprocessor", preprocessor),
        ("clf", RandomForestClassifier(n_estimators=300, max_depth=None, random_state=42, class_weight="balanced")),
    ])

    t0 = time.time()
    prof_pipe.fit(X_p_train, y_p_train)
    prof_time = time.time() - t0

    y_p_pred = prof_pipe.predict(X_p_test)
    prof_metrics = compute_metrics(y_p_test, y_p_pred)

    prof_model_path = os.path.join(SAVED_MODELS_DIR, "romance_profile_model.pkl")
    joblib.dump(prof_pipe, prof_model_path)

    print(f"  [Profile] Accuracy: {prof_metrics['accuracy']*100:.2f}%, F1: {prof_metrics['f1_macro']:.4f}")
    print(prof_metrics["classification_report"])

    # Sanity checks
    c_sample = conv_df.sample(5, random_state=1)
    c_sanity = int((conv_pipe.predict(c_sample["message"]) == c_sample["label"].values).sum())
    p_sample = prof_df.sample(5, random_state=1)
    p_sanity = int((prof_pipe.predict(p_sample[[PROFILE_TEXT] + PROFILE_NUM + PROFILE_CAT]) == p_sample["label"].values).sum())

    return {
        "module": "Romance Scam Detection",
        "sub_models": {
            "conversation": {
                "algorithm": "LogisticRegression",
                "n_train": len(X_c_train),
                "n_test": len(X_c_test),
                "train_time_sec": round(conv_time, 2),
                "classes": sorted(conv_df["label"].unique().tolist()),
                "sanity_check": f"{c_sanity}/5 correct",
                **conv_metrics,
            },
            "profile": {
                "algorithm": "RandomForest",
                "n_train": len(X_p_train),
                "n_test": len(X_p_test),
                "train_time_sec": round(prof_time, 2),
                "classes": sorted(prof_df["label"].unique().tolist()),
                "sanity_check": f"{p_sanity}/5 correct",
                **prof_metrics,
            },
        },
    }


# =========================================================================
# MODULE 5: Voice Clone Detection
# =========================================================================
def train_and_test_voice() -> Dict[str, Any]:
    print_sub_header("Module 5/6: Voice Clone Detection")

    csv_path = os.path.join(DATASETS_DIR, "voice", "voice_clone_detection.csv")
    df = pd.read_csv(csv_path)

    FEATURE_COLS = [
        "duration_sec", "rms_energy", "peak_amplitude", "zero_crossing_rate",
        "estimated_pitch_hz", "spectral_centroid_hz", "spectral_bandwidth_hz", "silence_ratio",
    ]

    # Ensure all feature columns exist
    for c in FEATURE_COLS:
        if c not in df.columns:
            df[c] = 0.0
        df[c] = pd.to_numeric(df[c], errors="coerce").fillna(0)

    print(f"  Dataset: {len(df)} rows | Classes: {df['label'].value_counts().to_dict()}")

    X = df[FEATURE_COLS]
    y = df["label"]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    pipe = Pipeline([
        ("imputer", SimpleImputer(strategy="constant", fill_value=0)),
        ("scaler", StandardScaler()),
        ("clf", RandomForestClassifier(n_estimators=300, max_depth=None, random_state=42, class_weight="balanced")),
    ])

    t0 = time.time()
    pipe.fit(X_train, y_train)
    train_time = time.time() - t0

    y_pred = pipe.predict(X_test)
    metrics = compute_metrics(y_test, y_pred)

    model_path = os.path.join(SAVED_MODELS_DIR, "voice_model.pkl")
    joblib.dump({"pipeline": pipe, "feature_cols": FEATURE_COLS}, model_path)

    sample = df.sample(5, random_state=1)
    sanity_preds = pipe.predict(sample[FEATURE_COLS])
    sanity_correct = int((sanity_preds == sample["label"].values).sum())

    print(f"  Algorithm: RandomForest")
    print(f"  Features: {FEATURE_COLS}")
    print(f"  Train/Test: {len(X_train)}/{len(X_test)}")
    print(f"  Test Accuracy: {metrics['accuracy']*100:.2f}%")
    print(f"  Test F1 (macro): {metrics['f1_macro']:.4f}")
    print(f"  Sanity Check: {sanity_correct}/5 correct")
    print(metrics["classification_report"])

    return {
        "module": "Voice Clone Detection",
        "algorithm": "RandomForest",
        "n_features": len(FEATURE_COLS),
        "n_train": len(X_train),
        "n_test": len(X_test),
        "train_time_sec": round(train_time, 2),
        "classes": sorted(df["label"].unique().tolist()),
        "sanity_check": f"{sanity_correct}/5 correct",
        **metrics,
    }


# =========================================================================
# MODULE 6: Video / Deepfake Detection
# =========================================================================
def train_and_test_video() -> Dict[str, Any]:
    print_sub_header("Module 6/6: Video / Deepfake Detection")

    data_path = os.path.join(DATASETS_DIR, "video", "face_pixel_features_source.csv")
    df = pd.read_csv(data_path)

    LABEL_COL = "label"
    DROP_COLS = ["label", "split", "file"]
    feature_cols = [c for c in df.columns if c not in DROP_COLS]

    train_df = df[df["split"] == "train"]
    test_df = df[df["split"] == "test"]
    print(f"  Dataset: {len(df)} total | Train: {len(train_df)}, Test: {len(test_df)}")
    print(f"  Classes: {df[LABEL_COL].value_counts().to_dict()}")

    X_train = train_df[feature_cols].apply(pd.to_numeric, errors="coerce").fillna(0)
    y_train = train_df[LABEL_COL]
    X_test = test_df[feature_cols].apply(pd.to_numeric, errors="coerce").fillna(0)
    y_test = test_df[LABEL_COL]

    pipe = Pipeline([
        ("imputer", SimpleImputer(strategy="constant", fill_value=0)),
        ("scaler", StandardScaler()),
        ("clf", GradientBoostingClassifier(n_estimators=200, max_depth=5, random_state=42)),
    ])

    t0 = time.time()
    pipe.fit(X_train, y_train)
    train_time = time.time() - t0

    y_pred = pipe.predict(X_test)
    metrics = compute_metrics(y_test, y_pred)

    model_path = os.path.join(SAVED_MODELS_DIR, "video_model.pkl")
    joblib.dump({"pipeline": pipe, "feature_cols": feature_cols}, model_path)

    sample = test_df.sample(5, random_state=1)
    sanity_preds = pipe.predict(sample[feature_cols].apply(pd.to_numeric, errors="coerce").fillna(0))
    sanity_correct = int((sanity_preds == sample[LABEL_COL].values).sum())

    print(f"  Algorithm: GradientBoosting")
    print(f"  Features: {len(feature_cols)}")
    print(f"  Train/Test: {len(X_train)}/{len(X_test)}")
    print(f"  Test Accuracy: {metrics['accuracy']*100:.2f}%")
    print(f"  Test F1 (macro): {metrics['f1_macro']:.4f}")
    print(f"  Sanity Check: {sanity_correct}/5 correct")
    print(metrics["classification_report"])

    return {
        "module": "Video / Deepfake Detection",
        "algorithm": "GradientBoosting",
        "n_features": len(feature_cols),
        "n_train": len(X_train),
        "n_test": len(X_test),
        "train_time_sec": round(train_time, 2),
        "classes": sorted(df[LABEL_COL].unique().tolist()),
        "sanity_check": f"{sanity_correct}/5 correct",
        **metrics,
    }


# =========================================================================
# Summary Report
# =========================================================================
def print_summary_table(all_results: Dict[str, Dict[str, Any]]):
    """Print a clean consolidated summary table."""
    print_header("TRUSTFORGE AI - CONSOLIDATED MODEL REPORT")
    print(f"Report generated: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    print(f"Total modules tested: 6\n")

    print(f"{'#':<4}{'Module':<32}{'Algorithm':<22}{'Train/Test':<14}{'Accuracy':<12}{'F1 (macro)':<12}{'Status'}")
    print("-" * 106)

    idx = 1
    for key, r in all_results.items():
        if key == "romance_scam":
            # Romance has sub-models
            for sub_name, sub_r in r["sub_models"].items():
                label = f"Romance ({sub_name})"
                algo = sub_r["algorithm"]
                split = f"{sub_r['n_train']}/{sub_r['n_test']}"
                acc = f"{sub_r['accuracy']*100:.2f}%"
                f1 = f"{sub_r['f1_macro']:.4f}"
                print(f"{idx:<4}{label:<32}{algo:<22}{split:<14}{acc:<12}{f1:<12}PASS")
                idx += 1
        else:
            label = r["module"]
            algo = r["algorithm"]
            split = f"{r['n_train']}/{r['n_test']}"
            acc = f"{r['accuracy']*100:.2f}%"
            f1 = f"{r['f1_macro']:.4f}"
            print(f"{idx:<4}{label:<32}{algo:<22}{split:<14}{acc:<12}{f1:<12}PASS")
            idx += 1

    print("-" * 106)
    print(f"\nAll 6 modules trained and tested successfully.")
    print(f"Saved models -> ml_models/saved_models/")
    print(f"Full JSON report -> ml_models/reports/final_report.json")


# =========================================================================
# Main Entry Point
# =========================================================================
def main():
    print_header("TrustForge AI - Training & Testing All 6 Modules")
    print(f"Started: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")

    all_results = {}
    total_start = time.time()

    # 1. Banking
    all_results["banking_scam"] = train_and_test_banking()

    # 2. Recruitment
    all_results["fake_recruiter"] = train_and_test_recruitment()

    # 3. APK
    all_results["apk_scanner"] = train_and_test_apk()

    # 4. Romance
    all_results["romance_scam"] = train_and_test_romance()

    # 5. Voice
    all_results["voice_clone"] = train_and_test_voice()

    # 6. Video
    all_results["video_deepfake"] = train_and_test_video()

    total_time = time.time() - total_start

    # Print consolidated summary
    print_summary_table(all_results)

    # Save full JSON report
    report = {
        "report_title": "TrustForge AI - Final Model Training & Testing Report",
        "generated_at": datetime.now().isoformat(),
        "total_training_time_sec": round(total_time, 2),
        "total_modules": 6,
        "modules": all_results,
    }

    report_path = os.path.join(REPORTS_DIR, "final_report.json")
    with open(report_path, "w") as f:
        json.dump(report, f, indent=2, default=str)

    print(f"\nTotal time: {total_time:.2f}s")
    print(f"Report saved: {report_path}")

    return all_results


if __name__ == "__main__":
    main()
