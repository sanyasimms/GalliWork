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


class ReviewEndpointTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temporary_directory = TemporaryDirectory()
        self.database_path = Path(self.temporary_directory.name) / "reviews.db"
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
        self.customer_token, _ = self.create_account("CUSTOMER")

    def tearDown(self) -> None:
        self.client.__exit__(None, None, None)
        app.dependency_overrides.clear()
        self.pepper_patch.stop()
        self.temporary_directory.cleanup()

    def create_account(self, role: str) -> tuple[str, str]:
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
        return response.json()["access_token"], response.json()["user"]["id"]

    def set_locality(self, token: str, locality: str):
        return self.client.patch(
            "/api/auth/me/locality",
            headers={"Authorization": f"Bearer {token}"},
            json={"locality": locality},
        )

    def create_worker(
        self,
        *,
        locality: str = "Sector 14",
    ) -> tuple[str, str]:
        token, worker_id = self.create_account("WORKER")
        locality_response = self.set_locality(token, locality)
        self.assertEqual(locality_response.status_code, 200)
        profile_response = self.client.put(
            "/api/workers/me",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "category": "IRONING",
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
            headers={"Authorization": f"Bearer {token}"},
            json={"is_available": True},
        )
        self.assertEqual(status_response.status_code, 200)
        return token, worker_id

    def create_completed_order(
        self,
        *,
        worker_token: str,
        worker_id: str,
        customer_token: str | None = None,
    ) -> str:
        customer_headers = {
            "Authorization": f"Bearer {customer_token or self.customer_token}"
        }
        order_response = self.client.post(
            "/api/orders",
            headers=customer_headers,
            json={
                "worker_id": worker_id,
                "booking_type": "MICRO_PICKUP",
                "item_count": 2,
            },
        )
        self.assertEqual(order_response.status_code, 201, order_response.text)
        order_id = order_response.json()["id"]
        worker_headers = {"Authorization": f"Bearer {worker_token}"}
        for order_status in ("ACCEPTED", "PICKED_UP", "COMPLETED"):
            status_response = self.client.patch(
                f"/api/orders/{order_id}/status",
                headers=worker_headers,
                json={"status": order_status},
            )
            self.assertEqual(status_response.status_code, 200)
        return order_id

    def test_completed_order_allows_one_review_and_same_locality_vouch(self) -> None:
        worker_token, worker_id = self.create_worker(locality=" sector 14 ")
        self.set_locality(self.customer_token, "Sector 14")
        order_id = self.create_completed_order(
            worker_token=worker_token,
            worker_id=worker_id,
        )
        customer_headers = {"Authorization": f"Bearer {self.customer_token}"}

        review_response = self.client.post(
            "/api/reviews",
            headers=customer_headers,
            json={
                "job_order_id": order_id,
                "rating": 5,
                "comment": "Reliable and quick.",
                "is_neighbor_vouch": True,
            },
        )
        duplicate_response = self.client.post(
            "/api/reviews",
            headers=customer_headers,
            json={"job_order_id": order_id, "rating": 4},
        )
        worker_reviews = self.client.get(
            f"/api/workers/{worker_id}/reviews",
            headers=customer_headers,
        )

        self.assertEqual(review_response.status_code, 201)
        self.assertEqual(duplicate_response.status_code, 409)
        self.assertEqual(worker_reviews.status_code, 200)
        self.assertEqual(worker_reviews.json()["rating_average"], 5)
        self.assertEqual(worker_reviews.json()["rating_count"], 1)
        self.assertEqual(worker_reviews.json()["vouch_count"], 1)
        self.assertTrue(worker_reviews.json()["reviews"][0]["is_neighbor_vouch"])

    def test_vouch_requires_matching_locality_but_rating_does_not(self) -> None:
        worker_token, worker_id = self.create_worker(locality="Sector 14")
        self.set_locality(self.customer_token, "Sector 15")
        order_id = self.create_completed_order(
            worker_token=worker_token,
            worker_id=worker_id,
        )
        headers = {"Authorization": f"Bearer {self.customer_token}"}

        vouch_response = self.client.post(
            "/api/reviews",
            headers=headers,
            json={
                "job_order_id": order_id,
                "rating": 4,
                "is_neighbor_vouch": True,
            },
        )
        review_response = self.client.post(
            "/api/reviews",
            headers=headers,
            json={"job_order_id": order_id, "rating": 4},
        )

        self.assertEqual(vouch_response.status_code, 403)
        self.assertEqual(review_response.status_code, 201)

    def test_only_ordering_customer_can_review_and_order_must_be_completed(self) -> None:
        worker_token, worker_id = self.create_worker()
        order_response = self.client.post(
            "/api/orders",
            headers={"Authorization": f"Bearer {self.customer_token}"},
            json={
                "worker_id": worker_id,
                "booking_type": "MICRO_PICKUP",
                "item_count": 2,
            },
        )
        other_customer_token, _ = self.create_account("CUSTOMER")

        pending_review = self.client.post(
            "/api/reviews",
            headers={"Authorization": f"Bearer {self.customer_token}"},
            json={"job_order_id": order_response.json()["id"], "rating": 5},
        )
        unauthorized_review = self.client.post(
            "/api/reviews",
            headers={"Authorization": f"Bearer {other_customer_token}"},
            json={"job_order_id": order_response.json()["id"], "rating": 5},
        )
        self.assertEqual(pending_review.status_code, 409)
        self.assertEqual(unauthorized_review.status_code, 403)

    def test_locality_endpoint_trims_value_and_rejects_blank(self) -> None:
        saved = self.set_locality(self.customer_token, "  Block A  ")
        blank = self.set_locality(self.customer_token, "   ")

        self.assertEqual(saved.status_code, 200)
        self.assertEqual(saved.json()["locality"], "Block A")
        self.assertEqual(blank.status_code, 422)


if __name__ == "__main__":
    unittest.main()
