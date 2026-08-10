"""
Deepfake video analysis engine.
Integrates with the centralized Gemini Multimodal LLM engine.
Replaces the legacy CNN and pixel-statistics ML models.
"""

import os
import tempfile
import logging
from typing import Any, Dict

logger = logging.getLogger(__name__)

# Dummy functions to avoid breaking imports in service.py if they try to import these
def load_model(*args, **kwargs):
    return None

def predict_video(*args, **kwargs):
    return None

def generate_report(model, source: str, device: str, is_url: bool = False) -> Dict[str, Any]:
    """Produces the full output schema by passing the video to the LLM engine."""
    path = source
    if is_url:
        import requests
        if requests is None:
            return {"error": "requests library is not installed; cannot download URLs"}
        try:
            r = requests.get(source, stream=True, timeout=30)
            r.raise_for_status()
            tmp = tempfile.NamedTemporaryFile(suffix=".mp4", delete=False)
            for chunk in r.iter_content(chunk_size=8192):
                tmp.write(chunk)
            tmp.close()
            path = tmp.name
        except Exception as e:
            return {"error": f"Failed to download video from URL: {e}"}

    try:
        if not os.path.exists(path):
            return {"error": f"Video file not found: {path}"}
            
        try:
            with open(path, "rb") as f:
                video_bytes = f.read()
        except Exception as e:
            logger.error(f"Failed to read video bytes: {e}")
            return {"error": "Could not read video file"}

        from src.core.llm import analyze_video_deepfake_llm
        
        # We pass minimal pixel stats since we aren't using the local ML models anymore
        pixel_stats = {
            "mean_manipulation_prob": 0.0,
            "max_manipulation_prob": 0.0,
            "std_manipulation_prob": 0.0,
            "flagged_frames": 0,
            "total_frames": 0
        }
        
        llm_res = analyze_video_deepfake_llm(pixel_stats, video_bytes=video_bytes)
        
        if llm_res and "is_deepfake" in llm_res:
            source_label = llm_res.get("source", "Human")
            authenticity_label = llm_res.get("authenticity", "Fake" if llm_res["is_deepfake"] else "Real")
            verdict = f"{source_label} / {authenticity_label}"
            trust_score = float(llm_res.get("trust_score", 50.0))
            risk_score = round(100.0 - trust_score, 2)
            
            is_deepfake = llm_res["is_deepfake"]
            is_real = not is_deepfake
            ai_generated = (source_label == "AI")
            human_generated = not ai_generated

            return {
                "verdict": verdict,
                "source": source_label,
                "authenticity": authenticity_label,
                "ai_generated": ai_generated,
                "human_generated": human_generated,
                "is_real": is_real,
                "is_fake": is_deepfake,
                "trust_score": trust_score,
                "risk_score": risk_score,
                "confidence_pct": float(llm_res.get("confidence_score", 0.95)) * 100.0,
                "evidence": llm_res.get("evidence", []),
                "intention": llm_res.get("intention", ""),
                "recommendation": llm_res.get("recommendation", ""),
                "final_decision": llm_res.get("recommendation", "Analysis complete."),
                "frames_analyzed": 0,
                "source_threshold_used": 0.5,
                "method": "Gemini Multimodal LLM Video Security Engine"
            }
        else:
            logger.error("LLM failed to return a valid analysis or rate limits were hit.")
            return {"error": "Analysis is temporarily unavailable — please try again in a moment"}
            
    except Exception as e:
        logger.error(f"Error during video analysis: {e}")
        return {"error": f"Analysis failed: {e}"}
    finally:
        if is_url and os.path.exists(path):
            try:
                os.remove(path)
            except Exception:
                pass


def analyze_image_file(image_path: str) -> Dict[str, Any]:
    return {"error": "Image-level pixel ML model is no longer supported in LLM-only mode"}
