import enum
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone

from app.database import DatabaseRow

from app.models.worker import WorkerCategory


class SubscriptionStatus(str, enum.Enum):
    ACTIVE = "ACTIVE"
    PAUSED = "PAUSED"
    CANCELLED = "CANCELLED"


@dataclass(frozen=True)
class Subscription:
    id: uuid.UUID
    customer_id: uuid.UUID
    customer_name: str
    worker_id: uuid.UUID
    worker_name: str
    worker_category: WorkerCategory
    frequency_days: int
    preferred_slot: str
    estimated_items: int
    status: SubscriptionStatus
    skip_next_cycle: bool
    next_run_at: datetime
    created_at: datetime
    updated_at: datetime

    @classmethod
    def from_row(cls, row: DatabaseRow) -> "Subscription":
        next_run_at = datetime.fromisoformat(row["next_run_at"])
        created_at = datetime.fromisoformat(row["created_at"])
        updated_at = datetime.fromisoformat(row["updated_at"])
        if next_run_at.tzinfo is None:
            next_run_at = next_run_at.replace(tzinfo=timezone.utc)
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
            worker_category=WorkerCategory(row["worker_category"]),
            frequency_days=row["frequency_days"],
            preferred_slot=row["preferred_slot"],
            estimated_items=row["estimated_items"],
            status=SubscriptionStatus(row["status"]),
            skip_next_cycle=bool(row["skip_next_cycle"]),
            next_run_at=next_run_at,
            created_at=created_at,
            updated_at=updated_at,
        )
