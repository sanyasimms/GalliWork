import os
import sqlite3
from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.database import get_db
from app.models import UserRole
from app.services.otp import (
    InvalidOtp,
    OtpAttemptsExceeded,
    OtpAuthService,
    OtpDeliveryError,
    OtpRateLimited,
    OtpSender,
    ProfileRequired,
    UnconfiguredOtpSender,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])


class PhoneRequest(BaseModel):
    phone: str = Field(pattern=r"^\+[1-9]\d{7,14}$")


class VerifyOtpRequest(PhoneRequest):
    code: str = Field(pattern=r"^\d{6}$")
    name: str | None = Field(default=None, min_length=1, max_length=120)
    role: UserRole | None = None


class OtpSentResponse(BaseModel):
    message: str


class UserResponse(BaseModel):
    id: UUID
    name: str
    phone: str
    role: UserRole
    locality: str | None
    gate_instructions: str | None
    created_at: datetime


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_at: datetime
    user: UserResponse


def get_otp_sender() -> OtpSender:
    return UnconfiguredOtpSender()


def get_auth_service(
    connection: sqlite3.Connection = Depends(get_db),
    sender: OtpSender = Depends(get_otp_sender),
) -> OtpAuthService:
    pepper = os.getenv("OTP_PEPPER")
    if pepper is None or len(pepper.encode()) < 32:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="OTP authentication is not configured.",
        )
    return OtpAuthService(connection, sender, pepper.encode())


@router.post("/send-otp", response_model=OtpSentResponse)
def send_otp(
    request: PhoneRequest,
    service: OtpAuthService = Depends(get_auth_service),
) -> OtpSentResponse:
    try:
        service.request_otp(request.phone)
    except OtpRateLimited as error:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=str(error),
            headers={"Retry-After": str(error.retry_after)},
        ) from error
    except OtpDeliveryError as error:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="OTP delivery is not configured.",
        ) from error
    return OtpSentResponse(message="A verification code has been sent.")


@router.post("/verify-otp", response_model=AuthResponse)
def verify_otp(
    request: VerifyOtpRequest,
    service: OtpAuthService = Depends(get_auth_service),
) -> AuthResponse:
    try:
        result = service.verify_otp(
            phone=request.phone,
            code=request.code,
            name=request.name,
            role=request.role,
        )
    except InvalidOtp as error:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The verification code is invalid or expired.",
        ) from error
    except OtpAttemptsExceeded as error:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many incorrect codes. Request a new code.",
        ) from error
    except ProfileRequired as error:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Name and role are required to create a new account.",
        ) from error

    return AuthResponse(
        access_token=result.access_token,
        expires_at=result.expires_at,
        user=UserResponse(
            id=result.user.id,
            name=result.user.name,
            phone=result.user.phone,
            role=result.user.role,
            locality=result.user.locality,
            gate_instructions=result.user.gate_instructions,
            created_at=result.user.created_at,
        ),
    )
