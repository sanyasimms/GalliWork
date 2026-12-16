import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class UserBase(BaseModel):
    full_name: str = Field(min_length=1, max_length=120)
    email: EmailStr | None = None
    phone: str = Field(min_length=8, max_length=20)


class UserCreate(UserBase):
    # Optional in Phase 2A — phone-OTP users may never set one.
    password: str | None = Field(default=None, min_length=8)
    role: str = "customer"


class UserUpdate(BaseModel):
    full_name: str | None = None
    email: EmailStr | None = None
    is_active: bool | None = None


class UserResponse(UserBase):
    """API-facing user. password_hash is intentionally absent — it must
    never appear in any response schema."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    role: str
    is_active: bool
    is_verified: bool
    created_at: datetime
