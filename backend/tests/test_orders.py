import os
import unittest
from contextlib import closing
from datetime import datetime, timedelta, timezone
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.database import connect, create_db_and_tables
from app.main import app
from app.routers.auth import get_db, get_otp_sender

OTP_PEPPER = "test-pepper-with-at-least-32-bytes"


class FakeOtpSender:
    def __init__(self) -> None:
        self.sent_codes: dict[str, str] = {}

    def send_otp(self, phone: str, code: str) -> None:
        self.sent_codes[phone] = code

    def verify_otp(self, phone: str, code: str) -> bool:
        return self.sent_codes.get(phone) == code


class OrderEndpointTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temporary_directory = TemporaryDirectory()
        self.database_path = Path(self.temporary_directory.name) / "orders.db"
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
        send_response = self.client.post(
            "/api/auth/send-otp",
            json={"phone": phone},
        )
        self.assertEqual(send_response.status_code, 200)
        verify_response = self.client.post(
            "/api/auth/verify-otp",
            json={
                "phone": phone,
                "code": self.sender.sent_codes[phone],
                "name": f"Test {role.title()}",
                "role": role,
            },
        )
        self.assertEqual(verify_response.status_code, 200)
        return verify_response.json()["access_token"]

    def create_worker(
        self,
        *,
        category: str = "IRONING",
        base_rate: float = 25,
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
                "base_rate": base_rate,
                "rate_unit": (
                    "per_item"
                    if category in ("IRONING", "TAILOR")
                    else "per_visit"
                ),
            },
        )
        self.assertEqual(profile_response.status_code, 200, profile_response.text)
        status_response = self.client.patch(
            "/api/workers/status",
            headers=headers,
            json={"is_available": True},
        )
        self.assertEqual(status_response.status_code, 200, status_response.text)
        return token, profile_response.json()["user_id"]

    def create_pickup_order(
        self,
        *,
        worker_id: str,
        token: str | None = None,
    ):
        return self.client.post(
            "/api/orders",
            headers={
                "Authorization": f"Bearer {token or self.customer_token}"
            },
            json={
                "worker_id": worker_id,
                "booking_type": "MICRO_PICKUP",
                "item_count": 4,
                "notes": "Leave the bag at reception.",
                "attachment_url": "https://example.com/garment.jpg",
            },
        )

    def test_micro_pickup_uses_worker_rate_and_starts_pending(self) -> None:
        _, worker_id = self.create_worker(base_rate=12.5)

        response = self.create_pickup_order(worker_id=worker_id)
        order = response.json()

        self.assertEqual(response.status_code, 201)
        self.assertEqual(order["booking_type"], "MICRO_PICKUP")
        self.assertEqual(order["item_count"], 4)
        self.assertEqual(order["total_amount"], 50)
        self.assertEqual(order["status"], "PENDING")
        self.assertEqual(order["notes"], "Leave the bag at reception.")
        self.assertEqual(order["attachment_url"], "https://example.com/garment.jpg")

    def test_scheduled_visit_requires_future_timezone_and_uses_visit_rate(self) -> None:
        _, worker_id = self.create_worker(category="PLUMBER", base_rate=350)
        scheduled_for = (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()

        response = self.client.post(
            "/api/orders",
            headers={"Authorization": f"Bearer {self.customer_token}"},
            json={
                "worker_id": worker_id,
                "booking_type": "SCHEDULED_VISIT",
                "scheduled_for": scheduled_for,
                "notes": "Kitchen sink repair",
            },
        )
        order = response.json()

        self.assertEqual(response.status_code, 201)
        self.assertEqual(order["total_amount"], 350)
        self.assertEqual(
            datetime.fromisoformat(order["scheduled_for"]),
            datetime.fromisoformat(scheduled_for),
        )
        self.assertIsNone(order["item_count"])

    def test_unavailable_worker_and_mismatched_booking_are_rejected(self) -> None:
        worker_token, worker_id = self.create_worker()
        self.client.patch(
            "/api/workers/status",
            headers={"Authorization": f"Bearer {worker_token}"},
            json={"is_available": False},
        )
        unavailable_response = self.create_pickup_order(worker_id=worker_id)

        self.client.patch(
            "/api/workers/status",
            headers={"Authorization": f"Bearer {worker_token}"},
            json={"is_available": True},
        )
        mismatch_response = self.client.post(
            "/api/orders",
            headers={"Authorization": f"Bearer {self.customer_token}"},
            json={
                "worker_id": worker_id,
                "booking_type": "SCHEDULED_VISIT",
                "scheduled_for": (
                    datetime.now(timezone.utc) + timedelta(days=1)
                ).isoformat(),
            },
        )

        self.assertEqual(unavailable_response.status_code, 409)
        self.assertEqual(mismatch_response.status_code, 422)

    def test_worker_accepts_pickup_and_completes_valid_status_sequence(self) -> None:
        worker_token, worker_id = self.create_worker()
        order_response = self.create_pickup_order(worker_id=worker_id)
        order_id = order_response.json()["id"]
        worker_headers = {"Authorization": f"Bearer {worker_token}"}

        accepted = self.client.patch(
            f"/api/orders/{order_id}/status",
            headers=worker_headers,
            json={"status": "ACCEPTED"},
        )
        picked_up = self.client.patch(
            f"/api/orders/{order_id}/status",
            headers=worker_headers,
            json={"status": "PICKED_UP"},
        )
        completed = self.client.patch(
            f"/api/orders/{order_id}/status",
            headers=worker_headers,
            json={"status": "COMPLETED"},
        )

        self.assertEqual(accepted.status_code, 200)
        self.assertEqual(picked_up.json()["status"], "PICKED_UP")
        self.assertEqual(completed.json()["status"], "COMPLETED")

    def test_worker_completes_scheduled_visit_after_acceptance(self) -> None:
        worker_token, worker_id = self.create_worker(category="PLUMBER")
        order_response = self.client.post(
            "/api/orders",
            headers={"Authorization": f"Bearer {self.customer_token}"},
            json={
                "worker_id": worker_id,
                "booking_type": "SCHEDULED_VISIT",
                "scheduled_for": (
                    datetime.now(timezone.utc) + timedelta(days=1)
                ).isoformat(),
            },
        )
        order_id = order_response.json()["id"]
        headers = {"Authorization": f"Bearer {worker_token}"}

        accepted = self.client.patch(
            f"/api/orders/{order_id}/status",
            headers=headers,
            json={"status": "ACCEPTED"},
        )
        completed = self.client.patch(
            f"/api/orders/{order_id}/status",
            headers=headers,
            json={"status": "COMPLETED"},
        )

        self.assertEqual(order_response.status_code, 201)
        self.assertEqual(accepted.json()["status"], "ACCEPTED")
        self.assertEqual(completed.json()["status"], "COMPLETED")

    def test_order_lists_are_scoped_and_unrelated_users_cannot_update(self) -> None:
        worker_token, worker_id = self.create_worker()
        order_response = self.create_pickup_order(worker_id=worker_id)
        order_id = order_response.json()["id"]
        other_customer_token = self.create_account("CUSTOMER")

        customer_orders = self.client.get(
            "/api/orders",
            headers={"Authorization": f"Bearer {self.customer_token}"},
        )
        worker_orders = self.client.get(
            "/api/orders",
            headers={"Authorization": f"Bearer {worker_token}"},
        )
        other_customer_orders = self.client.get(
            "/api/orders",
            headers={"Authorization": f"Bearer {other_customer_token}"},
        )
        forbidden_update = self.client.patch(
            f"/api/orders/{order_id}/status",
            headers={"Authorization": f"Bearer {other_customer_token}"},
            json={"status": "CANCELLED"},
        )

        self.assertEqual(len(customer_orders.json()), 1)
        self.assertEqual(len(worker_orders.json()), 1)
        self.assertEqual(other_customer_orders.json(), [])
        self.assertEqual(forbidden_update.status_code, 403)


if __name__ == "__main__":
    unittest.main()
