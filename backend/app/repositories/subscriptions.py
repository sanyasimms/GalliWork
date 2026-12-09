import uuid
from datetime import datetime, timezone

from app.database import DatabaseConnection
from app.models import Subscription, SubscriptionStatus, UserRole

SUBSCRIPTION_QUERY = """
    SELECT
        s.*,
        customer.name AS customer_name,
        worker.name AS worker_name,
        worker_profile.category AS worker_category
    FROM subscriptions AS s
    JOIN users AS customer ON customer.id = s.customer_id
    JOIN users AS worker ON worker.id = s.worker_id
    JOIN worker_profiles AS worker_profile ON worker_profile.user_id = s.worker_id
"""


def create_subscription(
    connection: DatabaseConnection,
    *,
    customer_id: uuid.UUID,
    worker_id: uuid.UUID,
    frequency_days: int,
    preferred_slot: str,
    estimated_items: int,
    next_run_at: datetime,
) -> Subscription:
    subscription_id = uuid.uuid4()
    with connection:
        connection.execute(
            """
            INSERT INTO subscriptions (
                id, customer_id, worker_id, frequency_days, preferred_slot,
                estimated_items, status, next_run_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                str(subscription_id),
                str(customer_id),
                str(worker_id),
                frequency_days,
                preferred_slot,
                estimated_items,
                SubscriptionStatus.ACTIVE.value,
                next_run_at.astimezone(timezone.utc).isoformat(),
            ),
        )
    subscription = get_subscription(connection, subscription_id)
    if subscription is None:
        raise RuntimeError("Created subscription could not be loaded.")
    return subscription


def get_subscription(
    connection: DatabaseConnection,
    subscription_id: uuid.UUID,
) -> Subscription | None:
    row = connection.execute(
        SUBSCRIPTION_QUERY + " WHERE s.id = ?",
        (str(subscription_id),),
    ).fetchone()
    return Subscription.from_row(row) if row is not None else None


def list_subscriptions_for_user(
    connection: DatabaseConnection,
    *,
    user_id: uuid.UUID,
    role: UserRole,
) -> list[Subscription]:
    column = "customer_id" if role == UserRole.CUSTOMER else "worker_id"
    rows = connection.execute(
        SUBSCRIPTION_QUERY
        + f" WHERE s.{column} = ? ORDER BY s.created_at DESC, s.id",
        (str(user_id),),
    ).fetchall()
    return [Subscription.from_row(row) for row in rows]


def update_subscription(
    connection: DatabaseConnection,
    *,
    subscription_id: uuid.UUID,
    current_status: SubscriptionStatus,
    current_skip_next_cycle: bool,
    status: SubscriptionStatus,
    skip_next_cycle: bool,
    next_run_at: datetime,
) -> Subscription | None:
    with connection:
        cursor = connection.execute(
            """
            UPDATE subscriptions
            SET status = ?, skip_next_cycle = ?, next_run_at = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ? AND status = ? AND skip_next_cycle = ?
            """,
            (
                status.value,
                int(skip_next_cycle),
                next_run_at.isoformat(),
                str(subscription_id),
                current_status.value,
                int(current_skip_next_cycle),
            ),
        )
    if cursor.rowcount == 0:
        return None
    return get_subscription(connection, subscription_id)
