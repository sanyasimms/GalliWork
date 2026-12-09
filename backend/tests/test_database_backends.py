import os
import unittest
from unittest.mock import patch

from app.database import (
    _PostgresConnection,
    _postgres_placeholders,
    connect,
)


class FakeCursor:
    rowcount = 1


class FakeTransaction:
    def __init__(self, connection) -> None:
        self.connection = connection

    def __enter__(self):
        self.connection.entered = True
        return self

    def __exit__(self, exception_type, exception, traceback):
        self.connection.exited = True
        return None


class FakePostgresConnection:
    def __init__(self) -> None:
        self.queries: list[tuple[str, tuple[object, ...]]] = []
        self.entered = False
        self.exited = False
        self.autocommit = True
        self.commits = 0

    def execute(self, query: str, parameters=()) -> FakeCursor:
        self.queries.append((query, tuple(parameters)))
        return FakeCursor()

    def transaction(self) -> FakeTransaction:
        return FakeTransaction(self)

    def commit(self) -> None:
        self.commits += 1

    def rollback(self) -> None:
        pass

    def close(self) -> None:
        pass


class DatabaseBackendTests(unittest.TestCase):
    def test_postgres_placeholder_conversion_ignores_quoted_question_marks(self) -> None:
        query = """SELECT ?, '?' AS literal, "?" AS identifier, ?"""

        translated = _postgres_placeholders(query)

        self.assertEqual(
            translated,
            """SELECT %s, '?' AS literal, "?" AS identifier, %s""",
        )

    def test_postgres_adapter_translates_queries_and_transactions(self) -> None:
        underlying = FakePostgresConnection()
        connection = _PostgresConnection(underlying)

        connection.execute("SELECT ? AS value", (7,))
        connection.execute("BEGIN IMMEDIATE")
        with connection:
            connection.execute("SELECT 1")
        with connection:
            connection.execute("SELECT 2")
        with connection:
            connection.execute("BEGIN IMMEDIATE")
            connection.execute("SELECT 3")

        self.assertEqual(
            underlying.queries,
            [
                ("SELECT %s AS value", (7,)),
                ("BEGIN", ()),
                ("SELECT 1", ()),
                ("SELECT 2", ()),
                ("SELECT 1", ()),
                ("SELECT 3", ()),
            ],
        )
        self.assertTrue(underlying.entered)
        self.assertTrue(underlying.exited)
        self.assertEqual(underlying.commits, 1)

    def test_database_url_rejects_non_postgres_schemes(self) -> None:
        with patch.dict(os.environ, {"DATABASE_URL": "mysql://localhost/galliwork"}):
            with self.assertRaisesRegex(ValueError, "PostgreSQL"):
                connect()

    def test_production_requires_database_url(self) -> None:
        with patch.dict(os.environ, {"APP_ENV": "production"}, clear=True):
            with self.assertRaisesRegex(RuntimeError, "DATABASE_URL"):
                connect()

