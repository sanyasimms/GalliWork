import sqlite3
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Protocol

from app.repositories.notifications import (
    claim_next_notification,
    mark_notification_sent,
    record_notification_failure,
)
from app.services.twilio_messaging import SmsNotificationDeliveryError


class SmsSender(Protocol):
    def send_sms(self, recipient: str, message: str) -> None: ...


@dataclass(frozen=True)
class NotificationDispatchResult:
    sent: int
    retrying: int
    failed: int


def dispatch_pending_notifications(
    connection: sqlite3.Connection,
    sender: SmsSender,
    *,
    now: datetime | None = None,
) -> NotificationDispatchResult:
    current_time = now or datetime.now(timezone.utc)
    if current_time.tzinfo is None or current_time.utcoffset() is None:
        raise ValueError("Current time must include a timezone.")
    current_time = current_time.astimezone(timezone.utc)
    sent = 0
    retrying = 0
    failed = 0

    while True:
        notification = claim_next_notification(
            connection,
            now=current_time,
        )
        if notification is None:
            break
        try:
            sender.send_sms(notification.recipient_phone, notification.message)
        except SmsNotificationDeliveryError as error:
            terminal = record_notification_failure(
                connection,
                notification=notification,
                failed_at=current_time,
                error_message=str(error),
            )
            if terminal:
                failed += 1
            else:
                retrying += 1
        else:
            mark_notification_sent(
                connection,
                notification_id=notification.id,
                sent_at=current_time,
            )
            sent += 1

    return NotificationDispatchResult(
        sent=sent,
        retrying=retrying,
        failed=failed,
    )
