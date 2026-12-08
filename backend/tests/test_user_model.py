import unittest
import sqlite3
import uuid
from contextlib import closing
from datetime import datetime
from pathlib import Path
from tempfile import TemporaryDirectory

from app.database import connect, create_db_and_tables
from app.models import User, UserRole
from app.repositories.users import create_user, get_user_by_phone


class UserModelTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temporary_directory = TemporaryDirectory()
        self.database_path = Path(self.temporary_directory.name) / "test.db"
        create_db_and_tables(self.database_path)

    def test_user_persists_profile_and_generated_fields(self) -> None:
        with closing(connect(self.database_path)) as connection:
            user = create_user(
                connection,
                name="Asha",
                phone="+919876543210",
                role=UserRole.CUSTOMER,
                locality="Sector 14",
                gate_instructions="Leave at reception",
            )
            saved_user = get_user_by_phone(connection, user.phone)

        self.assertIsInstance(user.id, uuid.UUID)
        self.assertIsInstance(user.created_at, datetime)
        self.assertEqual(user.role, UserRole.CUSTOMER)
        self.assertEqual(user.locality, "Sector 14")
        self.assertEqual(saved_user, user)

    def test_phone_number_must_be_unique(self) -> None:
        with closing(connect(self.database_path)) as connection:
            create_user(
                connection,
                name="Asha",
                phone="+919876543210",
                role=UserRole.CUSTOMER,
            )
            with self.assertRaises(sqlite3.IntegrityError):
                create_user(
                    connection,
                    name="Dev",
                    phone="+919876543210",
                    role=UserRole.WORKER,
                )

    def test_role_must_be_a_supported_user_role(self) -> None:
        with closing(connect(self.database_path)) as connection:
            with self.assertRaises(sqlite3.IntegrityError):
                connection.execute(
                    """
                    INSERT INTO users (id, name, phone, role)
                    VALUES (?, ?, ?, ?)
                    """,
                    (str(uuid.uuid4()), "Asha", "+919876543210", "ADMIN"),
                )

    def tearDown(self) -> None:
        self.temporary_directory.cleanup()
