from typing import Dict, Any, Optional
import asyncio
from datetime import datetime, timezone
from src.core.db import get_database
from fastapi.encoders import jsonable_encoder

async def log_module_history(
    module: str,
    report_id: str,
    user_id: Optional[str] = None,
    input_ref: str = "",
    ml_model_result: Dict[str, Any] = {},
    llm_result: Optional[Dict[str, Any]] = None,
    llm_provider_used: Optional[str] = None,
    llm_model_name: Optional[str] = None,
    final_trust_score: float = 0.0,
    risk_level: str = "low",
    classification: str = "clean",
):
    """
    Asynchronously write to the module's *_history collection and update the user_history rollup.
    """
    db = get_database()
    if db is None:
        return

    now = datetime.now(timezone.utc).isoformat()
    uid = user_id or "Guest User"
    
    doc = {
        "report_id": report_id,
        "user_id": uid,
        "module": module,
        "input_ref": input_ref,
        "ml_model_result": jsonable_encoder(ml_model_result) if ml_model_result else {},
        "llm_result": jsonable_encoder(llm_result) if llm_result else None,
        "llm_provider_used": llm_provider_used,
        "llm_model_name": llm_model_name,
        "final_trust_score": float(final_trust_score),
        "risk_level": risk_level,
        "classification": classification,
        "analyzed_at": now
    }

    collection_name = f"{module}_history"
    
    try:
        # Insert into specific module history
        await db[collection_name].insert_one(doc)
        
        # Upsert into user_history for cross-module rollup
        update_op = {
            "$inc": {
                "total_scans": 1,
                f"module_counts.{module}": 1,
                f"risk_summary.{risk_level}": 1
            },
            "$set": {
                "last_scan_at": now
            },
            "$setOnInsert": {
                "user_id": uid
            }
        }
        
        await db.user_history.update_one(
            {"user_id": uid},
            update_op,
            upsert=True
        )
    except Exception as e:
        import logging
        logging.getLogger(__name__).error(f"Failed to log history for module {module}: {e}")

def log_module_history_bg(*args, **kwargs):
    """
    Schedule the history logging in the background.
    """
    try:
        loop = asyncio.get_running_loop()
        loop.create_task(log_module_history(*args, **kwargs))
    except RuntimeError:
        pass
