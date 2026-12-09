import uuid
from dataclasses import dataclass
from datetime import datetime, timezone

from app.database import DatabaseRow


@dataclass(frozen=True)
class Review:
    id: uuid.UUID
    job_order_id: uuid.UUID
    customer_id: uuid.UUID
    customer_name: str
    worker_id: uuid.UUID
    rating: int
    comment: str | None
    is_neighbor_vouch: bool
    created_at: datetime

    @classmethod
    def from_row(cls, row: DatabaseRow) -> "Review":
        created_at = datetime.fromisoformat(row["created_at"])
        if created_at.tzinfo is None:
            created_at = created_at.replace(tzinfo=timezone.utc)
        return cls(
            id=uuid.UUID(row["id"]),
            job_order_id=uuid.UUID(row["job_order_id"]),
            customer_id=uuid.UUID(row["customer_id"]),
            customer_name=row["customer_name"],
            worker_id=uuid.UUID(row["worker_id"]),
            rating=row["rating"],
            comment=row["comment"],
            is_neighbor_vouch=bool(row["is_neighbor_vouch"]),
            created_at=created_at,
        )
