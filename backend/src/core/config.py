"""
Core configuration module.
Loads environment variables and app settings using Pydantic BaseSettings.
"""

from pydantic_settings import BaseSettings
from functools import lru_cache
from typing import Dict, Optional


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    APP_NAME: str = "TrustForgeAI"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = False

    # MongoDB
    MONGO_URI: str = "mongodb://localhost:27017"
    MONGO_DB_NAME: str = "trustforgeai"

    # JWT / Auth
    SECRET_KEY: str = "change-me-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15       # Short-lived; rotate via refresh token
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7          # Refresh token lifetime (httpOnly cookie)
    ROLE_CACHE_TTL_SECONDS: int = 10            # In-process role cache TTL (bounds stale-role window)

    # CORS
    ALLOWED_ORIGINS: list[str] = [
        "http://localhost:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
    ]

    # Groq Cloud API Key
    GROQ_API_KEY: str | None = None
    GROQ_RPM_LIMIT: int = 30
    GROQ_RPD_LIMIT: int = 1000
    GROQ_TPM_LIMIT: int = 12000

    # Gemini API Key (Video & Voice Analysis Engine)
    GEMINI_API_KEY: str | None = None
    GEMINI_MODEL_LIMITS: Dict[str, Dict[str, Optional[int]]] = {
        "gemini-2.5-flash":       {"rpm": 20,  "rpd": 20,  "tpm": 250000}
    }

    SMTP_EMAIL: str | None = None
    SMTP_PASSWORD: str | None = None


    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


@lru_cache()
def get_settings() -> Settings:
    """Cached settings singleton."""
    return Settings()
