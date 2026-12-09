import uuid
from datetime import datetime

from app.database import DatabaseConnection
from app.models import BookingType, JobOrder, OrderStatus, UserRole
from app.repositories.notifications import enqueue_order_notification
from app.services.notification_messages import build_worker_order_message

ORDER_QUERY = """
    SELECT
        o.*,
        customer.name AS customer_name,
        worker.name AS worker_name
    FROM job_orders AS o
    JOIN users AS customer ON customer.id = o.customer_id
    JOIN users AS worker ON worker.id = o.worker_id
"""


def create_order(
    connection: DatabaseConnection,
    *,
    customer_id: uuid.UUID,
    worker_id: uuid.UUID,
    booking_type: BookingType,
    item_count: int | None,
    notes: str | None,
    attachment_url: str | None,
    total_amount: float,
    scheduled_for: datetime | None,
    subscription_id: uuid.UUID | None = None,
) -> JobOrder:
    order_id = uuid.uuid4()
    with connection:
        worker = connection.execute(
            """
            SELECT u.phone, p.sms_notifications_enabled
            FROM users AS u
            JOIN worker_profiles AS p ON p.user_id = u.id
            WHERE u.id = ?
            """,
            (str(worker_id),),
        ).fetchone()
        if worker is None:
            raise RuntimeError("Order worker could not be loaded.")
        connection.execute(
            """
            INSERT INTO job_orders (
                id, customer_id, worker_id, subscription_id, booking_type,
                item_count, notes, attachment_url, total_amount, status,
                scheduled_for
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                str(order_id),
                str(customer_id),
                str(worker_id),
                str(subscription_id) if subscription_id is not None else None,
                booking_type.value,
                item_count,
                notes,
                attachment_url,
                total_amount,
                OrderStatus.PENDING.value,
                scheduled_for.isoformat() if scheduled_for else None,
            ),
        )
        if worker["sms_notifications_enabled"]:
            enqueue_order_notification(
                connection,
                order_id=order_id,
                worker_id=worker_id,
                recipient_phone=worker["phone"],
                message=build_worker_order_message(order_id, booking_type),
            )
    order = get_order(connection, order_id)
    if order is None:
        raise RuntimeError("Created job order could not be loaded.")
    return order


def get_order(
    connection: DatabaseConnection,
    order_id: uuid.UUID,
) -> JobOrder | None:
    row = connection.execute(
        ORDER_QUERY + " WHERE o.id = ?",
        (str(order_id),),
    ).fetchone()
    return JobOrder.from_row(row) if row is not None else None


def list_orders_for_user(
    connection: DatabaseConnection,
    *,
    user_id: uuid.UUID,
    role: UserRole,
) -> list[JobOrder]:
    column = "customer_id" if role == UserRole.CUSTOMER else "worker_id"
    rows = connection.execute(
        ORDER_QUERY + f" WHERE o.{column} = ? ORDER BY o.created_at DESC, o.id",
        (str(user_id),),
    ).fetchall()
    return [JobOrder.from_row(row) for row in rows]


def update_order_status(
    connection: DatabaseConnection,
    *,
    order_id: uuid.UUID,
    current_status: OrderStatus,
    new_status: OrderStatus,
) -> bool:
    with connection:
        cursor = connection.execute(
            """
            UPDATE job_orders
            SET status = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ? AND status = ?
            """,
            (new_status.value, str(order_id), current_status.value),
        )
    return cursor.rowcount == 1
