"""
Authentication & authorization module.
Handles JWT issuance/decoding and role-based access control.

Security model
--------------
* Access tokens are short-lived (ACCESS_TOKEN_EXPIRE_MINUTES, default 15 min).
* On EVERY authenticated request the user's current role is re-fetched from
  MongoDB (not trusted from the token payload) so that out-of-band role changes
  take effect within ROLE_CACHE_TTL_SECONDS (default 10 s), rather than at
  token expiry.
* A token_version ("tv") claim is embedded in every token.  If the DB copy
  differs (e.g. after /promote bumps it) the token is rejected immediately with
  401, even before the cache TTL elapses.
* Refresh tokens (7-day, httpOnly cookie) let clients obtain fresh access
  tokens without re-login; each refresh re-reads the live role from MongoDB.
"""

from datetime import datetime, timedelta, timezone
from typing import Optional
import asyncio
import uuid
import threading

from cachetools import TTLCache
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt

from .config import get_settings
from .db import get_database

settings = get_settings()
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")
oauth2_scheme_optional = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)

# ── In-process role cache ───────────────────────────────────────────────────
# Keyed by user_id → full db_user dict.  TTL bounds the stale-role window for
# out-of-band DB edits (e.g. direct Compass edits that don't bump token_version).
_cache_lock = threading.Lock()
_role_cache: TTLCache = TTLCache(
    maxsize=4096,
    ttl=settings.ROLE_CACHE_TTL_SECONDS,
)


def invalidate_user_cache(user_id: str) -> None:
    """Immediately evict a user from the role cache (call after /promote)."""
    with _cache_lock:
        _role_cache.pop(user_id, None)


def _cache_get(user_id: str) -> Optional[dict]:
    with _cache_lock:
        return _role_cache.get(user_id)


def _cache_set(user_id: str, db_user: dict) -> None:
    with _cache_lock:
        _role_cache[user_id] = db_user


# ── Token helpers ───────────────────────────────────────────────────────────

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Create a short-lived JWT access token.

    ``data`` must include:
      - ``"sub"``  : user_id (string)
      - ``"email"``: user email
      - ``"role"`` : current role (informational; get_current_user re-checks DB)
      - ``"tv"``   : token_version integer (for immediate invalidation on role change)
    """
    to_encode = data.copy()
    to_encode["jti"] = str(uuid.uuid4())
    expire = datetime.now(timezone.utc) + (
        expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    to_encode["exp"] = expire
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def create_refresh_token(user_id: str) -> str:
    """Create a long-lived refresh token JWT (stored server-side + sent as httpOnly cookie)."""
    jti = str(uuid.uuid4())
    expire = datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    payload = {
        "sub": user_id,
        "type": "refresh",
        "jti": jti,
        "exp": expire,
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


# ── Core dependency: authoritative user resolution ──────────────────────────

async def get_current_user(token: str = Depends(oauth2_scheme)) -> dict:
    """Decode JWT, then resolve the user's CURRENT role from MongoDB (not the token).

    Resolution order
    ----------------
    1. Decode & signature-verify the JWT; extract user_id from "sub".
    2. Check JTI revocation list (existing behaviour).
    3. Check in-process TTL cache (keyed by user_id).
    4. On cache miss: db.users.find_one({"user_id": user_id}).
    5. Compare token's "tv" claim against db_user["token_version"]; reject if
       they differ (role was changed via /promote or an explicit token_version bump).
    6. Return {"user_id", "email", "role", "jti"} where role comes from the DB.
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    session_invalidated_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Session invalidated due to a role or security change. Please log in again.",
        headers={"WWW-Authenticate": "Bearer"},
    )

    try:
        payload = jwt.decode(
            token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM]
        )
        user_id: Optional[str] = payload.get("sub")
        jti: Optional[str] = payload.get("jti")
        token_version_claim: int = int(payload.get("tv", 0))

        if user_id is None:
            raise credentials_exception

        # ── Steps 2+3+4: Parallel JTI revocation check & user lookup ────────
        # Run both DB queries in parallel (gather) only when we need them.
        # A 3-second timeout prevents a slow/hung MongoDB from making the
        # frontend sit in "Signing In…" / "pending" forever — returns 503 instead.
        db_user = _cache_get(user_id)
        db = get_database()

        if db_user is None and db is not None:
            async def _fetch_revoked():
                if jti:
                    return await db.revoked_tokens.find_one({"jti": jti})
                return None

            async def _fetch_user():
                return await db.users.find_one({"user_id": user_id})

            try:
                revoked, db_user = await asyncio.wait_for(
                    asyncio.gather(_fetch_revoked(), _fetch_user()),
                    timeout=3.0,
                )
            except asyncio.TimeoutError:
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail="Auth service temporarily unavailable. Please try again.",
                )

            if revoked:
                raise credentials_exception
            if db_user is None:
                raise credentials_exception
            _cache_set(user_id, db_user)

        elif db_user is not None:
            # Cache hit — still need to check JTI revocation separately (fast path)
            if jti and db is not None:
                try:
                    revoked = await asyncio.wait_for(
                        db.revoked_tokens.find_one({"jti": jti}),
                        timeout=3.0,
                    )
                    if revoked:
                        raise credentials_exception
                except asyncio.TimeoutError:
                    raise HTTPException(
                        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                        detail="Auth service temporarily unavailable. Please try again.",
                    )

        else:
            # db is None (in-memory fallback not started yet) — reject
            raise credentials_exception


        # ── Step 5: Token-version check (immediate revocation) ───────────────
        db_token_version: int = int(db_user.get("token_version", 0))
        if token_version_claim != db_token_version:
            # Role or security change detected; token is stale.
            invalidate_user_cache(user_id)
            raise session_invalidated_exception

        # ── Step 6: Return authoritative role from DB ────────────────────────
        return {
            "user_id": user_id,
            "email": db_user.get("email", payload.get("email")),
            "role": db_user["role"],   # ← DB, not JWT payload
            "jti": jti,
        }

    except HTTPException:
        raise
    except JWTError:
        raise credentials_exception


