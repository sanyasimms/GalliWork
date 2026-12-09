import os
import sqlite3
from collections.abc import Iterator
from contextlib import closing
from pathlib import Path

DATABASE_PATH = Path(
    os.getenv("DATABASE_PATH", Path(__file__).resolve().parents[1] / "galliwork.db")
)

JOB_ORDER_COLUMNS = (
    "id, customer_id, worker_id, booking_type, item_count, notes, "
    "attachment_url, total_amount, status, scheduled_for, created_at, updated_at"
)


def connect(database_path: Path = DATABASE_PATH) -> sqlite3.Connection:
    connection = sqlite3.connect(database_path, check_same_thread=False)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


def create_db_and_tables(database_path: Path = DATABASE_PATH) -> None:
    with closing(connect(database_path)) as connection:
        connection.execute("PRAGMA foreign_keys = OFF")
        connection.execute("BEGIN IMMEDIATE")
        with connection:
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
                    sms_notifications_enabled INTEGER NOT NULL DEFAULT 0 CHECK (
                        sms_notifications_enabled IN (0, 1)
                    ),
                    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                )
                """
            )
            worker_columns = {
                row["name"]
                for row in connection.execute(
                    "PRAGMA table_info(worker_profiles)"
                ).fetchall()
            }
            if "sms_notifications_enabled" not in worker_columns:
                connection.execute(
                    """
                    ALTER TABLE worker_profiles
                    ADD COLUMN sms_notifications_enabled INTEGER NOT NULL DEFAULT 0
                    CHECK (sms_notifications_enabled IN (0, 1))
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
                CREATE TABLE IF NOT EXISTS subscriptions (
                    id TEXT PRIMARY KEY,
                    customer_id TEXT NOT NULL REFERENCES users(id),
                    worker_id TEXT NOT NULL REFERENCES worker_profiles(user_id),
                    frequency_days INTEGER NOT NULL CHECK (
                        frequency_days IN (2, 3, 7)
                    ),
                    preferred_slot TEXT NOT NULL,
                    estimated_items INTEGER NOT NULL CHECK (
                        estimated_items BETWEEN 1 AND 500
                    ),
                    status TEXT NOT NULL CHECK (
                        status IN ('ACTIVE', 'PAUSED', 'CANCELLED')
                    ),
                    skip_next_cycle INTEGER NOT NULL DEFAULT 0 CHECK (
                        skip_next_cycle IN (0, 1)
                    ),
                    next_run_at TEXT NOT NULL,
                    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                )
                """
            )
            _ensure_job_orders_schema(connection)
            connection.execute(
                """
                CREATE TABLE IF NOT EXISTS notification_outbox (
                    id TEXT PRIMARY KEY,
                    job_order_id TEXT NOT NULL UNIQUE
                        REFERENCES job_orders(id) ON DELETE CASCADE,
                    worker_id TEXT NOT NULL REFERENCES worker_profiles(user_id),
                    recipient_phone TEXT NOT NULL,
                    message TEXT NOT NULL,
                    status TEXT NOT NULL CHECK (
                        status IN ('PENDING', 'PROCESSING', 'SENT', 'FAILED', 'CANCELLED')
                    ),
                    attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
                    next_attempt_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    claim_expires_at TEXT,
                    last_error TEXT,
                    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    sent_at TEXT
                )
                """
            )
            connection.execute(
                """
                CREATE INDEX IF NOT EXISTS idx_notification_outbox_dispatch
                ON notification_outbox (status, next_attempt_at)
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
            connection.execute(
                """
                CREATE TABLE IF NOT EXISTS subscription_runs (
                    id TEXT PRIMARY KEY,
                    subscription_id TEXT NOT NULL REFERENCES subscriptions(id),
                    scheduled_for TEXT NOT NULL,
                    generated_order_id TEXT UNIQUE REFERENCES job_orders(id),
                    status TEXT NOT NULL CHECK (status IN ('GENERATED', 'SKIPPED')),
                    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE (subscription_id, scheduled_for),
                    CHECK (
                        (status = 'GENERATED' AND generated_order_id IS NOT NULL)
                        OR (status = 'SKIPPED' AND generated_order_id IS NULL)
                    )
                )
                """
            )
            connection.execute(
                """
                CREATE TABLE IF NOT EXISTS reviews (
                    id TEXT PRIMARY KEY,
                    job_order_id TEXT NOT NULL UNIQUE
                        REFERENCES job_orders(id) ON DELETE CASCADE,
                    customer_id TEXT NOT NULL REFERENCES users(id),
                    worker_id TEXT NOT NULL REFERENCES worker_profiles(user_id),
                    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
                    comment TEXT,
                    is_neighbor_vouch INTEGER NOT NULL DEFAULT 0 CHECK (
                        is_neighbor_vouch IN (0, 1)
                    ),
                    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                )
                """
            )
            connection.execute(
                """
                CREATE INDEX IF NOT EXISTS idx_reviews_worker_created
                ON reviews (worker_id, created_at DESC)
                """
            )
        connection.execute("PRAGMA foreign_keys = ON")
        violations = connection.execute("PRAGMA foreign_key_check").fetchall()
        if violations:
            raise RuntimeError("Database migration left foreign-key violations.")


def _create_job_orders_table(
    connection: sqlite3.Connection,
    table_name: str,
) -> None:
    connection.execute(
        f"""
        CREATE TABLE {table_name} (
            id TEXT PRIMARY KEY,
            customer_id TEXT NOT NULL REFERENCES users(id),
            worker_id TEXT NOT NULL REFERENCES worker_profiles(user_id),
            subscription_id TEXT REFERENCES subscriptions(id),
            booking_type TEXT NOT NULL CHECK (
                booking_type IN (
                    'MICRO_PICKUP', 'SCHEDULED_VISIT', 'SUBSCRIPTION'
                )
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
            updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            CHECK (
                (booking_type = 'SUBSCRIPTION' AND subscription_id IS NOT NULL)
                OR (booking_type != 'SUBSCRIPTION' AND subscription_id IS NULL)
            )
        )
        """
    )


def _ensure_job_orders_schema(connection: sqlite3.Connection) -> None:
    table = connection.execute(
        "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'job_orders'"
    ).fetchone()
    if table is None:
        _create_job_orders_table(connection, "job_orders")
        return
    columns = {
        row["name"]
        for row in connection.execute("PRAGMA table_info(job_orders)").fetchall()
    }
    if "subscription_id" in columns and "SUBSCRIPTION" in table["sql"]:
        return

    _create_job_orders_table(connection, "job_orders_migrating")
    connection.execute(
        f"""
        INSERT INTO job_orders_migrating ({JOB_ORDER_COLUMNS}, subscription_id)
        SELECT {JOB_ORDER_COLUMNS}, NULL FROM job_orders
        """
    )
    connection.execute("DROP TABLE job_orders")
    connection.execute(
        "ALTER TABLE job_orders_migrating RENAME TO job_orders"
    )


def get_db() -> Iterator[sqlite3.Connection]:
    connection = connect()
    try:
        yield connection
    finally:
        connection.close()
