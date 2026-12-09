import unittest
import uuid
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory

from app.database import connect, create_db_and_tables


class DatabaseMigrationTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temporary_directory = TemporaryDirectory()
        self.database_path = Path(self.temporary_directory.name) / "legacy.db"

    def tearDown(self) -> None:
        self.temporary_directory.cleanup()

    def test_booking_schema_migration_preserves_existing_orders(self) -> None:
        customer_id = str(uuid.uuid4())
        worker_id = str(uuid.uuid4())
        order_id = str(uuid.uuid4())
        with closing(connect(self.database_path)) as connection, connection:
            connection.execute(
                """
                CREATE TABLE users (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    phone TEXT NOT NULL UNIQUE,
                    role TEXT NOT NULL,
                    locality TEXT,
                    gate_instructions TEXT,
                    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                )
                """
            )
            connection.execute(
                """
                CREATE TABLE worker_profiles (
                    user_id TEXT PRIMARY KEY REFERENCES users(id),
                    category TEXT NOT NULL,
                    spot_description TEXT NOT NULL,
                    latitude REAL NOT NULL,
                    longitude REAL NOT NULL,
                    base_rate REAL NOT NULL,
                    rate_unit TEXT NOT NULL,
                    is_available INTEGER NOT NULL DEFAULT 0,
                    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                )
                """
            )
            connection.execute(
                """
                CREATE TABLE job_orders (
                    id TEXT PRIMARY KEY,
                    customer_id TEXT NOT NULL REFERENCES users(id),
                    worker_id TEXT NOT NULL REFERENCES worker_profiles(user_id),
                    booking_type TEXT NOT NULL CHECK (
                        booking_type IN ('MICRO_PICKUP', 'SCHEDULED_VISIT')
                    ),
                    item_count INTEGER,
                    notes TEXT,
                    attachment_url TEXT,
                    total_amount REAL NOT NULL,
                    status TEXT NOT NULL,
                    scheduled_for TEXT,
                    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                )
                """
            )
            connection.execute(
                "INSERT INTO users (id, name, phone, role) VALUES (?, ?, ?, ?)",
                (customer_id, "Asha", "+919876543210", "CUSTOMER"),
            )
            connection.execute(
                "INSERT INTO users (id, name, phone, role) VALUES (?, ?, ?, ?)",
                (worker_id, "Ravi", "+919876543211", "WORKER"),
            )
            connection.execute(
                """
                INSERT INTO worker_profiles (
                    user_id, category, spot_description, latitude, longitude,
                    base_rate, rate_unit, is_available
                )
                VALUES (?, 'IRONING', 'Market gate', 0, 0, 10, 'per_item', 1)
                """,
                (worker_id,),
            )
            connection.execute(
                """
                INSERT INTO job_orders (
                    id, customer_id, worker_id, booking_type, item_count,
                    total_amount, status
                )
                VALUES (?, ?, ?, 'MICRO_PICKUP', 2, 20, 'PENDING')
                """,
                (order_id, customer_id, worker_id),
            )

        create_db_and_tables(self.database_path)
        create_db_and_tables(self.database_path)
        with closing(connect(self.database_path)) as connection:
            migrated_order = connection.execute(
                "SELECT * FROM job_orders WHERE id = ?",
                (order_id,),
            ).fetchone()
            migrated_worker = connection.execute(
                """
                SELECT sms_notifications_enabled
                FROM worker_profiles
                WHERE user_id = ?
                """,
                (worker_id,),
            ).fetchone()
            columns = {
                row["name"]
                for row in connection.execute(
                    "PRAGMA table_info(job_orders)"
                ).fetchall()
            }
            violations = connection.execute(
                "PRAGMA foreign_key_check"
            ).fetchall()
            subscription_id = str(uuid.uuid4())
            connection.execute(
                """
                INSERT INTO subscriptions (
                    id, customer_id, worker_id, frequency_days, preferred_slot,
                    estimated_items, status, next_run_at
                )
                VALUES (?, ?, ?, 2, '09:00', 2, 'ACTIVE', '2030-01-01T03:30:00+00:00')
                """,
                (subscription_id, customer_id, worker_id),
            )
            connection.execute(
                """
                INSERT INTO job_orders (
                    id, customer_id, worker_id, subscription_id, booking_type,
                    item_count, total_amount, status
                )
                VALUES (?, ?, ?, ?, 'SUBSCRIPTION', 2, 20, 'PENDING')
                """,
                (str(uuid.uuid4()), customer_id, worker_id, subscription_id),
            )

        self.assertEqual(migrated_order["item_count"], 2)
        self.assertEqual(migrated_order["total_amount"], 20)
        self.assertIsNone(migrated_order["subscription_id"])
        self.assertEqual(migrated_worker["sms_notifications_enabled"], 0)
        self.assertIn("subscription_id", columns)
        self.assertEqual(violations, [])


if __name__ == "__main__":
    unittest.main()
