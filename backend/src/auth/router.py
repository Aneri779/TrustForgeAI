from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response, status
from slowapi import Limiter
from slowapi.util import get_remote_address
import asyncio

from src.core.auth import (
    create_access_token,
    create_refresh_token,
    get_current_user,
    invalidate_user_cache,
    require_role,
)
from src.core.db import get_database
from src.core.config import get_settings
from src.core.utils import get_utc_now
from datetime import timedelta
from jose import JWTError, jwt
from .schemas import RegisterRequest, LoginRequest, TokenResponse, UserOut, PromoteRequest, UserUpdate
from . import service
from .service import log_failed_login, update_user_profile

router = APIRouter(prefix="/api/auth", tags=["Auth"])

# Rate limiter instance (shares state with the one on app via get_remote_address)
limiter = Limiter(key_func=get_remote_address)

settings = get_settings()


def _set_refresh_cookie(response: Response, refresh_token: str) -> None:
    """Write the refresh token into an httpOnly cookie."""
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        httponly=True,
        secure=not settings.DEBUG,   # secure=False in DEBUG so local dev works without HTTPS
        samesite="lax",
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 3600,
        path="/api/auth/refresh",    # scope cookie to the refresh endpoint only
    )


async def _store_refresh_token(user_id: str, jti: str) -> None:
    """Persist refresh token JTI to MongoDB for server-side revocation."""
    db = get_database()
    if db is None:
        return
    expire = get_utc_now() + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    await db.refresh_tokens.insert_one({
        "jti": jti,
        "user_id": user_id,
        "expire_at": expire,
        "revoked": False,
        "created_at": get_utc_now().isoformat(),
    })


async def _revoke_refresh_token(jti: str) -> None:
    """Mark a refresh token as revoked in MongoDB."""
    db = get_database()
    if db is None:
        return
    await db.refresh_tokens.update_one({"jti": jti}, {"$set": {"revoked": True}})


