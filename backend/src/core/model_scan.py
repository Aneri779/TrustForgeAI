"""
model_scan.py — Centralised model_scan_history writer.

Every detection pipeline (voice, video, banking, recruitment, romance, apk)
calls insert_model_scan_history() after a scan completes.  This produces one
document per scan in the `model_scan_history` collection, which drives the
AI Models and Threat Analytics pages of the admin panel.
"""

import asyncio
import logging
from datetime import datetime, timezone
from typing import Optional

from .db import get_database
from .utils import generate_uuid

logger = logging.getLogger(__name__)


async def ensure_model_scan_indexes() -> None:
    """Create indexes on model_scan_history (idempotent — safe to call on startup)."""
    db = get_database()
    if db is None:
        return
    col = db.model_scan_history
    try:
        await col.create_index([("module", 1), ("created_at", -1)], background=True)
        await col.create_index([("user_id", 1), ("created_at", -1)], background=True)
        await col.create_index([("model_name", 1), ("created_at", -1)], background=True)
        await col.create_index([("risk_level", 1)], background=True)
        await col.create_index([("classification", 1)], background=True)
        await col.create_index([("status", 1)], background=True)
        logger.info("[OK] model_scan_history indexes ensured.")
    except Exception as exc:
        logger.warning(f"[WARN] Could not create model_scan_history indexes: {exc}")


async def insert_model_scan_history(
    *,
    user_id: Optional[str] = None,
    module: str,
    model_name: str,
    model_version: str = "1.0.0",
    llm_provider: Optional[str] = None,
    input_ref: str,
    trust_score: float,
    confidence: float,
    risk_level: str,
    classification: str,
    runtime_ms: int = 0,
    tokens_used: Optional[int] = None,
    cost_usd: Optional[float] = None,
    status: str = "success",
    error_message: Optional[str] = None,
    is_correct: Optional[bool] = None,
) -> None:
    """Insert one model_scan_history document. Never raises — failures are logged only."""
    db = get_database()
    if db is None:
        return
    doc = {
        "scan_id": generate_uuid(),
        "user_id": user_id or "Guest User",
        "module": module,
        "model_name": model_name,
        "model_version": model_version,
        "llm_provider": llm_provider or "gemini",
        "input_ref": input_ref,
        "trust_score": round(float(trust_score), 4),
        "confidence": round(float(confidence), 4),
        "risk_level": risk_level,
        "classification": classification,
        "is_correct": is_correct,
        "runtime_ms": int(runtime_ms),
        "tokens_used": tokens_used,
        "cost_usd": cost_usd,
        "status": status,
        "error_message": error_message,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    try:
        await db.model_scan_history.insert_one(doc)
    except Exception as exc:
        logger.error(f"[model_scan_history] Insert failed for {module}/{model_name}: {exc}")


def insert_model_scan_history_bg(**kwargs) -> None:
    """
    Fire-and-forget wrapper.  Call from sync or async context alike.
    Uses asyncio.get_running_loop() when inside an async context so the
    coroutine is scheduled on the already-running event loop.
    """
    try:
        loop = asyncio.get_running_loop()
        loop.create_task(insert_model_scan_history(**kwargs))
    except RuntimeError:
        # No running loop — best-effort schedule
        try:
            asyncio.run(insert_model_scan_history(**kwargs))
        except Exception as exc:
            logger.error(f"[model_scan_history] Background insert failed: {exc}")
