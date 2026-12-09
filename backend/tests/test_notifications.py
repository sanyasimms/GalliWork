import json
import sqlite3
import unittest
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from urllib.parse import parse_qs

from app.database import connect, create_db_and_tables
from app.models import BookingType
from app.repositories.orders import create_order
from app.services.notification_dispatch import dispatch_pending_notifications
from app.services.twilio_messaging import (
    SmsNotificationConfigurationError,
    SmsNotificationDeliveryError,
    TwilioMessagingConfig,
    TwilioSmsSender,
)


class FakeSmsSender:
    def __init__(self, *, should_fail: bool = False) -> None:
        self.should_fail = should_fail
        self.sent: list[tuple[str, str]] = []

    def send_sms(self, recipient: str, message: str) -> None:
        self.sent.append((recipient, message))
        if self.should_fail:
            raise SmsNotificationDeliveryError("Provider temporarily unavailable.")


class NotificationOutboxTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temporary_directory = TemporaryDirectory()
        self.database_path = Path(self.temporary_directory.name) / "notifications.db"
        create_db_and_tables(self.database_path)
        self.connection = connect(self.database_path)
        self.customer_id = uuid.uuid4()
        self.worker_id = uuid.uuid4()
        with self.connection:
            self.connection.execute(
                """
                INSERT INTO users (id, name, phone, role)
                VALUES (?, 'Customer', '+919876543210', 'CUSTOMER')
                """,
                (str(self.customer_id),),
            )
            self.connection.execute(
                """
                INSERT INTO users (id, name, phone, role)
                VALUES (?, 'Worker', '+919876543211', 'WORKER')
                """,
                (str(self.worker_id),),
            )
            self.connection.execute(
                """
                INSERT INTO worker_profiles (
                    user_id, category, spot_description, latitude, longitude,
                    base_rate, rate_unit
                )
                VALUES (?, 'IRONING', 'Market gate', 0, 0, 10, 'per_item')
                """,
                (str(self.worker_id),),
            )

    def tearDown(self) -> None:
        self.connection.close()
        self.temporary_directory.cleanup()

    def create_order(self):
        return create_order(
            self.connection,
            customer_id=self.customer_id,
            worker_id=self.worker_id,
            booking_type=BookingType.MICRO_PICKUP,
            item_count=2,
            notes=None,
            attachment_url=None,
            total_amount=20,
            scheduled_for=None,
        )

    def enable_sms(self, enabled: bool = True) -> None:
        with self.connection:
            self.connection.execute(
                """
                UPDATE worker_profiles
                SET sms_notifications_enabled = ?
                WHERE user_id = ?
                """,
                (int(enabled), str(self.worker_id)),
            )

    def test_orders_enqueue_only_when_worker_has_opted_in(self) -> None:
        self.create_order()
        pending_count = self.connection.execute(
            "SELECT COUNT(*) FROM notification_outbox"
        ).fetchone()[0]
        self.enable_sms()
        order = self.create_order()
        notification = self.connection.execute(
            "SELECT * FROM notification_outbox WHERE job_order_id = ?",
            (str(order.id),),
        ).fetchone()

        self.assertEqual(pending_count, 0)
        self.assertEqual(notification["status"], "PENDING")
        self.assertEqual(notification["recipient_phone"], "+919876543211")
        self.assertIn(str(order.id)[:8], notification["message"])

    def test_order_and_notification_insert_are_atomic(self) -> None:
        self.enable_sms()
        with self.connection:
            self.connection.execute(
                """
                CREATE TRIGGER reject_notification
                BEFORE INSERT ON notification_outbox
                BEGIN
                    SELECT RAISE(ABORT, 'outbox unavailable');
                END
                """
            )

        with self.assertRaises(sqlite3.IntegrityError):
            self.create_order()

        order_count = self.connection.execute(
            "SELECT COUNT(*) FROM job_orders"
        ).fetchone()[0]
        self.assertEqual(order_count, 0)

    def test_dispatch_marks_successful_notification_sent(self) -> None:
        self.enable_sms()
        self.create_order()
        sender = FakeSmsSender()

        result = dispatch_pending_notifications(
            self.connection,
            sender,
            now=datetime.now(timezone.utc),
        )
        notification = self.connection.execute(
            "SELECT status, attempt_count, sent_at FROM notification_outbox"
        ).fetchone()

        self.assertEqual((result.sent, result.retrying, result.failed), (1, 0, 0))
        self.assertEqual(sender.sent[0][0], "+919876543211")
        self.assertEqual(notification["status"], "SENT")
        self.assertEqual(notification["attempt_count"], 1)
        self.assertIsNotNone(notification["sent_at"])

    def test_dispatch_retries_with_backoff_then_marks_terminal_failure(self) -> None:
        self.enable_sms()
        self.create_order()
        sender = FakeSmsSender(should_fail=True)
        start = datetime.now(timezone.utc)

        result = dispatch_pending_notifications(
            self.connection,
            sender,
            now=start,
        )
        self.assertEqual((result.sent, result.retrying, result.failed), (0, 1, 0))
        first_retry = self.connection.execute(
            "SELECT next_attempt_at FROM notification_outbox"
        ).fetchone()["next_attempt_at"]
        self.assertEqual(
            datetime.fromisoformat(first_retry),
            start + timedelta(seconds=60),
        )

        expected_attempts = (
            (60, 2, 1, 0),
            (180, 3, 1, 0),
            (420, 4, 1, 0),
            (900, 5, 0, 1),
        )
        for offset_seconds, attempts, retrying, failed in expected_attempts:
            result = dispatch_pending_notifications(
                self.connection,
                sender,
                now=start + timedelta(seconds=offset_seconds),
            )
            self.assertEqual(
                (result.retrying, result.failed),
                (retrying, failed),
            )
            row = self.connection.execute(
                "SELECT status, attempt_count FROM notification_outbox"
            ).fetchone()
            self.assertEqual(row["attempt_count"], attempts)

        self.assertEqual(row["status"], "FAILED")
        self.assertEqual(len(sender.sent), 5)

    def test_opt_out_cancels_pending_notification(self) -> None:
        self.enable_sms()
        self.create_order()
        self.enable_sms(False)
        sender = FakeSmsSender()

        result = dispatch_pending_notifications(
            self.connection,
            sender,
            now=datetime.now(timezone.utc),
        )
        notification = self.connection.execute(
            "SELECT status FROM notification_outbox"
        ).fetchone()

        self.assertEqual(result.sent, 0)
        self.assertEqual(sender.sent, [])
        self.assertEqual(notification["status"], "CANCELLED")

    def test_expired_final_claim_is_not_retried(self) -> None:
        self.enable_sms()
        self.create_order()
        now = datetime.now(timezone.utc)
        with self.connection:
            self.connection.execute(
                """
                UPDATE notification_outbox
                SET status = 'PROCESSING', attempt_count = 5,
                    claim_expires_at = ?
                """,
                ((now - timedelta(seconds=1)).isoformat(),),
            )
        sender = FakeSmsSender()

        result = dispatch_pending_notifications(
            self.connection,
            sender,
            now=now,
        )
        notification = self.connection.execute(
            "SELECT status, attempt_count FROM notification_outbox"
        ).fetchone()

        self.assertEqual(result.sent, 0)
        self.assertEqual(sender.sent, [])
        self.assertEqual(notification["status"], "FAILED")
        self.assertEqual(notification["attempt_count"], 5)


