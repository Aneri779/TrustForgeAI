"""
TrustForgeAI Backend - FastAPI Application Entry Point.
Registers all module routers and configures middleware.
"""

# Patch passlib bcrypt compatibility for Python 3.14+
import bcrypt
if not hasattr(bcrypt, "__about__"):
    class About:
        __version__ = getattr(bcrypt, "__version__", "4.0.1")
    bcrypt.__about__ = About()

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, Response, Depends
from .core.auth import get_current_user
from fastapi.middleware.cors import CORSMiddleware
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded

from .core.config import get_settings
from .core.db import connect_to_mongo, close_mongo_connection

# Import routers from each module
from .voice.router import router as voice_router
from .video.router import router as video_router
from .banking.router import router as banking_router
from .romance.router import router as romance_router
from .recruitment.router import router as recruitment_router
from .apk.router import router as apk_router
from .image.router import router as image_router
from .trust_engine.router import router as trust_engine_router
from .auth.router import router as auth_router
from .admin.router import router as admin_router

logger = logging.getLogger("trustforgeai")
settings = get_settings()

# ── Rate Limiter ────────────────────────────────────────────────
limiter = Limiter(key_func=get_remote_address, default_limits=[])


# ── Lifecycle (modern lifespan pattern) ─────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Manage startup and shutdown events."""

    # ── SECRET_KEY safety check ──────────────────────────────────
    # Prevent deploying with the insecure default secret in production.
    if settings.SECRET_KEY == "change-me-in-production" and not settings.DEBUG:
        msg = (
            "[FATAL] SECRET_KEY is still set to the insecure default "
            "'change-me-in-production' and DEBUG is False. "
            "Refusing to start in production with an insecure secret. "
            "Set a strong SECRET_KEY in your .env or environment variables."
        )
        logger.critical(msg)
        print(msg)
        raise RuntimeError(msg)
    elif settings.SECRET_KEY == "change-me-in-production" and settings.DEBUG:
        print(
            "[WARN] SECRET_KEY is the insecure default 'change-me-in-production'. "
            "This is acceptable in DEBUG mode but MUST be changed before production."
        )

    # ── API Key safety check ─────────────────────────────────────
    if not settings.GEMINI_API_KEY or not settings.GROQ_API_KEY:
        logger.warning(
            "[WARN] GEMINI_API_KEY or GROQ_API_KEY is missing from environment variables. "
            "LLM features will silently fall back to None and fail unless configured."
        )

    await connect_to_mongo()
    from .auth.service import seed_admin_user
    await seed_admin_user()
    # Ensure tishabagaria@gmail.com has role 'user'
    from .core.db import get_database
    _db = get_database()
    if _db is not None:
        await _db.users.update_one({"email": "tishabagaria@gmail.com"}, {"$set": {"role": "user"}})
    # Seed admin-panel collections (idempotent)
    from .admin.seeds import (
        seed_model_registry, seed_llm_provider_config, seed_system_settings,
        seed_admin_profiles, seed_system_notifications, seed_support_tickets,
        seed_llm_usage_logs
    )
    await seed_model_registry()
    await seed_llm_provider_config()
    await seed_system_settings()
    await seed_admin_profiles()
    await seed_system_notifications()
    await seed_support_tickets()
    await seed_llm_usage_logs()
    # Ensure model_scan_history indexes
    from .core.model_scan import ensure_model_scan_indexes
    await ensure_model_scan_indexes()
    yield
    await close_mongo_connection()


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="AI-powered fraud & scam detection platform",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# ── Attach rate limiter to app ──────────────────────────────────
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# ── CORS Middleware ──────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Request / Response Terminal Logging Middleware ─────────────
import time

@app.middleware("http")
async def log_requests(request: Request, call_next):
    start_time = time.time()
    response = await call_next(request)
    duration_ms = (time.time() - start_time) * 1000

    status = response.status_code
    method = request.method
    path = request.url.path

    # Suppress 403 noise from browser CORS OPTIONS preflight requests.
    # Browsers automatically fire OPTIONS before every cross-origin API call;
    # FastAPI / CORS middleware may return 403 for these even when the actual
    # request succeeds. These are not real errors — log them at debug level only.
    if status == 403 and method == "OPTIONS":
        logger.debug(f"[CORS PREFLIGHT] {method} {path} -> 403 (suppressed)")
        return response

    print(f"   [API CALL] {method} {path} -> Status {status} ({duration_ms:.1f}ms)")
    return response


# ── Register Routers ────────────────────────────────────────────
app.include_router(auth_router)
app.include_router(voice_router)
app.include_router(video_router)
app.include_router(banking_router)
app.include_router(romance_router)
app.include_router(recruitment_router)
app.include_router(apk_router)
app.include_router(image_router)
app.include_router(trust_engine_router)
app.include_router(admin_router)


# ── Root Endpoint ───────────────────────────────────────────────
@app.get("/", tags=["Root"])
async def root():
    """Root endpoint returning API info."""
    return {
        "app": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "docs": "/docs",
        "modules": [
            "voice",
            "video",
            "banking",
            "romance",
            "recruitment",
            "apk",
            "image",
        ],
    }

@app.get("/api/quota-status", tags=["Public"])
async def get_public_quota_status(user: dict = Depends(get_current_user)):
    """Public authenticated endpoint returning only booleans for module availability."""
    from .core.llm import get_quota_status
    status = await get_quota_status()
    groq_avail = any(s.get("is_available", False) for s in status if s.get("provider") == "groq")
    gemini_avail = any(s.get("is_available", False) for s in status if s.get("provider") == "gemini")
    
    return {
        "banking": {"available": groq_avail},
        "recruitment": {"available": groq_avail},
        "romance": {"available": groq_avail},
        "apk": {"available": groq_avail},
        "video": {"available": gemini_avail},
        "voice": {"available": gemini_avail}
    }

