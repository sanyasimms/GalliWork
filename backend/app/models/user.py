import enum
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone

from app.database import DatabaseRow


class UserRole(str, enum.Enum):
    CUSTOMER = "CUSTOMER"
    WORKER = "WORKER"


@dataclass(frozen=True)
class User:
    id: uuid.UUID
    name: str
    phone: str
    role: UserRole
    locality: str | None
    gate_instructions: str | None
    created_at: datetime

    @classmethod
    def from_row(cls, row: DatabaseRow) -> "User":
        created_at = datetime.fromisoformat(row["created_at"])
        if created_at.tzinfo is None:
            created_at = created_at.replace(tzinfo=timezone.utc)
        return cls(
            id=uuid.UUID(row["id"]),
            name=row["name"],
            phone=row["phone"],
            role=UserRole(row["role"]),
            locality=row["locality"],
            gate_instructions=row["gate_instructions"],
            created_at=created_at,
        )