class TwilioSmsSenderTests(unittest.TestCase):
    def test_sender_posts_to_messaging_service_without_live_request(self) -> None:
        class FakeResponse:
            def __enter__(self):
                return self

            def __exit__(self, *_):
                return None

            def read(self) -> bytes:
                return json.dumps({"sid": "SM123"}).encode()

        sender = TwilioSmsSender(
            TwilioMessagingConfig(
                account_sid="AC123",
                auth_token="secret-token",
                messaging_service_sid="MG123",
            )
        )
        with patch(
            "app.services.twilio_messaging.urlopen",
            return_value=FakeResponse(),
        ) as urlopen_mock:
            sender.send_sms("+919876543211", "New order")

        request = urlopen_mock.call_args.args[0]
        self.assertEqual(
            request.full_url,
            "https://api.twilio.com/2010-04-01/Accounts/AC123/Messages.json",
        )
        self.assertEqual(request.get_method(), "POST")
        self.assertEqual(
            request.get_header("Content-type"),
            "application/x-www-form-urlencoded",
        )
        self.assertEqual(
            parse_qs(request.data.decode()),
            {
                "To": ["+919876543211"],
                "MessagingServiceSid": ["MG123"],
                "Body": ["New order"],
            },
        )
        self.assertTrue(request.get_header("Authorization").startswith("Basic "))

    def test_missing_twilio_messaging_config_is_explicit(self) -> None:
        with patch.dict("os.environ", {}, clear=True):
            with self.assertRaises(SmsNotificationConfigurationError):
                TwilioMessagingConfig.from_environment()


if __name__ == "__main__":
    unittest.main()
