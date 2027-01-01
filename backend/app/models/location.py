import enum
import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import Boolean, CheckConstraint, DateTime, Enum, Float, ForeignKey, Numeric, String, Text, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.worker import ServiceMode

# Six-digit Indian postal code — enforced at the DB level so malformed
# PINs can never be stored, regardless of which client wrote the row.
PINCODE_CHECK = "pincode IS NULL OR pincode ~ '^\\d{6}$'"


class CustomerAddress(Base):
    """Saved customer addresses (Swiggy-style). Kept strictly separate
    from WorkerLocation — a customer address is a delivery/service
    destination, never a worker's base."""

    __tablename__ = "customer_addresses"
    __table_args__ = (CheckConstraint(PINCODE_CHECK, name="ck_customer_address_pincode"),)

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    label: Mapped[str] = mapped_column(String(40), nullable=False, default="Home")
    house_flat_room: Mapped[str | None] = mapped_column(String(120), nullable=True)
    building: Mapped[str | None] = mapped_column(String(160), nullable=True)
    floor: Mapped[str | None] = mapped_column(String(40), nullable=True)
    street: Mapped[str | None] = mapped_column(String(160), nullable=True)
    locality: Mapped[str | None] = mapped_column(String(120), nullable=True)
    landmark: Mapped[str | None] = mapped_column(String(160), nullable=True)
    # Gate/entrance number + worker directions both map here.
    instructions: Mapped[str | None] = mapped_column(Text, nullable=True)
    city: Mapped[str] = mapped_column(String(120), nullable=False)
    state: Mapped[str] = mapped_column(String(120), nullable=False)
    pincode: Mapped[str | None] = mapped_column(String(6), nullable=True)
    latitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    longitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    is_default: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    user = relationship("User", back_populates="addresses")


class WorkerLocation(Base):
    """A worker's working location + service area. Full address detail is
    stored for the worker's own use; `is_public` marks the opt-in shop
    address that may be shown publicly — private home details must never
    be rendered on public profiles."""

    __tablename__ = "worker_locations"
    __table_args__ = (CheckConstraint(PINCODE_CHECK, name="ck_worker_location_pincode"),)

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    worker_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("worker_profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    label: Mapped[str] = mapped_column(String(40), nullable=False, default="Home")
    house_flat_room: Mapped[str | None] = mapped_column(String(120), nullable=True)
    building: Mapped[str | None] = mapped_column(String(160), nullable=True)
    floor: Mapped[str | None] = mapped_column(String(40), nullable=True)
    street: Mapped[str | None] = mapped_column(String(160), nullable=True)
    locality: Mapped[str | None] = mapped_column(String(120), nullable=True)
    landmark: Mapped[str | None] = mapped_column(String(160), nullable=True)
    instructions: Mapped[str | None] = mapped_column(Text, nullable=True)
    city: Mapped[str | None] = mapped_column(String(120), nullable=True)
    state: Mapped[str | None] = mapped_column(String(120), nullable=True)
    pincode: Mapped[str | None] = mapped_column(String(6), nullable=True)
    latitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    longitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    # How far the worker travels from this location for bookings.
    service_radius_km: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False, default=Decimal("5.00"))
    service_mode: Mapped[ServiceMode] = mapped_column(
        Enum(ServiceMode, name="service_mode", native_enum=True, values_callable=lambda e: [m.value for m in e]),
        nullable=False,
        default=ServiceMode.VISITS_CUSTOMER,
    )
    is_primary: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    # Opt-in: only locations flagged public may show shop address on the
    # worker's public profile. Private addresses stay worker/admin-only.
    is_public: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    worker = relationship("WorkerProfile", back_populates="locations")
