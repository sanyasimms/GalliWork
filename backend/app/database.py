import os
import sqlite3
from collections.abc import Iterator, Sequence
from contextlib import closing
from pathlib import Path
from typing import Any, Protocol

DATABASE_PATH = Path(
    os.getenv("DATABASE_PATH", Path(__file__).resolve().parents[1] / "galliwork.db")
)

JOB_ORDER_COLUMNS = (
    "id, customer_id, worker_id, booking_type, item_count, notes, "
    "attachment_url, total_amount, status, scheduled_for, created_at, updated_at"
)


class DatabaseRow(Protocol):
    def __getitem__(self, key: str, /) -> Any: ...


class DatabaseCursor(Protocol):
    @property
    def rowcount(self) -> int: ...

    def fetchone(self) -> DatabaseRow | None: ...

    def fetchall(self) -> Sequence[DatabaseRow]: ...


class DatabaseConnection(Protocol):
    def execute(
        self,
        query: str,
        parameters: Sequence[object] = (),
    ) -> DatabaseCursor: ...

    def commit(self) -> None: ...

    def close(self) -> None: ...

    def __enter__(self) -> "DatabaseConnection": ...

    def __exit__(
        self,
        exception_type: type[BaseException] | None,
        exception: BaseException | None,
        traceback: object | None,
    ) -> bool | None: ...


class _PostgresConnection:
    dialect = "postgresql"

    def __init__(self, connection: Any) -> None:
        self._connection = connection
        self._transactions: list[Any | None] = []
        self._explicit_begin_pending = False

    def execute(
        self,
        query: str,
        parameters: Sequence[object] = (),
    ) -> DatabaseCursor:
        if query.strip().upper() == "BEGIN IMMEDIATE":
            if self._transactions:
                return self._connection.execute("SELECT 1")
            cursor = self._connection.execute("BEGIN")
            self._explicit_begin_pending = True
            return cursor
        return self._connection.execute(
            _postgres_placeholders(query),
            parameters,
        )

    def commit(self) -> None:
        if not self._connection.autocommit:
            self._connection.commit()

    def close(self) -> None:
        self._connection.close()

    def __enter__(self) -> "_PostgresConnection":
        if self._explicit_begin_pending:
            self._explicit_begin_pending = False
            self._transactions.append(None)
        else:
            transaction = self._connection.transaction()
            transaction.__enter__()
            self._transactions.append(transaction)
        return self

    def __exit__(
        self,
        exception_type: type[BaseException] | None,
        exception: BaseException | None,
        traceback: object | None,
    ) -> bool | None:
        if not self._transactions:
            raise RuntimeError("Database transaction context is unbalanced.")
        transaction = self._transactions.pop()
        if transaction is not None:
            return transaction.__exit__(
                exception_type,
                exception,
                traceback,
            )
        if exception_type is None:
            self._connection.commit()
        else:
            self._connection.rollback()
        return None


def _postgres_placeholders(query: str) -> str:
    output: list[str] = []
    quote: str | None = None
    index = 0
    while index < len(query):
        character = query[index]
        if quote is not None:
            output.append(character)
            if character == quote:
                if index + 1 < len(query) and query[index + 1] == quote:
                    output.append(query[index + 1])
                    index += 1
                else:
                    quote = None
        elif character in ("'", '"'):
            quote = character
            output.append(character)
        elif character == "?":
            output.append("%s")
        else:
            output.append(character)
        index += 1
    return "".join(output)


def connect(database_path: Path | None = None) -> DatabaseConnection:
    database_url = os.getenv("DATABASE_URL") if database_path is None else None
    if not database_url and os.getenv("APP_ENV", "").lower() == "production":
        raise RuntimeError("DATABASE_URL is required in production.")
    if database_url:
        if not database_url.startswith(("postgresql://", "postgres://")):
            raise ValueError("DATABASE_URL must use the PostgreSQL URL scheme.")
        try:
            import psycopg
            from psycopg.rows import dict_row
        except ImportError as error:
            raise RuntimeError(
                "Install the backend requirements to use PostgreSQL."
            ) from error
        return _PostgresConnection(
            psycopg.connect(
                database_url,
                row_factory=dict_row,
                autocommit=True,
            )
        )

    path = database_path or DATABASE_PATH
    connection = sqlite3.connect(path, check_same_thread=False)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


