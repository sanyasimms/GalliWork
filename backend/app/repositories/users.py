import sqlite3
import uuid

from app.models import User, UserRole


def create_user(
    connection: sqlite3.Connection,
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
    connection: sqlite3.Connection,
    phone: str,
) -> User | None:
    row = connection.execute(
        "SELECT * FROM users WHERE phone = ?", (phone,)
    ).fetchone()
    return User.from_row(row) if row is not None else None