@router.post("/register", response_model=TokenResponse)
@limiter.limit("10/minute")
async def register(request: Request, response: Response, payload: RegisterRequest):
    try:
        user = await service.create_user(
            email=payload.email,
            password=payload.password,
            full_name=payload.full_name,
            requested_role=payload.role,
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(e))

    tv = int(user.get("token_version", 0))
    token = create_access_token({
        "sub": user["user_id"],
        "email": user["email"],
        "role": user["role"],
        "tv": tv,
    })

    # Issue refresh token
    refresh = create_refresh_token(user["user_id"])
    refresh_payload = jwt.decode(refresh, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    asyncio.create_task(_store_refresh_token(user["user_id"], refresh_payload["jti"]))
    _set_refresh_cookie(response, refresh)

    return TokenResponse(access_token=token, role=user["role"], email=user["email"])


@router.post("/login", response_model=TokenResponse)
@limiter.limit("5/minute")
async def login(request: Request, response: Response, payload: LoginRequest):
    ip = request.client.host if request.client else "unknown"
    ua = request.headers.get("user-agent", "")
    try:
        user = await service.authenticate_user(payload.email, payload.password)
    except ValueError as e:
        if str(e) == "MAX_ATTEMPTS_REACHED":
            asyncio.create_task(log_failed_login(payload.email, ip, ua))
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="MAX_ATTEMPTS_REACHED",
            )
        if str(e) == "AUTH_SERVICE_UNAVAILABLE":
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Auth service temporarily unavailable. Please try again.",
            )
        raise

    if not user:
        asyncio.create_task(log_failed_login(payload.email, ip, ua))
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password.",
        )

    if user.get("status") in ["inactive", "suspended", "blocked"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been suspended. Please contact system administrator.",
        )

    tv = int(user.get("token_version", 0))
    token = create_access_token({
        "sub": user["user_id"],
        "email": user["email"],
        "role": user["role"],
        "tv": tv,
    })

    # Issue refresh token
    refresh = create_refresh_token(user["user_id"])
    refresh_payload = jwt.decode(refresh, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    asyncio.create_task(_store_refresh_token(user["user_id"], refresh_payload["jti"]))
    _set_refresh_cookie(response, refresh)

    # Log the login event
    asyncio.create_task(service.log_login_event(user["user_id"], user["email"], ip, ua))

    return TokenResponse(access_token=token, role=user["role"], email=user["email"])


@router.post("/refresh", response_model=TokenResponse)
async def refresh_token_endpoint(request: Request, response: Response):
    """Exchange a valid refresh-token cookie for a new access token + rotated refresh token.

    The new access token embeds the CURRENT role from MongoDB (not the old token's
    role claim), so any role change made since the last login is reflected here.
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired refresh token. Please log in again.",
        headers={"WWW-Authenticate": "Bearer"},
    )

    refresh_cookie: str | None = request.cookies.get("refresh_token")
    if not refresh_cookie:
        raise credentials_exception

    try:
        payload = jwt.decode(refresh_cookie, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        if payload.get("type") != "refresh":
            raise credentials_exception
        user_id: str | None = payload.get("sub")
        jti: str | None = payload.get("jti")
        if not user_id or not jti:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    # Check server-side revocation
    db = get_database()
    if db is not None:
        record = await db.refresh_tokens.find_one({"jti": jti})
        if record is None or record.get("revoked"):
            raise credentials_exception

    # Re-fetch user from DB (live role + token_version)
    db_user = await service.get_user_by_id(user_id)
    if db_user is None:
        raise credentials_exception

    # Revoke the old refresh token and issue a new one (rotation)
    asyncio.create_task(_revoke_refresh_token(jti))

    tv = int(db_user.get("token_version", 0))
    new_access = create_access_token({
        "sub": db_user["user_id"],
        "email": db_user["email"],
        "role": db_user["role"],   # ← always from DB, never forwarded from old token
        "tv": tv,
    })

    new_refresh = create_refresh_token(db_user["user_id"])
    new_refresh_payload = jwt.decode(new_refresh, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    asyncio.create_task(_store_refresh_token(db_user["user_id"], new_refresh_payload["jti"]))
    _set_refresh_cookie(response, new_refresh)

    return TokenResponse(
        access_token=new_access,
        role=db_user["role"],
        email=db_user["email"],
    )


@router.post("/logout")
async def logout(request: Request, response: Response, current_user: dict = Depends(get_current_user)):
    ip = request.client.host if request.client else "unknown"
    ua = request.headers.get("user-agent", "")

    # Revoke access token JTI
    jti = current_user.get("jti")
    if jti:
        db = get_database()
        if db is not None:
            expire = get_utc_now() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
            await db.revoked_tokens.insert_one({
                "jti": jti,
                "expire_at": expire,
            })

    # Revoke refresh token if present in cookie
    refresh_cookie = request.cookies.get("refresh_token")
    if refresh_cookie:
        try:
            rp = jwt.decode(refresh_cookie, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
            rjti = rp.get("jti")
            if rjti:
                asyncio.create_task(_revoke_refresh_token(rjti))
        except Exception:
            pass  # Invalid cookie — nothing to revoke

    # Clear the refresh cookie
    response.delete_cookie(key="refresh_token", path="/api/auth/refresh")

    # Evict from role cache immediately
    invalidate_user_cache(current_user["user_id"])

    asyncio.create_task(service.log_logout_event(current_user["user_id"], current_user["email"], ip, ua))
    return {"message": "Logged out successfully"}


@router.get("/me", response_model=UserOut)
async def me(current_user: dict = Depends(get_current_user)):
    user = await service.get_user_by_id(current_user["user_id"])
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    return UserOut(
        user_id=user["user_id"],
        email=user["email"],
        full_name=user.get("full_name"),
        role=user["role"],
        avatar_url=user.get("avatar_url"),
        phone=user.get("phone"),
        bio=user.get("bio"),
    )


@router.put("/me", response_model=UserOut)
async def update_me(payload: UserUpdate, current_user: dict = Depends(get_current_user)):
    updates = payload.dict(exclude_unset=True)
    user = await update_user_profile(current_user["user_id"], updates)
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    # Evict cache so next request picks up any profile changes
    invalidate_user_cache(current_user["user_id"])
    return UserOut(
        user_id=user["user_id"],
        email=user["email"],
        full_name=user.get("full_name"),
        role=user["role"],
        avatar_url=user.get("avatar_url"),
        phone=user.get("phone"),
        bio=user.get("bio"),
    )


@router.post("/promote", response_model=UserOut)
async def promote(payload: PromoteRequest, admin: dict = Depends(require_role("admin"))):
    """Admin-only: change another user's role.

    After the DB update (which also increments token_version), the target user's
    entry is immediately evicted from the in-process role cache so their VERY NEXT
    request reflects the new role without waiting for the cache TTL.
    """
    user = await service.set_user_role(payload.email, payload.role)
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")

    # Immediate cache eviction — next request by this user sees fresh DB role
    invalidate_user_cache(user["user_id"])

    return UserOut(user_id=user["user_id"], email=user["email"], full_name=user.get("full_name"), role=user["role"])


@router.get("/users", response_model=list[UserOut])
async def list_users(admin: dict = Depends(require_role("admin"))):
    """Admin-only: list all registered users."""
    users = await service.list_all_users()
    return [UserOut(user_id=u["user_id"], email=u["email"], full_name=u.get("full_name"), role=u["role"]) for u in users]

from .schemas import ForgotPasswordRequest, VerifyOTPRequest, ResetPasswordRequest, ResetTokenResponse

@router.post("/forgot-password")
@limiter.limit("3/minute")
async def request_password_reset(request: Request, payload: ForgotPasswordRequest):
    user = await service.get_user_by_email(payload.email)
    if user:
        await service.create_password_reset_otp(payload.email)
    # Always return 200 to prevent email enumeration
    return {"message": "If that email is registered, a reset code has been sent."}

@router.post("/verify-otp", response_model=ResetTokenResponse)
@limiter.limit("5/minute")
async def verify_otp(request: Request, payload: VerifyOTPRequest):
    is_valid = await service.verify_password_reset_otp(payload.email, payload.otp)
    if not is_valid:
        raise HTTPException(status_code=400, detail="Invalid or expired verification code.")
    
    # Issue a short-lived reset token (5 minutes)
    reset_token = create_access_token(
        {"sub": payload.email, "type": "password_reset"},
        expires_delta=timedelta(minutes=5)
    )
    return ResetTokenResponse(reset_token=reset_token)

@router.post("/reset-password")
@limiter.limit("5/minute")
async def reset_password(request: Request, payload: ResetPasswordRequest):
    try:
        token_payload = jwt.decode(payload.token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        if token_payload.get("type") != "password_reset":
            raise HTTPException(status_code=400, detail="Invalid token type.")
        email = token_payload.get("sub")
    except JWTError:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token.")
        
    success = await service.reset_password_for_user(email, payload.new_password)
    if not success:
        raise HTTPException(status_code=400, detail="Failed to reset password.")
        
    return {"message": "Password reset successfully."}