def create_db_and_tables(database_path: Path | None = None) -> None:
    with closing(connect(database_path)) as connection:
        if isinstance(connection, _PostgresConnection):
            _create_postgres_schema(connection)
            return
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


def _create_postgres_schema(connection: DatabaseConnection) -> None:
    schema_statements = (
        """
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            phone TEXT NOT NULL UNIQUE,
            role TEXT NOT NULL CHECK (role IN ('CUSTOMER', 'WORKER')),
            locality TEXT,
            gate_instructions TEXT,
            created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP::text)
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS otp_challenges (
            phone TEXT PRIMARY KEY,
            code_hash TEXT NOT NULL,
            created_at BIGINT NOT NULL,
            expires_at BIGINT NOT NULL,
            failed_attempts INTEGER NOT NULL DEFAULT 0
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS auth_sessions (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL REFERENCES users(id),
            token_hash TEXT NOT NULL UNIQUE,
            created_at BIGINT NOT NULL,
            expires_at BIGINT NOT NULL
        )
        """,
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
            latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
            longitude DOUBLE PRECISION NOT NULL CHECK (
                longitude BETWEEN -180 AND 180
            ),
            base_rate DOUBLE PRECISION NOT NULL CHECK (base_rate >= 0),
            rate_unit TEXT NOT NULL,
            is_available INTEGER NOT NULL DEFAULT 0 CHECK (
                is_available IN (0, 1)
            ),
            updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP::text)
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS subscriptions (
            id TEXT PRIMARY KEY,
            customer_id TEXT NOT NULL REFERENCES users(id),
            worker_id TEXT NOT NULL REFERENCES worker_profiles(user_id),
            frequency_days INTEGER NOT NULL CHECK (frequency_days IN (2, 3, 7)),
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
            created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP::text),
            updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP::text)
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS job_orders (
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
            total_amount DOUBLE PRECISION NOT NULL CHECK (total_amount >= 0),
            status TEXT NOT NULL CHECK (
                status IN (
                    'PENDING', 'ACCEPTED', 'PICKED_UP',
                    'COMPLETED', 'CANCELLED'
                )
            ),
            scheduled_for TEXT,
            created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP::text),
            updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP::text),
            CHECK (
                (booking_type = 'SUBSCRIPTION' AND subscription_id IS NOT NULL)
                OR (booking_type != 'SUBSCRIPTION' AND subscription_id IS NULL)
            )
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS subscription_runs (
            id TEXT PRIMARY KEY,
            subscription_id TEXT NOT NULL REFERENCES subscriptions(id),
            scheduled_for TEXT NOT NULL,
            generated_order_id TEXT UNIQUE REFERENCES job_orders(id),
            status TEXT NOT NULL CHECK (status IN ('GENERATED', 'SKIPPED')),
            created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP::text),
            UNIQUE (subscription_id, scheduled_for),
            CHECK (
                (status = 'GENERATED' AND generated_order_id IS NOT NULL)
                OR (status = 'SKIPPED' AND generated_order_id IS NULL)
            )
        )
        """,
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
            created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP::text)
        )
        """,
        """
        CREATE INDEX IF NOT EXISTS idx_worker_profiles_discovery
        ON worker_profiles (is_available, category)
        """,
        """
        CREATE INDEX IF NOT EXISTS idx_job_orders_customer_created
        ON job_orders (customer_id, created_at DESC)
        """,
        """
        CREATE INDEX IF NOT EXISTS idx_job_orders_worker_created
        ON job_orders (worker_id, created_at DESC)
        """,
        """
        CREATE INDEX IF NOT EXISTS idx_reviews_worker_created
        ON reviews (worker_id, created_at DESC)
        """,
    )
    with connection:
        connection.execute("SELECT pg_advisory_xact_lock(761739524)")
        for statement in schema_statements:
            connection.execute(statement)


def _create_job_orders_table(
    connection: DatabaseConnection,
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


def _ensure_job_orders_schema(connection: DatabaseConnection) -> None:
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


def get_db() -> Iterator[DatabaseConnection]:
    connection = connect()
    try:
        yield connection
    finally:
        connection.close()
