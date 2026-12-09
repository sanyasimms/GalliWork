import uuid
from dataclasses import dataclass
from datetime import datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

 feat/postgresql-production-readiness
from app.database import DatabaseConnection

from app.models import BookingType
from app.repositories.notifications import enqueue_order_notification
from app.services.notification_messages import build_worker_order_message


SUBSCRIPTION_TIMEZONE = ZoneInfo("Asia/Kolkata")


@dataclass(frozen=True)
class SubscriptionRunResult:
    generated_orders: int
    skipped_cycles: int


def first_run_at(
    preferred_slot: time,
    *,
    now: datetime | None = None,
) -> datetime:
    current_time = now or datetime.now(timezone.utc)
    if current_time.tzinfo is None or current_time.utcoffset() is None:
        raise ValueError("Current time must include a timezone.")
    if preferred_slot.tzinfo is not None:
        raise ValueError("Preferred slot must be a local wall-clock time.")

    local_now = current_time.astimezone(SUBSCRIPTION_TIMEZONE)
    candidate = datetime.combine(
        local_now.date(),
        preferred_slot,
        tzinfo=SUBSCRIPTION_TIMEZONE,
    )
    if candidate <= local_now:
        candidate += timedelta(days=1)
    return candidate.astimezone(timezone.utc)


def next_future_run_at(
    due_at: datetime,
    *,
    frequency_days: int,
    now: datetime,
) -> datetime:
    next_local = due_at.astimezone(SUBSCRIPTION_TIMEZONE)
    local_now = now.astimezone(SUBSCRIPTION_TIMEZONE)
    interval = timedelta(days=frequency_days)
    while next_local <= local_now:
        next_local += interval
    return next_local.astimezone(timezone.utc)


def process_due_subscriptions(
    connection: DatabaseConnection,
    *,
    now: datetime | None = None,
) -> SubscriptionRunResult:
    current_time = now or datetime.now(timezone.utc)
    if current_time.tzinfo is None or current_time.utcoffset() is None:
        raise ValueError("Current time must include a timezone.")
    current_time = current_time.astimezone(timezone.utc)
    generated_orders = 0
    skipped_cycles = 0

    connection.execute("BEGIN IMMEDIATE")
    with connection:
        due_subscriptions = connection.execute(
            """
            SELECT
                s.id,
                s.customer_id,
                s.worker_id,
                s.frequency_days,
                s.estimated_items,
                s.skip_next_cycle,
                s.next_run_at,
                customer.gate_instructions,
                worker_profile.base_rate,
                worker_profile.sms_notifications_enabled,
                worker.phone AS worker_phone
            FROM subscriptions AS s
            JOIN users AS customer ON customer.id = s.customer_id
            JOIN users AS worker ON worker.id = s.worker_id
            JOIN worker_profiles AS worker_profile
                ON worker_profile.user_id = s.worker_id
            WHERE s.status = 'ACTIVE' AND s.next_run_at <= ?
            ORDER BY s.next_run_at, s.id
            """,
            (current_time.isoformat(),),
        ).fetchall()

        for subscription in due_subscriptions:
            due_at = datetime.fromisoformat(subscription["next_run_at"])
            if due_at.tzinfo is None:
                due_at = due_at.replace(tzinfo=timezone.utc)
            due_at = due_at.astimezone(timezone.utc)
            subscription_id = uuid.UUID(subscription["id"])
            should_skip = bool(subscription["skip_next_cycle"])
            generated_order_id: str | None = None

            if should_skip:
                skipped_cycles += 1
                run_status = "SKIPPED"
            else:
                order_id = uuid.uuid4()
                connection.execute(
                    """
                    INSERT INTO job_orders (
                        id, customer_id, worker_id, subscription_id, booking_type,
                        item_count, notes, total_amount, status, scheduled_for
                    )
                    VALUES (?, ?, ?, ?, 'SUBSCRIPTION', ?, ?, ?, 'PENDING', ?)
                    """,
                    (
                        str(order_id),
                        subscription["customer_id"],
                        subscription["worker_id"],
                        str(subscription_id),
                        subscription["estimated_items"],
                        subscription["gate_instructions"],
                        round(
                            subscription["base_rate"]
                            * subscription["estimated_items"],
                            2,
                        ),
                        due_at.isoformat(),
                    ),
                )
                if subscription["sms_notifications_enabled"]:
                    enqueue_order_notification(
                        connection,
                        order_id=order_id,
                        worker_id=uuid.UUID(subscription["worker_id"]),
                        recipient_phone=subscription["worker_phone"],
                        message=build_worker_order_message(
                            order_id,
                            BookingType.SUBSCRIPTION,
                        ),
                    )
                generated_order_id = str(order_id)
                generated_orders += 1
                run_status = "GENERATED"

            connection.execute(
                """
                INSERT INTO subscription_runs (
                    id, subscription_id, scheduled_for, generated_order_id, status
                )
                VALUES (?, ?, ?, ?, ?)
                """,
                (
                    str(uuid.uuid4()),
                    str(subscription_id),
                    due_at.isoformat(),
                    generated_order_id,
                    run_status,
                ),
            )
            next_run_at = next_future_run_at(
                due_at,
                frequency_days=subscription["frequency_days"],
                now=current_time,
            )
            connection.execute(
                """
                UPDATE subscriptions
                SET next_run_at = ?, skip_next_cycle = 0,
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = ?
                """,
                (next_run_at.isoformat(), str(subscription_id)),
            )

    return SubscriptionRunResult(
        generated_orders=generated_orders,
        skipped_cycles=skipped_cycles,
    )
