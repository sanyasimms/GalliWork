import uuid
from datetime import datetime
from decimal import Decimal
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.models.commerce import BookingStatus, BookingType, OrderStatus, PaymentMethod, PaymentStatus


# ---------- cart ----------

class CartItemCreate(BaseModel):
    worker_service_id: uuid.UUID
    quantity: int = Field(default=1, ge=1, le=20)
    details: dict[str, Any] | None = None


class CartItemUpdate(BaseModel):
    quantity: int | None = Field(default=None, ge=1, le=20)
    details: dict[str, Any] | None = None


class CartItemResponse(BaseModel):
    """Enriched cart line — price always comes from the DB, never client."""
    id: uuid.UUID
    worker_service_id: uuid.UUID
    quantity: int
    details: dict[str, Any] | None
    unit_price: Decimal
    line_total: Decimal
    pricing_type: str
    service_id: uuid.UUID
    service_name: str
    worker_id: uuid.UUID
    worker_name: str
    is_available: bool


class CartResponse(BaseModel):
    id: uuid.UUID
    items: list[CartItemResponse]
    total: Decimal
    item_count: int


# ---------- checkout ----------

class CheckoutRequest(BaseModel):
    cart_item_ids: list[uuid.UUID] = Field(min_length=1)
    address_id: uuid.UUID | None = None
    instructions: str | None = Field(default=None, max_length=1000)
    booking_type: BookingType = BookingType.INSTANT
    scheduled_for: datetime | None = None
    payment_method: PaymentMethod
    # Client-generated key — retries with the same key return the same
    # order instead of creating duplicates.
    idempotency_key: str | None = Field(default=None, max_length=80)

    @model_validator(mode="after")
    def _check_schedule(self):
        if self.booking_type == BookingType.SCHEDULED and self.scheduled_for is None:
            raise ValueError("scheduled_for is required for scheduled bookings")
        return self


# ---------- bookings / orders ----------

class BookingItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    service_name: str
    price: Decimal
    pricing_type: str
    quantity: int
    details: dict[str, Any] | None
    line_total: Decimal


class BookingResponse(BaseModel):
    id: uuid.UUID
    booking_number: str
    order_id: uuid.UUID
    order_number: str
    customer_id: uuid.UUID
    customer_name: str
    worker_id: uuid.UUID
    worker_name: str
    status: BookingStatus
    booking_type: BookingType
    scheduled_for: datetime | None
    service_address: str | None
    instructions: str | None
    payment_method: PaymentMethod
    payment_status: PaymentStatus
    total_amount: Decimal
    items: list[BookingItemResponse]
    created_at: datetime


class OrderResponse(BaseModel):
    id: uuid.UUID
    order_number: str
    customer_id: uuid.UUID
    address_id: uuid.UUID | None
    instructions: str | None
    payment_method: PaymentMethod
    payment_status: PaymentStatus
    status: OrderStatus
    total_amount: Decimal
    bookings: list[BookingResponse]
    created_at: datetime


class ReviewCreate(BaseModel):
    booking_id: uuid.UUID
    rating: int = Field(ge=1, le=5)
    comment: str | None = Field(default=None, max_length=1000)


class ReviewResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    booking_id: uuid.UUID
    customer_id: uuid.UUID
    customer_name: str
    worker_id: uuid.UUID
    rating: int
    comment: str | None
    created_at: datetime
