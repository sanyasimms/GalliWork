import os
from dataclasses import dataclass
from datetime import datetime
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Response,
    status,
)
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field

from app.database import DatabaseConnection, get_db
from app.models import User, UserRole
from app.repositories.users import update_user_locality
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
from app.services.twilio_verify import (
    TwilioVerifyConfig,
    TwilioVerifyConfigurationError,
    TwilioVerifyOtpSender,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])
bearer_scheme = HTTPBearer(auto_error=False)


class PhoneRequest(BaseModel):
    phone: str = Field(pattern=r"^\+[1-9]\d{7,14}$")


class VerifyOtpRequest(PhoneRequest):
    code: str = Field(pattern=r"^\d{6}$")
    name: str | None = Field(default=None, min_length=1, max_length=120)
    role: UserRole | None = None


class UpdateLocalityRequest(BaseModel):
    locality: str = Field(min_length=1, max_length=120)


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


@dataclass(frozen=True)
class AuthenticatedSession:
    token: str
    user: User


def get_otp_sender() -> OtpSender:
    try:
        config = TwilioVerifyConfig.from_environment()
    except TwilioVerifyConfigurationError as error:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Twilio Verify is not configured.",
        ) from error
    return TwilioVerifyOtpSender(config)


def get_otp_pepper() -> bytes:
    pepper = os.getenv("OTP_PEPPER")
    if pepper is None or len(pepper.encode()) < 32:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="OTP authentication is not configured.",
        )
    return pepper.encode()


def get_auth_service(
    connection: DatabaseConnection = Depends(get_db),
    sender: OtpSender = Depends(get_otp_sender),
    pepper: bytes = Depends(get_otp_pepper),
) -> OtpAuthService:
    return OtpAuthService(connection, sender, pepper)


def get_session_service(
    connection: DatabaseConnection = Depends(get_db),
    pepper: bytes = Depends(get_otp_pepper),
) -> OtpAuthService:
    return OtpAuthService(connection, UnconfiguredOtpSender(), pepper)


def get_authenticated_session(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    service: OtpAuthService = Depends(get_session_service),
) -> AuthenticatedSession:
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="A valid bearer token is required.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    user = service.get_user_for_session(credentials.credentials)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="The bearer token is invalid or expired.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return AuthenticatedSession(token=credentials.credentials, user=user)


def to_user_response(user: User) -> UserResponse:
    return UserResponse(
        id=user.id,
        name=user.name,
        phone=user.phone,
        role=user.role,
        locality=user.locality,
        gate_instructions=user.gate_instructions,
        created_at=user.created_at,
    )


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
    except OtpDeliveryError as error:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="OTP verification service is unavailable.",
        ) from error
    except ProfileRequired as error:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Name and role are required to create a new account.",
        ) from error

    return AuthResponse(
        access_token=result.access_token,
        expires_at=result.expires_at,
        user=to_user_response(result.user),
    )


@router.get("/me", response_model=UserResponse)
def get_current_user(
    session: AuthenticatedSession = Depends(get_authenticated_session),
) -> UserResponse:
    return to_user_response(session.user)


@router.patch("/me/locality", response_model=UserResponse)
def update_current_user_locality(
    request: UpdateLocalityRequest,
    session: AuthenticatedSession = Depends(get_authenticated_session),
    connection: DatabaseConnection = Depends(get_db),
) -> UserResponse:
    locality = request.locality.strip()
    if not locality:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Locality must not be empty.",
        )
    user = update_user_locality(
        connection,
        user_id=session.user.id,
        locality=locality,
    )
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User profile not found.",
        )
    return to_user_response(user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    session: AuthenticatedSession = Depends(get_authenticated_session),
    service: OtpAuthService = Depends(get_session_service),
) -> Response:
    service.revoke_session(session.token)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
