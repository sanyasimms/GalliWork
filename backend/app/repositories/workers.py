import uuid

from app.database import DatabaseConnection
from app.models import WorkerCategory, WorkerProfile


def save_worker_profile(
    connection: DatabaseConnection,
    *,
    user_id: uuid.UUID,
    category: WorkerCategory,
    spot_description: str,
    latitude: float,
    longitude: float,
    base_rate: float,
    rate_unit: str,
) -> WorkerProfile:
    with connection:
        connection.execute(
            """
            INSERT INTO worker_profiles (
                user_id, category, spot_description, latitude, longitude,
                base_rate, rate_unit
            )
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id) DO UPDATE SET
                category = excluded.category,
                spot_description = excluded.spot_description,
                latitude = excluded.latitude,
                longitude = excluded.longitude,
                base_rate = excluded.base_rate,
                rate_unit = excluded.rate_unit,
                updated_at = CURRENT_TIMESTAMP
            """,
            (
                str(user_id),
                category.value,
                spot_description,
                latitude,
                longitude,
                base_rate,
                rate_unit,
            ),
        )
    profile = get_worker_profile(connection, user_id)
    if profile is None:
        raise RuntimeError("Saved worker profile could not be loaded.")
    return profile


def get_worker_profile(
    connection: DatabaseConnection,
    user_id: uuid.UUID,
) -> WorkerProfile | None:
    row = connection.execute(
        """
        SELECT p.*, u.name
        FROM worker_profiles AS p
        JOIN users AS u ON u.id = p.user_id
        WHERE p.user_id = ?
        """,
        (str(user_id),),
    ).fetchone()
    return WorkerProfile.from_row(row) if row is not None else None


def set_worker_status(
    connection: DatabaseConnection,
    *,
    user_id: uuid.UUID,
    is_available: bool,
    latitude: float | None = None,
    longitude: float | None = None,
) -> WorkerProfile | None:
    if (latitude is None) != (longitude is None):
        raise ValueError("Latitude and longitude must be provided together.")

    if latitude is None:
        cursor = connection.execute(
            """
            UPDATE worker_profiles
            SET is_available = ?, updated_at = CURRENT_TIMESTAMP
            WHERE user_id = ?
            """,
            (int(is_available), str(user_id)),
        )
    else:
        cursor = connection.execute(
            """
            UPDATE worker_profiles
            SET is_available = ?, latitude = ?, longitude = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE user_id = ?
            """,
            (int(is_available), latitude, longitude, str(user_id)),
        )
    connection.commit()
    if cursor.rowcount == 0:
        return None
    return get_worker_profile(connection, user_id)


def set_worker_sms_notifications(
    connection: sqlite3.Connection,
    *,
    user_id: uuid.UUID,
    enabled: bool,
) -> bool:
    with connection:
        cursor = connection.execute(
            """
            UPDATE worker_profiles
            SET sms_notifications_enabled = ?, updated_at = CURRENT_TIMESTAMP
            WHERE user_id = ?
            """,
            (int(enabled), str(user_id)),
        )
    return cursor.rowcount == 1


def list_available_workers(
    connection: DatabaseConnection,
    category: WorkerCategory | None = None,
) -> list[WorkerProfile]:
    if category is None:
        rows = connection.execute(
            """
            SELECT p.*, u.name
            FROM worker_profiles AS p
            JOIN users AS u ON u.id = p.user_id
            WHERE p.is_available = 1
            """
        ).fetchall()
    else:
        rows = connection.execute(
            """
            SELECT p.*, u.name
            FROM worker_profiles AS p
            JOIN users AS u ON u.id = p.user_id
            WHERE p.is_available = 1 AND p.category = ?
            """,
            (category.value,),
        ).fetchall()
    return [WorkerProfile.from_row(row) for row in rows]
