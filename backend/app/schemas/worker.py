import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field

from app.models.worker import ServiceMode, VerificationStatus


class WorkerProfileBase(BaseModel):
    display_name: str = Field(min_length=1, max_length=120)
    business_name: str | None = Field(default=None, max_length=160)
    bio: str | None = None
    profile_image: str | None = Field(default=None, max_length=500)
    experience: str | None = Field(default=None, max_length=120)


class WorkerProfileCreate(WorkerProfileBase):
    user_id: uuid.UUID


class WorkerProfileWrite(WorkerProfileBase):
    """Body for POST /workers/profile — user_id comes from the JWT."""


class WorkerProfileUpdate(BaseModel):
    """Worker-editable fields only — verification_status and other
    admin-controlled fields are deliberately absent."""
    display_name: str | None = Field(default=None, min_length=1, max_length=120)
    business_name: str | None = Field(default=None, max_length=160)
    bio: str | None = None
    profile_image: str | None = Field(default=None, max_length=500)
    experience: str | None = Field(default=None, max_length=120)
    availability: dict | None = None


class WorkerProfileResponse(WorkerProfileBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    verification_status: VerificationStatus
    rejection_reason: str | None
    average_rating: Decimal
    total_reviews: int
    availability: dict | None = None
    created_at: datetime


class PublicWorkerResponse(BaseModel):
    """What the public sees — no user_id, no verification internals."""
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    display_name: str
    business_name: str | None
    bio: str | None
    profile_image: str | None
    experience: str | None
    average_rating: Decimal
    total_reviews: int
    availability: dict | None = None


class WorkerServiceBase(BaseModel):
    price: Decimal = Field(gt=0)
    pricing_type: str = Field(default="per task", max_length=20)
    description: str | None = None
    is_available: bool = True


class WorkerServiceCreate(WorkerServiceBase):
    service_id: uuid.UUID


class WorkerServiceResponse(WorkerServiceBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    worker_id: uuid.UUID
    service_id: uuid.UUID
    created_at: datetime


class WorkerServiceUpdate(BaseModel):
    price: Decimal | None = Field(default=None, gt=0)
    pricing_type: str | None = Field(default=None, max_length=20)
    description: str | None = None
    is_available: bool | None = None


class PublicWorkerServiceResponse(BaseModel):
    """Public view of a worker's offering — service details + price,
    no internal worker_id linkage exposed beyond the profile id."""
    id: uuid.UUID  # WorkerService PK — required by POST /cart/items
    service_id: uuid.UUID
    service_name: str
    category_name: str | None = None
    price: Decimal
    pricing_type: str
    description: str | None = None
