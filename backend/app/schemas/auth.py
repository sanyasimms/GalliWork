import uuid

from pydantic import BaseModel, Field


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=1, max_length=120)
    phone: str = Field(min_length=8, max_length=20)
    email: str | None = None
    password: str = Field(min_length=8, max_length=128)
    # Self-registration is limited to customer/worker — admin accounts
    # are never created through the public endpoint.
    role: str = Field(default="customer", pattern="^(customer|worker)$")


class LoginRequest(BaseModel):
    # Phone number or email — the frontend is phone-first.
    identifier: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=1, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: uuid.UUID
