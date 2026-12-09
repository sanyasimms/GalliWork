import os
import sqlite3
from collections.abc import Iterator
from contextlib import closing
from pathlib import Path

DATABASE_PATH = Path(
    os.getenv("DATABASE_PATH", Path(__file__).resolve().parents[1] / "galliwork.db")
)


def connect(database_path: Path = DATABASE_PATH) -> sqlite3.Connection:
    connection = sqlite3.connect(database_path, check_same_thread=False)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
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
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS otp_challenges (
                phone TEXT PRIMARY KEY,
                code_hash TEXT NOT NULL,
                created_at INTEGER NOT NULL,
                expires_at INTEGER NOT NULL,
                failed_attempts INTEGER NOT NULL DEFAULT 0
            )
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS auth_sessions (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL REFERENCES users(id),
                token_hash TEXT NOT NULL UNIQUE,
                created_at INTEGER NOT NULL,
                expires_at INTEGER NOT NULL
            )
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS worker_profiles (
                user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
                category TEXT NOT NULL CHECK (
                    category IN (
                        'IRONING', 'TAILOR', 'PLUMBER',
                        'ELECTRICIAN', 'MAID', 'CARPENTER'
                    )
                ),
                spot_description TEXT NOT NULL,
                latitude REAL NOT NULL CHECK (latitude BETWEEN -90 AND 90),
                longitude REAL NOT NULL CHECK (longitude BETWEEN -180 AND 180),
                base_rate REAL NOT NULL CHECK (base_rate >= 0),
                rate_unit TEXT NOT NULL,
                is_available INTEGER NOT NULL DEFAULT 0 CHECK (
                    is_available IN (0, 1)
                ),
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        connection.execute(
            """
            CREATE INDEX IF NOT EXISTS idx_worker_profiles_discovery
            ON worker_profiles (is_available, category)
            """
        )
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS job_orders (
                id TEXT PRIMARY KEY,
                customer_id TEXT NOT NULL REFERENCES users(id),
                worker_id TEXT NOT NULL REFERENCES worker_profiles(user_id),
                booking_type TEXT NOT NULL CHECK (
                    booking_type IN ('MICRO_PICKUP', 'SCHEDULED_VISIT')
                ),
                item_count INTEGER CHECK (item_count IS NULL OR item_count > 0),
                notes TEXT,
                attachment_url TEXT,
                total_amount REAL NOT NULL CHECK (total_amount >= 0),
                status TEXT NOT NULL CHECK (
                    status IN (
                        'PENDING', 'ACCEPTED', 'PICKED_UP',
                        'COMPLETED', 'CANCELLED'
                    )
                ),
                scheduled_for TEXT,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        connection.execute(
            """
            CREATE INDEX IF NOT EXISTS idx_job_orders_customer_created
            ON job_orders (customer_id, created_at DESC)
            """
        )
        connection.execute(
            """
            CREATE INDEX IF NOT EXISTS idx_job_orders_worker_created
            ON job_orders (worker_id, created_at DESC)
            """
        )


def get_db() -> Iterator[sqlite3.Connection]:
    connection = connect()
    try:
        yield connection
    finally:
        connection.close()
