from typing import Optional, Dict, Any
from passlib.context import CryptContext
from pymongo.errors import PyMongoError

from src.core.db import get_database
from src.core.utils import generate_uuid, get_utc_now, generate_user_id

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)


async def get_user_by_email(email: str) -> Optional[Dict[str, Any]]:
    db = get_database()
    try:
        return await db.users.find_one({"email": email})
    except PyMongoError as e:
        # Mongo accepted the connection but a command stalled/failed after connecting
        # (socketTimeoutMS bound in core/db.py turns what used to be an infinite hang
        # into this fast, catchable error instead).
        raise ValueError("AUTH_SERVICE_UNAVAILABLE") from e


async def get_user_by_id(user_id: str) -> Optional[Dict[str, Any]]:
    """Fetch a user document by their user_id field (not MongoDB _id)."""
    db = get_database()
    if db is None:
        return None
    return await db.users.find_one({"user_id": user_id})


async def update_user_profile(user_id: str, updates: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    db = get_database()
    if db is None:
        return None
    if not updates:
        return await db.users.find_one({"user_id": user_id})
    await db.users.update_one({"user_id": user_id}, {"$set": updates})
    return await db.users.find_one({"user_id": user_id})


async def create_user(email: str, password: str, full_name: Optional[str], requested_role: str) -> Dict[str, Any]:
    db = get_database()
    existing = await get_user_by_email(email)
    if existing:
        raise ValueError("A user with this email already exists.")

    # Every new registration is assigned the "user" role by default.
    # Admin accounts are seeded (admin@trustforge.ai) or assigned via promotion.
    role = "user"

    while True:
        new_id = generate_user_id()
        collision = await db.users.find_one({"user_id": new_id})
        if not collision:
            break

    user = {
        "user_id": new_id,
        "email": email,
        "full_name": full_name,
        "hashed_password": hash_password(password),
        "role": role,
        "token_version": 0,
        "failed_login_attempts": 0,
        "locked_until": None,
        "created_at": get_utc_now().isoformat(),
    }
    await db.users.insert_one(user)
    return user


async def seed_admin_user() -> None:
    db = get_database()
    existing = await get_user_by_email("admin@trustforge.ai")
    if not existing:
        while True:
            new_id = generate_user_id()
            collision = await db.users.find_one({"user_id": new_id})
            if not collision:
                break
        
        user = {
            "user_id": new_id,
            "email": "admin@trustforge.ai",
            "full_name": "Administrator",
            "hashed_password": hash_password("trustadmin123"),
            "role": "admin",
            "token_version": 0,
            "failed_login_attempts": 0,
            "locked_until": None,
            "created_at": get_utc_now().isoformat(),
        }
        await db.users.insert_one(user)
        print("[OK] Seeded default admin user: admin@trustforge.ai / trustadmin123")



async def authenticate_user(email: str, password: str) -> Optional[Dict[str, Any]]:
    db = get_database()
    user = await get_user_by_email(email)
    if not user:
        return None
    
    if user.get("failed_login_attempts", 0) >= 3:
        raise ValueError("MAX_ATTEMPTS_REACHED")
        
    if not verify_password(password, user["hashed_password"]):
        new_fails = user.get("failed_login_attempts", 0) + 1
        await db.users.update_one({"email": email}, {"$set": {"failed_login_attempts": new_fails}})
        if new_fails >= 3:
            raise ValueError("MAX_ATTEMPTS_REACHED")
        return None
        
    if user.get("failed_login_attempts", 0) > 0:
        await db.users.update_one({"email": email}, {"$set": {"failed_login_attempts": 0}})
        
    return user

async def log_login_event(user_id: str, email: str, ip_address: str, user_agent: str = ""):
    db = get_database()
    if db is None:
        return
    now = get_utc_now().isoformat()
    doc = {
        "user_id": user_id,
        "email": email,
        "ip_address": ip_address,
        "user_agent": user_agent,
        "success": True,
        "event_type": "login",
        "timestamp": now,
    }
    try:
        await db.login_events.insert_one(dict(doc))
        await db.login_history.insert_one(dict(doc))
    except Exception as e:
        import logging
        logging.getLogger(__name__).error(f"Failed to log login event: {e}")


async def log_failed_login(email: str, ip_address: str, user_agent: str = ""):
    """Log a failed login attempt to login_history."""
    db = get_database()
    if db is None:
        return
    try:
        await db.login_history.insert_one({
            "user_id": None,
            "email": email,
            "ip_address": ip_address,
            "user_agent": user_agent,
            "success": False,
            "event_type": "failed_login",
            "timestamp": get_utc_now().isoformat(),
        })
    except Exception as e:
        import logging
        logging.getLogger(__name__).error(f"Failed to log failed login: {e}")

async def log_logout_event(user_id: str, email: str, ip_address: str, user_agent: str = ""):
    db = get_database()
    if db is None:
        return
    now = get_utc_now().isoformat()
    doc = {
        "user_id": user_id,
        "email": email,
        "ip_address": ip_address,
        "user_agent": user_agent,
        "success": True,
        "event_type": "logout",
        "timestamp": now,
    }
    try:
        await db.login_events.insert_one(dict(doc))
        await db.login_history.insert_one(dict(doc))
    except Exception as e:
        import logging
        logging.getLogger(__name__).error(f"Failed to log logout event: {e}")

async def set_user_role(email: str, role: str) -> Optional[Dict[str, Any]]:
    """Update a user's role and atomically increment their token_version to invalidate existing tokens."""
    db = get_database()
    user = await get_user_by_email(email)
    if not user:
        return None
    await db.users.update_one(
        {"email": email},
        {"$set": {"role": role}, "$inc": {"token_version": 1}},
    )
    updated = await db.users.find_one({"email": email})
    return updated


async def list_all_users():
    db = get_database()
    out = []
    async for doc in db.users.find({}):
        doc.pop("_id", None)
        doc.pop("hashed_password", None)
        out.append(doc)
    return out

import random
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from datetime import timedelta
import os

async def create_password_reset_otp(email: str) -> str:
    db = get_database()
    otp = f"{random.randint(0, 999999):06d}"
    expires_at = get_utc_now() + timedelta(minutes=15)
    
    await db.password_reset_otps.update_one(
        {"email": email},
        {"$set": {"otp": otp, "expires_at": expires_at}},
        upsert=True
    )
     print(f"\n{'='*50}")
    print(f"🔑 SECURITY OTP FOR {email}: {otp}")
    print(f"{'='*50}\n")
    # Attempt to actually send the email via SMTP if configured
    from src.core.config import get_settings
    settings = get_settings()
    smtp_email = settings.SMTP_EMAIL
    smtp_password = settings.SMTP_PASSWORD
    
    if smtp_email and smtp_password:
        def _send_email_sync():
            try:
                msg = MIMEMultipart()
                msg['From'] = f"TrustForge AI <{smtp_email}>"
                msg['To'] = email
                msg['Subject'] = "TrustForge AI - Password Reset Code"
                
                html_body = f"""
                <!DOCTYPE html>
                <html>
                <head>
                    <style>
                        body {{
                            font-family: 'Inter', 'Helvetica Neue', Helvetica, Arial, sans-serif;
                            background-color: #060907;
                            margin: 0;
                            padding: 0;
                        }}
                        .container {{
                            max-width: 600px;
                            margin: 0 auto;
                            padding: 40px 20px;
                            background-color: #060907;
                        }}
                        .card {{
                            background-color: #0D1411;
                            border: 1px solid rgba(195, 170, 95, 0.2);
                            border-radius: 16px;
                            padding: 40px;
                            text-align: center;
                        }}
                        .logo {{
                            color: #ffffff;
                            font-size: 24px;
                            font-weight: 800;
                            margin-bottom: 30px;
                            letter-spacing: 0.5px;
                        }}
                        .logo span {{
                            color: #C8A45A;
                        }}
                        .title {{
                            font-size: 20px;
                            font-weight: 600;
                            margin-bottom: 15px;
                            color: #ffffff;
                        }}
                        .text {{
                            color: #B8C2BA;
                            font-size: 15px;
                            line-height: 1.6;
                            margin-bottom: 30px;
                        }}
                        .otp-container {{
                            background-color: #121A16;
                            border: 1px solid rgba(195, 170, 95, 0.4);
                            border-radius: 12px;
                            padding: 20px 30px;
                            margin: 30px 0;
                            display: inline-block;
                        }}
                        .otp-code {{
                            font-size: 36px;
                            font-weight: 700;
                            color: #C8A45A;
                            letter-spacing: 8px;
                        }}
                    </style>
                </head>
                <body>
                    <div class="container">
                        <div class="logo">TrustForge <span>AI</span></div>
                        <div class="card">
                            <h2 class="title">Password Reset Verification</h2>
                            <div class="text">
                                We received a request to reset your password. Enter the verification code below to securely reset your account credentials.
                            </div>
                            <div class="otp-container">
                                <p class="otp-code">{otp}</p>
                            </div>
                            <div class="text" style="font-size: 13px; margin-bottom: 0;">
                                This code will expire in 15 minutes.<br>
                                If you did not request this password reset, please safely ignore this email.
                            </div>
                        </div>
                        <div class="footer">
                            &copy; 2026 TrustForge AI Security Team. All rights reserved.
                        </div>
                    </div>
                </body>
                </html>
                """
                
                # Use 'html' MIME type for rich text formatting
                msg.attach(MIMEText(html_body, 'html'))
                
                # Connect and send with a strict timeout so it doesn't freeze the app
                server = smtplib.SMTP('smtp.gmail.com', 587, timeout=10)
                server.starttls()
                server.login(smtp_email, smtp_password)
                server.send_message(msg)
                server.quit()
                print(f"[OK] Successfully sent OTP email to {email}")
            except Exception as e:
                print(f"[ERROR] Failed to send email to {email}: {e}")
                
        # Run the synchronous email code in a background thread
        import asyncio
        asyncio.create_task(asyncio.to_thread(_send_email_sync))
        
    return otp

async def verify_password_reset_otp(email: str, otp: str) -> bool:
    db = get_database()
    record = await db.password_reset_otps.find_one({"email": email})
    if not record:
        return False
    if record.get("otp") != otp:
        return False
    
    expires_at = record.get("expires_at")
    if expires_at:
        # PyMongo returns naive datetimes; convert to aware before comparison
        if expires_at.tzinfo is None:
            from datetime import timezone
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at < get_utc_now():
            return False
            
    return True

async def reset_password_for_user(email: str, new_password: str) -> bool:
    db = get_database()
    user = await get_user_by_email(email)
    if not user:
        return False
    
    hashed = hash_password(new_password)
    result = await db.users.update_one(
        {"email": email},
        {"$set": {"hashed_password": hashed}, "$inc": {"token_version": 1}}
    )
    
    # Delete the OTP after successful use
    await db.password_reset_otps.delete_one({"email": email})
    return result.modified_count > 0
