import os
import unittest
from contextlib import closing
from datetime import datetime, time, timedelta, timezone
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from zoneinfo import ZoneInfo

from fastapi.testclient import TestClient

from app.database import connect, create_db_and_tables
from app.main import app
from app.routers.auth import get_db, get_otp_sender
from app.services.subscriptions import first_run_at, process_due_subscriptions

OTP_PEPPER = "test-pepper-with-at-least-32-bytes"


class FakeOtpSender:
    def __init__(self) -> None:
        self.sent_codes: dict[str, str] = {}

    def send_otp(self, phone: str, code: str) -> None:
        self.sent_codes[phone] = code

    def verify_otp(self, phone: str, code: str) -> bool:
        return self.sent_codes.get(phone) == code


class SubscriptionEndpointTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temporary_directory = TemporaryDirectory()
        self.database_path = Path(self.temporary_directory.name) / "subscriptions.db"
        create_db_and_tables(self.database_path)
        self.sender = FakeOtpSender()
        self.phone_counter = 0

        def override_get_db():
            with closing(connect(self.database_path)) as connection:
                yield connection

        app.dependency_overrides[get_db] = override_get_db
        app.dependency_overrides[get_otp_sender] = lambda: self.sender
        self.pepper_patch = patch.dict(os.environ, {"OTP_PEPPER": OTP_PEPPER})
        self.pepper_patch.start()
        self.client = TestClient(app)
        self.client.__enter__()
        self.customer_token = self.create_account("CUSTOMER")

    def tearDown(self) -> None:
        self.client.__exit__(None, None, None)
        app.dependency_overrides.clear()
        self.pepper_patch.stop()
        self.temporary_directory.cleanup()

    def create_account(self, role: str) -> str:
        self.phone_counter += 1
        phone = f"+9198765432{self.phone_counter:02d}"
        self.client.post("/api/auth/send-otp", json={"phone": phone})
        response = self.client.post(
            "/api/auth/verify-otp",
            json={
                "phone": phone,
                "code": self.sender.sent_codes[phone],
                "name": f"Test {role.title()}",
                "role": role,
            },
        )
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()["access_token"]

    def create_worker(
        self,
        *,
        category: str = "IRONING",
        available: bool = True,
    ) -> tuple[str, str]:
        token = self.create_account("WORKER")
        headers = {"Authorization": f"Bearer {token}"}
        profile_response = self.client.put(
            "/api/workers/me",
            headers=headers,
            json={
                "category": category,
                "spot_description": "Near the market gate",
                "latitude": 28.6139,
                "longitude": 77.209,
                "base_rate": 10,
                "rate_unit": "per_item",
            },
        )
        self.assertEqual(profile_response.status_code, 200, profile_response.text)
        status_response = self.client.patch(
            "/api/workers/status",
            headers=headers,
            json={"is_available": available},
        )
        self.assertEqual(status_response.status_code, 200, status_response.text)
        return token, profile_response.json()["user_id"]

    def create_plan(
        self,
        worker_id: str,
        *,
        token: str | None = None,
        frequency_days: int = 2,
    ):
        return self.client.post(
            "/api/subscriptions",
            headers={
                "Authorization": f"Bearer {token or self.customer_token}"
            },
            json={
                "worker_id": worker_id,
                "frequency_days": frequency_days,
                "preferred_slot": "09:30",
                "estimated_items": 5,
            },
        )

    def test_first_run_uses_the_preferred_india_time(self) -> None:
        now = datetime(2032, 1, 1, 3, 0, tzinfo=timezone.utc)

        run_at = first_run_at(time(9, 30), now=now)

        self.assertEqual(
            run_at,
            datetime(2032, 1, 1, 4, 0, tzinfo=timezone.utc),
        )

    def make_due(self, subscription_id: str, due_at: datetime) -> None:
        with closing(connect(self.database_path)) as connection, connection:
            connection.execute(
                "UPDATE subscriptions SET next_run_at = ? WHERE id = ?",
                (due_at.astimezone(timezone.utc).isoformat(), subscription_id),
            )

    def test_customer_can_create_plan_for_supported_frequency(self) -> None:
        worker_token, worker_id = self.create_worker()

        response = self.create_plan(worker_id, frequency_days=3)
        subscription = response.json()
        customer_list = self.client.get(
            "/api/subscriptions",
            headers={"Authorization": f"Bearer {self.customer_token}"},
        )
        worker_list = self.client.get(
            "/api/subscriptions",
            headers={"Authorization": f"Bearer {worker_token}"},
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(subscription["frequency_days"], 3)
        self.assertEqual(subscription["preferred_slot"], "09:30")
        self.assertEqual(subscription["timezone"], "Asia/Kolkata")
        self.assertEqual(subscription["status"], "ACTIVE")
        self.assertFalse(subscription["skip_next_cycle"])
        self.assertEqual(subscription["estimated_items"], 5)
        self.assertEqual(customer_list.json()[0]["id"], subscription["id"])
        self.assertEqual(worker_list.json()[0]["id"], subscription["id"])

    def test_invalid_frequency_or_non_pickup_worker_is_rejected(self) -> None:
        _, worker_id = self.create_worker()
        _, plumber_id = self.create_worker(category="PLUMBER")

        invalid_frequency = self.create_plan(worker_id, frequency_days=5)
        wrong_category = self.create_plan(plumber_id)

        self.assertEqual(invalid_frequency.status_code, 422)
        self.assertEqual(wrong_category.status_code, 422)

    def test_subscription_orders_cannot_be_created_manually(self) -> None:
        _, worker_id = self.create_worker()

        response = self.client.post(
            "/api/orders",
            headers={"Authorization": f"Bearer {self.customer_token}"},
            json={
                "worker_id": worker_id,
                "booking_type": "SUBSCRIPTION",
                "item_count": 5,
            },
        )

        self.assertEqual(response.status_code, 422)

    def test_pause_resume_skip_and_cancel_actions(self) -> None:
        _, worker_id = self.create_worker()
        create_response = self.create_plan(worker_id)
        subscription_id = create_response.json()["id"]
        headers = {"Authorization": f"Bearer {self.customer_token}"}

        paused = self.client.patch(
            f"/api/subscriptions/{subscription_id}/toggle",
            headers=headers,
            json={"action": "PAUSE"},
        )
        skipped_while_paused = self.client.patch(
            f"/api/subscriptions/{subscription_id}/toggle",
            headers=headers,
            json={"action": "SKIP_NEXT"},
        )
        resumed = self.client.patch(
            f"/api/subscriptions/{subscription_id}/toggle",
            headers=headers,
            json={"action": "RESUME"},
        )
        skipped = self.client.patch(
            f"/api/subscriptions/{subscription_id}/toggle",
            headers=headers,
            json={"action": "SKIP_NEXT"},
        )
        cancelled = self.client.patch(
            f"/api/subscriptions/{subscription_id}/toggle",
            headers=headers,
            json={"action": "CANCEL"},
        )

        self.assertEqual(paused.json()["status"], "PAUSED")
        self.assertEqual(skipped_while_paused.status_code, 409)
        self.assertEqual(resumed.json()["status"], "ACTIVE")
        self.assertTrue(skipped.json()["skip_next_cycle"])
        self.assertEqual(cancelled.json()["status"], "CANCELLED")
        self.assertFalse(cancelled.json()["skip_next_cycle"])

    def test_due_plan_generates_one_linked_order_idempotently(self) -> None:
        worker_token, worker_id = self.create_worker()
        notifications_enabled = self.client.patch(
            "/api/workers/notifications/sms",
            headers={"Authorization": f"Bearer {worker_token}"},
            json={"enabled": True},
        )
        subscription = self.create_plan(worker_id).json()
        due_at = datetime(2032, 1, 1, 9, 30, tzinfo=ZoneInfo("Asia/Kolkata"))
        now = due_at + timedelta(minutes=1)
        self.make_due(subscription["id"], due_at)

        with closing(connect(self.database_path)) as connection:
            first_result = process_due_subscriptions(connection, now=now)
        with closing(connect(self.database_path)) as connection:
            second_result = process_due_subscriptions(connection, now=now)
            order = connection.execute(
                "SELECT * FROM job_orders WHERE subscription_id = ?",
                (subscription["id"],),
            ).fetchone()
            run = connection.execute(
                "SELECT * FROM subscription_runs WHERE subscription_id = ?",
                (subscription["id"],),
            ).fetchone()
            saved_subscription = connection.execute(
                "SELECT * FROM subscriptions WHERE id = ?",
                (subscription["id"],),
            ).fetchone()
            notification = connection.execute(
                """
                SELECT * FROM notification_outbox
                WHERE job_order_id = ?
                """,
                (order["id"],),
            ).fetchone()

        self.assertEqual(notifications_enabled.status_code, 200)
        self.assertEqual(first_result.generated_orders, 1)
        self.assertEqual(first_result.skipped_cycles, 0)
        self.assertEqual(second_result.generated_orders, 0)
        self.assertEqual(order["booking_type"], "SUBSCRIPTION")
        self.assertEqual(order["item_count"], 5)
        self.assertEqual(order["total_amount"], 50)
        self.assertEqual(order["status"], "PENDING")
        self.assertEqual(run["status"], "GENERATED")
        self.assertEqual(run["generated_order_id"], order["id"])
        self.assertEqual(notification["status"], "PENDING")
        self.assertEqual(notification["recipient_phone"], "+919876543202")
        self.assertEqual(saved_subscription["skip_next_cycle"], 0)
        self.assertGreater(
            datetime.fromisoformat(saved_subscription["next_run_at"]),
            now,
        )
        worker_headers = {"Authorization": f"Bearer {worker_token}"}
        accepted = self.client.patch(
            f"/api/orders/{order['id']}/status",
            headers=worker_headers,
            json={"status": "ACCEPTED"},
        )
        picked_up = self.client.patch(
            f"/api/orders/{order['id']}/status",
            headers=worker_headers,
            json={"status": "PICKED_UP"},
        )
        self.assertEqual(accepted.status_code, 200)
        self.assertEqual(picked_up.json()["status"], "PICKED_UP")

    def test_skipped_cycle_is_logged_without_creating_an_order(self) -> None:
        _, worker_id = self.create_worker()
        subscription = self.create_plan(worker_id).json()
        due_at = datetime(2032, 1, 1, 9, 30, tzinfo=ZoneInfo("Asia/Kolkata"))
        now = due_at + timedelta(minutes=1)
        self.make_due(subscription["id"], due_at)
        with closing(connect(self.database_path)) as connection, connection:
            connection.execute(
                "UPDATE subscriptions SET skip_next_cycle = 1 WHERE id = ?",
                (subscription["id"],),
            )

        with closing(connect(self.database_path)) as connection:
            result = process_due_subscriptions(connection, now=now)
            order_count = connection.execute(
                "SELECT COUNT(*) FROM job_orders WHERE subscription_id = ?",
                (subscription["id"],),
            ).fetchone()[0]
            run = connection.execute(
                "SELECT status, generated_order_id FROM subscription_runs "
                "WHERE subscription_id = ?",
                (subscription["id"],),
            ).fetchone()

        self.assertEqual(result.generated_orders, 0)
        self.assertEqual(result.skipped_cycles, 1)
        self.assertEqual(order_count, 0)
        self.assertEqual(run["status"], "SKIPPED")
        self.assertIsNone(run["generated_order_id"])

    def test_paused_plan_does_not_generate_a_due_order(self) -> None:
        _, worker_id = self.create_worker()
        subscription = self.create_plan(worker_id).json()
        due_at = datetime(2032, 1, 1, 9, 30, tzinfo=ZoneInfo("Asia/Kolkata"))
        now = due_at + timedelta(minutes=1)
        self.make_due(subscription["id"], due_at)
        pause_response = self.client.patch(
            f"/api/subscriptions/{subscription['id']}/toggle",
            headers={"Authorization": f"Bearer {self.customer_token}"},
            json={"action": "PAUSE"},
        )

        with closing(connect(self.database_path)) as connection:
            result = process_due_subscriptions(connection, now=now)
            order_count = connection.execute(
                "SELECT COUNT(*) FROM job_orders WHERE subscription_id = ?",
                (subscription["id"],),
            ).fetchone()[0]

        self.assertEqual(pause_response.status_code, 200)
        self.assertEqual(result.generated_orders, 0)
        self.assertEqual(order_count, 0)


if __name__ == "__main__":
    unittest.main()
