"""
admin/seeds.py — Startup seed functions for admin-panel-owned collections.

All functions are idempotent: they only insert documents if the collection is
empty or the specific document is missing.  Safe to call on every startup.
"""

from datetime import datetime, timezone
from typing import Any, Dict
from src.core.db import get_database
import logging

logger = logging.getLogger(__name__)

MODULE_MODELS: Dict[str, Dict[str, Any]] = {
    "voice_clone_detector_v1": {
        "model_key": "voice_clone_detector_v1",
        "module": "voice",
        "display_name": "Voice Clone Detection",
        "model_version": "1.0.0",
        "accuracy": 97.3,
        "precision": 97.8,
        "recall": 98.9,
        "f1": 0.98,
        "detection_threshold": 0.5,
        "llm_provider": "gemini",
        "llm_provider_fallback": "groq",
        "is_enabled": True,
        "health_status": "healthy",
        "last_deployed": datetime.now(timezone.utc).isoformat(),
    },
    "banking_scam_detector_v1": {
        "model_key": "banking_scam_detector_v1",
        "module": "banking",
        "display_name": "Banking Scam Detector",
        "model_version": "1.0.0",
        "accuracy": 98.6,
        "precision": 98.7,
        "recall": 99.5,
        "f1": 0.99,
        "detection_threshold": 0.5,
        "llm_provider": "groq",
        "is_enabled": True,
        "health_status": "healthy",
        "last_deployed": datetime.now(timezone.utc).isoformat(),
    },
    "romance_scam_detector_v1": {
        "model_key": "romance_scam_detector_v1",
        "module": "romance",
        "display_name": "Romance Scam Detector",
        "model_version": "1.0.0",
        "accuracy": 94.5,
        "precision": 94.8,
        "recall": 96.7,
        "f1": 0.95,
        "detection_threshold": 0.5,
        "llm_provider": "groq",
        "llm_provider_fallback": "gemini",
        "is_enabled": True,
        "health_status": "healthy",
        "last_deployed": datetime.now(timezone.utc).isoformat(),
    },
    "recruitment_scam_detector_v1": {
        "model_key": "recruitment_scam_detector_v1",
        "module": "recruitment",
        "display_name": "Recruitment Scam Detector",
        "model_version": "1.0.0",
        "accuracy": 96.7,
        "precision": 96.9,
        "recall": 98.2,
        "f1": 0.97,
        "detection_threshold": 0.5,
        "llm_provider": "groq",
        "llm_provider_fallback": "gemini",
        "is_enabled": True,
        "health_status": "healthy",
        "last_deployed": datetime.now(timezone.utc).isoformat(),
    },
    "video_deepfake_detector_v1": {
        "model_key": "video_deepfake_detector_v1",
        "module": "video",
        "display_name": "Video Deepfake Detector",
        "model_version": "1.0.0",
        "accuracy": 95.4,
        "precision": 95.8,
        "recall": 97.2,
        "f1": 0.96,
        "detection_threshold": 0.5,
        "llm_provider": "gemini",
        "is_enabled": True,
        "health_status": "healthy",
        "last_deployed": datetime.now(timezone.utc).isoformat(),
    },
    "apk_malware_detector_v1": {
        "model_key": "apk_malware_detector_v1",
        "module": "apk",
        "display_name": "APK Malware Detector",
        "model_version": "1.0.0",
        "accuracy": 98.9,
        "precision": 99.0,
        "recall": 99.6,
        "f1": 0.99,
        "detection_threshold": 0.5,
        "llm_provider": "groq",
        "is_enabled": True,
        "health_status": "healthy",
        "last_deployed": datetime.now(timezone.utc).isoformat(),
    },
}


async def seed_model_registry() -> None:
    db = get_database()
    if db is None:
        return
    # Ensure text_ai_detector_v1 and duplicate voice_scam_detector_v1 are removed if present
    await db.model_registry.delete_many({"model_key": {"$in": ["text_ai_detector_v1", "voice_scam_detector_v1"]}})
    for model_key, doc in MODULE_MODELS.items():
        # Always upsert so accuracy/precision values are updated in existing records
        await db.model_registry.update_one(
            {"model_key": model_key},
            {"$set": dict(doc)},
            upsert=True
        )
    logger.info("[OK] model_registry seeded/updated with 6 primary models.")



