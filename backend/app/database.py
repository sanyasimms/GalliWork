import os
import sqlite3
from collections.abc import Iterator
from contextlib import closing
from pathlib import Path

DATABASE_PATH = Path(
    os.getenv("DATABASE_PATH", Path(__file__).resolve().parents[1] / "galliwork.db")
)


def connect(database_path: Path = DATABASE_PATH) -> sqlite3.Connection:
    connection = sqlite3.connect(database_path)
    connection.row_factory = sqlite3.Row
    return connection


def create_db_and_tables(database_path: Path = DATABASE_PATH) -> None:
    with closing(connect(database_path)) as connection, connection:
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                phone TEXT NOT NULL UNIQUE,
                role TEXT NOT NULL CHECK (role IN ('CUSTOMER', 'WORKER')),
                locality TEXT,
                gate_instructions TEXT,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
            """
        )


def get_db() -> Iterator[sqlite3.Connection]:
    connection = connect()
    try:
        yield connection
    finally:
        connection.close()
