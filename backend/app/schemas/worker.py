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


class WorkerProfileResponse(WorkerProfileBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    verification_status: VerificationStatus
    rejection_reason: str | None
    average_rating: Decimal
    total_reviews: int
    created_at: datetime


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
