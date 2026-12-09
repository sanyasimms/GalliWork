import sqlite3
import uuid
from datetime import datetime, timedelta, timezone

from app.models import NotificationOutboxItem

MAX_NOTIFICATION_ATTEMPTS = 5
NOTIFICATION_LEASE = timedelta(minutes=2)


def enqueue_order_notification(
    connection: sqlite3.Connection,
    *,
    order_id: uuid.UUID,
    worker_id: uuid.UUID,
    recipient_phone: str,
    message: str,
) -> None:
    now = datetime.now(timezone.utc).isoformat()
    connection.execute(
        """
        INSERT INTO notification_outbox (
            id, job_order_id, worker_id, recipient_phone, message, status,
            next_attempt_at
        )
        VALUES (?, ?, ?, ?, ?, 'PENDING', ?)
        """,
        (
            str(uuid.uuid4()),
            str(order_id),
            str(worker_id),
            recipient_phone,
            message,
            now,
        ),
    )


def claim_next_notification(
    connection: sqlite3.Connection,
    *,
    now: datetime,
) -> NotificationOutboxItem | None:
    current_time = now.astimezone(timezone.utc)
    now_iso = current_time.isoformat()
    lease_until = (current_time + NOTIFICATION_LEASE).isoformat()
    connection.execute("BEGIN IMMEDIATE")
    with connection:
        connection.execute(
            """
            UPDATE notification_outbox
            SET status = 'CANCELLED', claim_expires_at = NULL,
                last_error = 'Worker opted out of SMS.'
            WHERE worker_id IN (
                SELECT user_id
                FROM worker_profiles
                WHERE sms_notifications_enabled = 0
            )
            AND (
                status = 'PENDING'
                OR (status = 'PROCESSING' AND claim_expires_at <= ?)
            )
            """,
            (now_iso,),
        )
        connection.execute(
            """
            UPDATE notification_outbox
            SET status = 'FAILED', claim_expires_at = NULL,
                last_error = 'Maximum notification attempts exceeded.'
            WHERE status = 'PROCESSING'
                AND claim_expires_at <= ?
                AND attempt_count >= ?
            """,
            (now_iso, MAX_NOTIFICATION_ATTEMPTS),
        )
        row = connection.execute(
            """
            SELECT n.*
            FROM notification_outbox AS n
            JOIN worker_profiles AS worker
                ON worker.user_id = n.worker_id
            WHERE worker.sms_notifications_enabled = 1
                AND (
                    (n.status = 'PENDING' AND n.next_attempt_at <= ?)
                    OR (
                        n.status = 'PROCESSING'
                        AND n.claim_expires_at <= ?
                        AND n.attempt_count < ?
                    )
                )
            ORDER BY n.created_at, n.id
            LIMIT 1
            """,
            (now_iso, now_iso, MAX_NOTIFICATION_ATTEMPTS),
        ).fetchone()
        if row is None:
            return None
        attempt_count = row["attempt_count"] + 1
        cursor = connection.execute(
            """
            UPDATE notification_outbox
            SET status = 'PROCESSING', attempt_count = ?,
                claim_expires_at = ?, last_error = NULL
            WHERE id = ?
            """,
            (attempt_count, lease_until, row["id"]),
        )
        if cursor.rowcount != 1:
            raise RuntimeError("Notification could not be claimed.")
        return NotificationOutboxItem(
            id=uuid.UUID(row["id"]),
            worker_id=uuid.UUID(row["worker_id"]),
            recipient_phone=row["recipient_phone"],
            message=row["message"],
            attempt_count=attempt_count,
        )


def mark_notification_sent(
    connection: sqlite3.Connection,
    *,
    notification_id: uuid.UUID,
    sent_at: datetime,
) -> None:
    with connection:
        cursor = connection.execute(
            """
            UPDATE notification_outbox
            SET status = 'SENT', sent_at = ?, claim_expires_at = NULL,
                last_error = NULL
            WHERE id = ? AND status = 'PROCESSING'
            """,
            (
                sent_at.astimezone(timezone.utc).isoformat(),
                str(notification_id),
            ),
        )
    if cursor.rowcount != 1:
        raise RuntimeError("Sent notification could not be recorded.")


def record_notification_failure(
    connection: sqlite3.Connection,
    *,
    notification: NotificationOutboxItem,
    failed_at: datetime,
    error_message: str,
) -> bool:
    terminal = notification.attempt_count >= MAX_NOTIFICATION_ATTEMPTS
    retry_delay = min(60 * 2 ** (notification.attempt_count - 1), 3600)
    next_attempt_at = (
        failed_at.astimezone(timezone.utc) + timedelta(seconds=retry_delay)
    )
    next_status = "FAILED" if terminal else "PENDING"
    with connection:
        cursor = connection.execute(
            """
            UPDATE notification_outbox
            SET status = ?, next_attempt_at = ?, claim_expires_at = NULL,
                last_error = ?
            WHERE id = ? AND status = 'PROCESSING'
            """,
            (
                next_status,
                next_attempt_at.isoformat(),
                error_message,
                str(notification.id),
            ),
        )
    if cursor.rowcount != 1:
        raise RuntimeError("Notification failure could not be recorded.")
    return terminal
