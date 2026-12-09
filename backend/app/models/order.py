import enum
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone

from app.database import DatabaseRow


class BookingType(str, enum.Enum):
    MICRO_PICKUP = "MICRO_PICKUP"
    SCHEDULED_VISIT = "SCHEDULED_VISIT"
    SUBSCRIPTION = "SUBSCRIPTION"


class OrderStatus(str, enum.Enum):
    PENDING = "PENDING"
    ACCEPTED = "ACCEPTED"
    PICKED_UP = "PICKED_UP"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"


@dataclass(frozen=True)
class JobOrder:
    id: uuid.UUID
    customer_id: uuid.UUID
    customer_name: str
    worker_id: uuid.UUID
    worker_name: str
    subscription_id: uuid.UUID | None
    booking_type: BookingType
    item_count: int | None
    notes: str | None
    attachment_url: str | None
    total_amount: float
    status: OrderStatus
    scheduled_for: datetime | None
    created_at: datetime
    updated_at: datetime

    @classmethod
    def from_row(cls, row: DatabaseRow) -> "JobOrder":
        scheduled_for = (
            datetime.fromisoformat(row["scheduled_for"])
            if row["scheduled_for"] is not None
            else None
        )
        created_at = datetime.fromisoformat(row["created_at"])
        updated_at = datetime.fromisoformat(row["updated_at"])
        if scheduled_for is not None and scheduled_for.tzinfo is None:
            scheduled_for = scheduled_for.replace(tzinfo=timezone.utc)
        if created_at.tzinfo is None:
            created_at = created_at.replace(tzinfo=timezone.utc)
        if updated_at.tzinfo is None:
            updated_at = updated_at.replace(tzinfo=timezone.utc)
        return cls(
            id=uuid.UUID(row["id"]),
            customer_id=uuid.UUID(row["customer_id"]),
            customer_name=row["customer_name"],
            worker_id=uuid.UUID(row["worker_id"]),
            worker_name=row["worker_name"],
            subscription_id=(
                uuid.UUID(row["subscription_id"])
                if row["subscription_id"] is not None
                else None
            ),
            booking_type=BookingType(row["booking_type"]),
            item_count=row["item_count"],
            notes=row["notes"],
            attachment_url=row["attachment_url"],
            total_amount=row["total_amount"],
            status=OrderStatus(row["status"]),
            scheduled_for=scheduled_for,
            created_at=created_at,
            updated_at=updated_at,
        )
