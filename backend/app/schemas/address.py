import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.worker import ServiceMode

PINCODE_PATTERN = r"^\d{6}$"


class _AddressFields(BaseModel):
    label: str = Field(default="Home", max_length=40)
    house_flat_room: str | None = Field(default=None, max_length=120)
    building: str | None = Field(default=None, max_length=160)
    floor: str | None = Field(default=None, max_length=40)
    street: str | None = Field(default=None, max_length=160)
    locality: str | None = Field(default=None, max_length=120)
    landmark: str | None = Field(default=None, max_length=160)
    instructions: str | None = None
    latitude: float | None = None
    longitude: float | None = None

    @field_validator("pincode", mode="before", check_fields=False)
    @classmethod
    def _empty_pincode_to_none(cls, v):
        # Treat "" as absent so optional PIN fields stay NULL, not "".
        return None if v == "" else v


class CustomerAddressBase(_AddressFields):
    city: str = Field(min_length=1, max_length=120)
    state: str = Field(min_length=1, max_length=120)
    pincode: str | None = Field(default=None, pattern=PINCODE_PATTERN)
    is_default: bool = False


class CustomerAddressCreate(CustomerAddressBase):
    user_id: uuid.UUID


class CustomerAddressUpdate(BaseModel):
    label: str | None = Field(default=None, max_length=40)
    house_flat_room: str | None = None
    building: str | None = None
    floor: str | None = None
    street: str | None = None
    locality: str | None = None
    landmark: str | None = None
    instructions: str | None = None
    city: str | None = None
    state: str | None = None
    pincode: str | None = Field(default=None, pattern=PINCODE_PATTERN)
    latitude: float | None = None
    longitude: float | None = None
    is_default: bool | None = None


class CustomerAddressResponse(CustomerAddressBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    created_at: datetime


class WorkerLocationBase(_AddressFields):
    service_radius_km: Decimal = Field(default=Decimal("5.00"), ge=0, le=100)
    service_mode: ServiceMode = ServiceMode.VISIT
    is_primary: bool = False
    # Opt-in flag: only public locations may appear on the worker's
    # public profile — private home/shop details stay private.
    is_public: bool = False


class WorkerLocationCreate(WorkerLocationBase):
    worker_id: uuid.UUID
    city: str | None = Field(default=None, max_length=120)
    state: str | None = Field(default=None, max_length=120)
    pincode: str | None = Field(default=None, pattern=PINCODE_PATTERN)


class WorkerLocationUpdate(BaseModel):
    label: str | None = Field(default=None, max_length=40)
    house_flat_room: str | None = None
    building: str | None = None
    floor: str | None = None
    street: str | None = None
    locality: str | None = None
    landmark: str | None = None
    instructions: str | None = None
    city: str | None = None
    state: str | None = None
    pincode: str | None = Field(default=None, pattern=PINCODE_PATTERN)
    latitude: float | None = None
    longitude: float | None = None
    service_radius_km: Decimal | None = Field(default=None, ge=0, le=100)
    service_mode: ServiceMode | None = None
    is_primary: bool | None = None
    is_public: bool | None = None


class WorkerLocationResponse(WorkerLocationBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    worker_id: uuid.UUID
    city: str | None
    state: str | None
    pincode: str | None
    created_at: datetime
