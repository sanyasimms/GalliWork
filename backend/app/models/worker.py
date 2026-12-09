import enum
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone

from app.database import DatabaseRow


class WorkerCategory(str, enum.Enum):
    IRONING = "IRONING"
    TAILOR = "TAILOR"
    PLUMBER = "PLUMBER"
    ELECTRICIAN = "ELECTRICIAN"
    MAID = "MAID"
    CARPENTER = "CARPENTER"


@dataclass(frozen=True)
class WorkerProfile:
    user_id: uuid.UUID
    name: str
    category: WorkerCategory
    spot_description: str
    latitude: float
    longitude: float
    base_rate: float
    rate_unit: str
    is_available: bool
    sms_notifications_enabled: bool
    updated_at: datetime

    @classmethod
    def from_row(cls, row: DatabaseRow) -> "WorkerProfile":
        updated_at = datetime.fromisoformat(row["updated_at"])
        if updated_at.tzinfo is None:
            updated_at = updated_at.replace(tzinfo=timezone.utc)
        return cls(
            user_id=uuid.UUID(row["user_id"]),
            name=row["name"],
            category=WorkerCategory(row["category"]),
            spot_description=row["spot_description"],
            latitude=row["latitude"],
            longitude=row["longitude"],
            base_rate=row["base_rate"],
            rate_unit=row["rate_unit"],
            is_available=bool(row["is_available"]),
            sms_notifications_enabled=bool(row["sms_notifications_enabled"]),
            updated_at=updated_at,
        )
