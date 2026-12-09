import uuid

from app.database import DatabaseConnection
from app.models import User, UserRole


def create_user(
    connection: DatabaseConnection,
    *,
    name: str,
    phone: str,
    role: UserRole,
    locality: str | None = None,
    gate_instructions: str | None = None,
) -> User:
    user_id = uuid.uuid4()
    with connection:
        connection.execute(
            """
            INSERT INTO users (id, name, phone, role, locality, gate_instructions)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (str(user_id), name, phone, role.value, locality, gate_instructions),
        )

    row = connection.execute(
        "SELECT * FROM users WHERE id = ?", (str(user_id),)
    ).fetchone()
    if row is None:
        raise RuntimeError("Created user could not be loaded from the database.")
    return User.from_row(row)


def get_user_by_phone(
    connection: DatabaseConnection,
    phone: str,
) -> User | None:
    row = connection.execute(
        "SELECT * FROM users WHERE phone = ?", (phone,)
    ).fetchone()
    return User.from_row(row) if row is not None else None


def get_user_by_id(
    connection: DatabaseConnection,
    user_id: uuid.UUID,
) -> User | None:
    row = connection.execute(
        "SELECT * FROM users WHERE id = ?",
        (str(user_id),),
    ).fetchone()
    return User.from_row(row) if row is not None else None


def update_user_locality(
    connection: DatabaseConnection,
    *,
    user_id: uuid.UUID,
    locality: str,
) -> User | None:
    normalized_locality = locality.strip()
    if not normalized_locality:
        raise ValueError("Locality must not be empty.")
    with connection:
        cursor = connection.execute(
            "UPDATE users SET locality = ? WHERE id = ?",
            (normalized_locality, str(user_id)),
        )
    if cursor.rowcount == 0:
        return None
    return get_user_by_id(connection, user_id)