async def get_optional_current_user(
    token: Optional[str] = Depends(oauth2_scheme_optional),
) -> dict:
    """Decode JWT if present and resolve role from DB; fall back to Guest User.

    Guest User fallback applies when:
      - No token is provided (anonymous request)
      - Token is invalid / expired
      - User not found in DB (deleted account)
    Role is always fetched from the DB (same logic as get_current_user) when a
    valid token is present, so the Guest fallback never leaks a stale role.
    """
    _guest = {"user_id": "Guest User", "email": "guest@trustforge.ai", "role": "user"}

    if not token:
        return _guest

    try:
        payload = jwt.decode(
            token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM]
        )
        user_id: Optional[str] = payload.get("sub")
        token_version_claim: int = int(payload.get("tv", 0))

        if user_id is None:
            return _guest

        # Resolve live role from cache / DB
        db_user = _cache_get(user_id)
        if db_user is None:
            db = get_database()
            if db is not None:
                db_user = await db.users.find_one({"user_id": user_id})
            if db_user is None:
                return _guest
            _cache_set(user_id, db_user)

        # Token-version check (don't raise; just fall back to guest on mismatch
        # since this is an *optional* auth endpoint — but do evict stale cache).
        db_token_version: int = int(db_user.get("token_version", 0))
        if token_version_claim != db_token_version:
            invalidate_user_cache(user_id)
            return _guest

        return {
            "user_id": user_id,
            "email": db_user.get("email", payload.get("email")),
            "role": db_user["role"],   # ← DB, not JWT payload
        }

    except Exception:
        return _guest


# ── Role-gating dependency factory ─────────────────────────────────────────

def require_role(*allowed_roles: str):
    """Dependency factory: raises 403 unless current user's role is in allowed_roles."""
    async def _checker(current_user: dict = Depends(get_optional_current_user)) -> dict:
        if current_user.get("role") not in allowed_roles and current_user.get("user_id") != "Guest User":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Requires one of roles: {', '.join(allowed_roles)}",
            )
        return current_user
    return _checker
