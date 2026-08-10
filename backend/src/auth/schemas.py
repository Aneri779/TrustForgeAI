from typing import Literal, Optional
from pydantic import BaseModel, EmailStr, Field, field_validator

from src.core.validators import validate_password

Role = Literal["admin", "user"]


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8)
    full_name: Optional[str] = None
    # Anyone can request "admin" here in the payload, but the service layer
    # only honors it for the very first user created (bootstrap) or when
    # issued by an already-authenticated admin via /api/auth/promote.
    # Every other registration is forced to "user" regardless of what's sent.
    role: Role = "user"

    @field_validator("password")
    @classmethod
    def validate_pwd(cls, v: str) -> str:
        errors = validate_password(v)
        if errors:
            raise ValueError(f"Password validation failed: {', '.join(errors)}")
        return v


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: Role
    email: EmailStr


class UserOut(BaseModel):
    user_id: str
    email: EmailStr
    full_name: Optional[str] = None
    role: Role
    avatar_url: Optional[str] = None
    phone: Optional[str] = None
    bio: Optional[str] = None


class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    avatar_url: Optional[str] = None
    phone: Optional[str] = None
    bio: Optional[str] = None


class PromoteRequest(BaseModel):
    email: EmailStr
    role: Role

class ForgotPasswordRequest(BaseModel):
    email: EmailStr

class VerifyOTPRequest(BaseModel):
    email: EmailStr
    otp: str

class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(min_length=8)

    @field_validator("new_password")
    @classmethod
    def validate_pwd(cls, v: str) -> str:
        errors = validate_password(v)
        if errors:
            raise ValueError(f"Password validation failed: {', '.join(errors)}")
        return v

class ResetTokenResponse(BaseModel):
    reset_token: str
