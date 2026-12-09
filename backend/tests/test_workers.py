import os
import unittest
from contextlib import closing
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


class WorkerEndpointTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temporary_directory = TemporaryDirectory()
        self.database_path = Path(self.temporary_directory.name) / "workers.db"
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
        token: str,
        *,
        category: str = "IRONING",
        longitude: float = 0,
    ) -> dict[str, object]:
        response = self.client.put(
            "/api/workers/me",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "category": category,
                "spot_description": "Near the market gate",
                "latitude": 0,
                "longitude": longitude,
                "base_rate": 25,
                "rate_unit": "per_item",
            },
        )
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()

    def set_available(
        self,
        token: str,
        *,
        available: bool,
        longitude: float | None = None,
    ):
        payload: dict[str, object] = {"is_available": available}
        if longitude is not None:
            payload.update({"latitude": 0, "longitude": longitude})
        return self.client.patch(
            "/api/workers/status",
            headers={"Authorization": f"Bearer {token}"},
            json=payload,
        )

    def test_worker_profile_is_private_to_its_owner_and_available_offline(self) -> None:
        worker_token = self.create_account("WORKER")
        other_worker_token = self.create_account("WORKER")

        create_response = self.client.put(
            "/api/workers/me",
            headers={"Authorization": f"Bearer {worker_token}"},
            json={
                "category": "TAILOR",
                "spot_description": "Opposite the park",
                "latitude": 28.6139,
                "longitude": 77.209,
                "base_rate": 100,
                "rate_unit": "per_visit",
            },
        )
        own_response = self.client.get(
            "/api/workers/me",
            headers={"Authorization": f"Bearer {worker_token}"},
        )
        other_response = self.client.get(
            "/api/workers/me",
            headers={"Authorization": f"Bearer {other_worker_token}"},
        )

        self.assertEqual(create_response.status_code, 200)
        self.assertFalse(create_response.json()["is_available"])
        self.assertEqual(own_response.json()["category"], "TAILOR")
        self.assertEqual(other_response.status_code, 404)

    def test_customer_cannot_create_worker_profile(self) -> None:
        customer_token = self.create_account("CUSTOMER")

        response = self.client.put(
            "/api/workers/me",
            headers={"Authorization": f"Bearer {customer_token}"},
            json={
                "category": "IRONING",
                "spot_description": "Near the gate",
                "latitude": 0,
                "longitude": 0,
                "base_rate": 10,
                "rate_unit": "per_item",
            },
        )

        self.assertEqual(response.status_code, 403)

    def test_status_updates_location_and_rejects_partial_coordinates(self) -> None:
        worker_token = self.create_account("WORKER")
        self.create_worker(worker_token)

        partial_response = self.client.patch(
            "/api/workers/status",
            headers={"Authorization": f"Bearer {worker_token}"},
            json={"is_available": True, "latitude": 0},
        )
        status_response = self.set_available(
            worker_token,
            available=True,
            longitude=0.01,
        )

        self.assertEqual(partial_response.status_code, 422)
        self.assertEqual(status_response.status_code, 200)
        self.assertTrue(status_response.json()["is_available"])
        self.assertEqual(status_response.json()["longitude"], 0.01)

    def test_sms_notifications_require_worker_opt_in(self) -> None:
        worker_token = self.create_account("WORKER")
        profile = self.create_worker(worker_token)
        worker_id = profile["user_id"]
        with closing(connect(self.database_path)) as connection:
            preference = connection.execute(
                """
                SELECT sms_notifications_enabled
                FROM worker_profiles
                WHERE user_id = ?
                """,
                (worker_id,),
            ).fetchone()
        self.assertEqual(preference["sms_notifications_enabled"], 0)

        enabled = self.client.patch(
            "/api/workers/notifications/sms",
            headers={"Authorization": f"Bearer {worker_token}"},
            json={"enabled": True},
        )
        disabled = self.client.patch(
            "/api/workers/notifications/sms",
            headers={"Authorization": f"Bearer {worker_token}"},
            json={"enabled": False},
        )

        self.assertEqual(enabled.status_code, 200)
        self.assertEqual(enabled.json(), {"enabled": True})
        self.assertEqual(disabled.status_code, 200)
        self.assertEqual(disabled.json(), {"enabled": False})

    def test_nearby_returns_only_available_matching_workers_within_radius(self) -> None:
        customer_token = self.create_account("CUSTOMER")
        nearby_worker = self.create_account("WORKER")
        distant_worker = self.create_account("WORKER")
        unavailable_worker = self.create_account("WORKER")
        other_category_worker = self.create_account("WORKER")

        nearby_profile = self.create_worker(nearby_worker, longitude=0.01)
        self.create_worker(distant_worker, longitude=0.03)
        self.create_worker(unavailable_worker, longitude=0.005)
        self.create_worker(
            other_category_worker,
            category="TAILOR",
            longitude=0.005,
        )
        self.assertEqual(
            self.set_available(nearby_worker, available=True).status_code,
            200,
        )
        self.assertEqual(
            self.set_available(distant_worker, available=True).status_code,
            200,
        )
        self.assertEqual(
            self.set_available(other_category_worker, available=True).status_code,
            200,
        )

        response = self.client.get(
            "/api/workers/nearby",
            params={
                "latitude": 0,
                "longitude": 0,
                "radius_km": 2,
                "category": "IRONING",
            },
            headers={"Authorization": f"Bearer {customer_token}"},
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.json()), 1)
        self.assertEqual(response.json()[0]["user_id"], nearby_profile["user_id"])
        self.assertLessEqual(response.json()[0]["distance_km"], 2)

    def test_nearby_radius_must_be_between_two_and_five_km(self) -> None:
        customer_token = self.create_account("CUSTOMER")

        response = self.client.get(
            "/api/workers/nearby",
            params={"latitude": 0, "longitude": 0, "radius_km": 6},
            headers={"Authorization": f"Bearer {customer_token}"},
        )

        self.assertEqual(response.status_code, 422)


if __name__ == "__main__":
    unittest.main()