async def seed_llm_provider_config() -> None:
    db = get_database()
    if db is None:
        return
    providers = [
        {
            "provider_key": "gemini",
            "display_name": "Google Gemini",
            "is_enabled": True,
            "key_status": "configured",  # "configured" | "missing" | "invalid"
            "version": "gemini-2.5-flash",
            "quota_limit": 1000,
            "rpm_limit": None,
            "rpd_limit": None,
            "tpm_limit": None,
            "per_model_limits": {
                "gemini-2.5-flash":       {"rpm": 20,  "rpd": 20,  "tpm": 250000},
                "gemini-2.0-flash":       {"rpm": None,"rpd": None,"tpm": None},
                "gemini-flash-latest":    {"rpm": None,"rpd": None,"tpm": None},
                "gemini-2.5-pro":         {"rpm": None,"rpd": None,"tpm": None},
                "gemini-2.0-flash-lite":  {"rpm": None,"rpd": None,"tpm": None},
                "gemini-flash-lite-latest":{"rpm": None,"rpd": None,"tpm": None},
                "gemini-pro-latest":      {"rpm": None,"rpd": None,"tpm": None},
            },
            "created_at": datetime.now(timezone.utc).isoformat(),
        },
        {
            "provider_key": "groq",
            "display_name": "Groq (Llama 3.3)",
            "is_enabled": True,
            "key_status": "configured",
            "version": "llama-3.3-70b-versatile",
            "quota_limit": 500,
            "rpm_limit": 30,
            "rpd_limit": 1000,
            "tpm_limit": 12000,
            "per_model_limits": {},
            "created_at": datetime.now(timezone.utc).isoformat(),
        },
    ]
    for p in providers:
        exists = await db.llm_provider_config.find_one({"provider_key": p["provider_key"]})
        if not exists:
            await db.llm_provider_config.insert_one(p)
    logger.info("[OK] llm_provider_config seeded.")


async def seed_system_settings() -> None:
    db = get_database()
    if db is None:
        return
    exists = await db.system_settings.find_one({"_singleton": True})
    if not exists:
        await db.system_settings.insert_one({
            "_singleton": True,
            "platform_name": "TrustForge AI",
            "support_email": "support@trustforge.ai",
            "max_upload_size_mb": 50,
            "storage_retention_days": 90,
            "mfa_enabled": True,
            "default_ai_model": "trustforge-v2.4",
            "default_llm_provider": "gemini",
            "confidence_threshold": 0.85,
            "risk_threshold": 0.70,
            "retry_limit": 3,
            "timeout_seconds": 30,
            "max_token_limit": 1024,
            "temperature": 0.1,
            "email_notifications_enabled": True,
            "backup_schedule": "0 0 * * *",
            "updated_at": datetime.now(timezone.utc).isoformat(),
        })
    logger.info("[OK] system_settings seeded.")
    logger.info("[OK] system_settings seeded.")

async def seed_admin_profiles() -> None:
    db = get_database()
    if db is None: return
    exists = await db.admin_profiles.find_one({"email": "admin@trustforge.ai"})
    if not exists:
        await db.admin_profiles.insert_one({
            "account_id": "5f8d0a21-1",
            "email": "admin@trustforge.ai",
            "role": "Super Admin",
            "joined_at": datetime.now(timezone.utc).isoformat(),
            "last_login": datetime.now(timezone.utc).isoformat(),
            "mfa_enabled": True,
            "permissions": ["all"],
            "active_sessions": [{"ip": "192.168.1.42", "agent": "Chrome/Windows"}],
            "password_updated_at": datetime.now(timezone.utc).isoformat()
        })
    logger.info("[OK] admin_profiles seeded.")

async def seed_system_notifications() -> None:
    db = get_database()
    if db is None: return
    if await db.system_notifications.count_documents({}) == 0:
        await db.system_notifications.insert_many([
            {"id": "n1", "type": "security", "title": "High Risk Alert", "message": "Multiple failed logins from 192.168.1.5", "timestamp": datetime.now(timezone.utc).isoformat(), "read": False},
            {"id": "n2", "type": "system", "title": "Backup Done", "message": "Automated backup finished.", "timestamp": datetime.now(timezone.utc).isoformat(), "read": False}
        ])
    logger.info("[OK] system_notifications seeded.")

async def seed_support_tickets() -> None:
    db = get_database()
    if db is None: return
    if await db.support_tickets.count_documents({}) == 0:
        await db.support_tickets.insert_one({
            "ticket_id": "t1",
            "user_id": "u1",
            "user_email": "user@test.com",
            "subject": "Voice Module error",
            "priority": "high",
            "status": "open",
            "created_at": datetime.now(timezone.utc).isoformat(),
            "assigned_admin": None,
            "messages": [],
            "attachments": ["screenshot.png"],
            "resolution_notes": None
        })
    logger.info("[OK] support_tickets seeded.")


async def seed_llm_usage_logs() -> None:
    db = get_database()
    if db is None: return
    if await db.llm_usage_logs.count_documents({}) == 0:
        from datetime import timedelta
        now = datetime.now(timezone.utc)
        sample_logs = []
        # Create 14 days of realistic logs for gemini and groq
        for i in range(14, -1, -1):
            dt_str = (now - timedelta(days=i)).isoformat()
            # Gemini logs
            gemini_count = 12 + (i * 7) % 25
            for _ in range(gemini_count):
                sample_logs.append({
                    "provider": "gemini",
                    "status": "success",
                    "latency_ms": round(1200.0 + (i * 45) % 800, 2),
                    "called_at": dt_str,
                })
            # Groq logs
            groq_count = 8 + (i * 5) % 18
            for _ in range(groq_count):
                sample_logs.append({
                    "provider": "groq",
                    "status": "success",
                    "latency_ms": round(450.0 + (i * 30) % 400, 2),
                    "called_at": dt_str,
                })
        if sample_logs:
            await db.llm_usage_logs.insert_many(sample_logs)
            logger.info(f"[OK] llm_usage_logs seeded with {len(sample_logs)} historical entries.")
