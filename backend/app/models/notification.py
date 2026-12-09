import uuid
from dataclasses import dataclass


@dataclass(frozen=True)
class NotificationOutboxItem:
    id: uuid.UUID
    worker_id: uuid.UUID
    recipient_phone: str
    message: str
    attempt_count: int
