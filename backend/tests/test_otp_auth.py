import os
import unittest
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.database import connect, create_db_and_tables
from app.main import app
from app.models import UserRole
from app.routers.auth import get_db, get_otp_sender
from app.services.otp import (
    InvalidOtp,
    OtpAttemptsExceeded,
    OtpAuthService,
    OtpDeliveryError,
    OtpRateLimited,
    ProfileRequired,
)

OTP_PEPPER = b"test-pepper-with-at-least-32-bytes"
PHONE = "+919876543210"


class FakeOtpSender:
    def __init__(self) -> None:
        self.sent_codes: list[tuple[str, str]] = []

    def send_otp(self, phone: str, code: str) -> None:
        self.sent_codes.append((phone, code))

    def verify_otp(self, phone: str, code: str) -> bool:
        return (phone, code) in self.sent_codes


class UnavailableOtpSender:
    def send_otp(self, phone: str, code: str) -> None:
        raise OtpDeliveryError("not configured")

    def verify_otp(self, phone: str, code: str) -> bool:
        raise OtpDeliveryError("not configured")


class OtpAuthServiceTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temporary_directory = TemporaryDirectory()
        self.database_path = Path(self.temporary_directory.name) / "test.db"
        create_db_and_tables(self.database_path)
        self.connection = connect(self.database_path)
        self.sender = FakeOtpSender()
        self.now = 1_800_000_000
        self.service = OtpAuthService(
            self.connection,
            self.sender,
            OTP_PEPPER,
            clock=lambda: self.now,
        )

    def tearDown(self) -> None:
        self.connection.close()
        self.temporary_directory.cleanup()

    def test_request_stores_only_a_hash_and_enforces_resend_cooldown(self) -> None:
        self.service.request_otp(PHONE)

        code = self.sender.sent_codes[0][1]
        challenge = self.connection.execute(
            "SELECT * FROM otp_challenges WHERE phone = ?", (PHONE,)
        ).fetchone()
        self.assertNotEqual(challenge["code_hash"], code)
        self.assertEqual(challenge["expires_at"], self.now + 300)
        with self.assertRaises(OtpRateLimited):
            self.service.request_otp(PHONE)

    def test_delivery_failure_does_not_leave_a_usable_challenge(self) -> None:
        service = OtpAuthService(
            self.connection,
            UnavailableOtpSender(),
            OTP_PEPPER,
            clock=lambda: self.now,
        )

        with self.assertRaises(OtpDeliveryError):
            service.request_otp(PHONE)

        challenge = self.connection.execute(
            "SELECT phone FROM otp_challenges WHERE phone = ?", (PHONE,)
        ).fetchone()
        self.assertIsNone(challenge)

    def test_verification_creates_user_and_returns_single_use_session(self) -> None:
        self.service.request_otp(PHONE)
        code = self.sender.sent_codes[0][1]

        result = self.service.verify_otp(
            phone=PHONE,
            code=code,
            name="Asha",
            role=UserRole.CUSTOMER,
        )

        session = self.connection.execute(
            "SELECT token_hash, expires_at FROM auth_sessions"
        ).fetchone()
        self.assertNotEqual(session["token_hash"], result.access_token)
        self.assertEqual(session["expires_at"], self.now + 30 * 24 * 60 * 60)
        self.assertEqual(result.user.phone, PHONE)
        self.assertEqual(result.user.role, UserRole.CUSTOMER)
        self.assertEqual(
            self.service.get_user_for_session(result.access_token),
            result.user,
        )
        self.assertTrue(self.service.revoke_session(result.access_token))
        self.assertIsNone(self.service.get_user_for_session(result.access_token))
        with self.assertRaises(InvalidOtp):
            self.service.verify_otp(
                phone=PHONE,
                code=code,
                name=None,
                role=None,
            )

    def test_expired_session_cannot_authenticate(self) -> None:
        self.service.request_otp(PHONE)
        result = self.service.verify_otp(
            phone=PHONE,
            code=self.sender.sent_codes[0][1],
            name="Asha",
            role=UserRole.CUSTOMER,
        )
        self.now += 30 * 24 * 60 * 60 + 1

        self.assertIsNone(self.service.get_user_for_session(result.access_token))
        self.assertFalse(self.service.revoke_session("invalid-token"))

    def test_incorrect_code_is_limited_after_five_attempts(self) -> None:
        self.service.request_otp(PHONE)
        sent_code = self.sender.sent_codes[0][1]
        incorrect_code = "000000" if sent_code != "000000" else "000001"

        for _ in range(4):
            with self.assertRaises(InvalidOtp):
                self.service.verify_otp(
                    phone=PHONE,
                    code=incorrect_code,
                    name="Asha",
                    role=UserRole.CUSTOMER,
                )
        with self.assertRaises(OtpAttemptsExceeded):
            self.service.verify_otp(
                phone=PHONE,
                code=incorrect_code,
                name="Asha",
                role=UserRole.CUSTOMER,
            )

    def test_expired_code_is_rejected(self) -> None:
        self.service.request_otp(PHONE)
        code = self.sender.sent_codes[0][1]
        self.now += 301

        with self.assertRaises(InvalidOtp):
            self.service.verify_otp(
                phone=PHONE,
                code=code,
                name="Asha",
                role=UserRole.CUSTOMER,
            )

        challenge = self.connection.execute(
            "SELECT phone FROM otp_challenges WHERE phone = ?", (PHONE,)
        ).fetchone()
        self.assertIsNone(challenge)

    def test_new_account_requires_profile_details_without_consuming_code(self) -> None:
        self.service.request_otp(PHONE)
        code = self.sender.sent_codes[0][1]

        with self.assertRaises(ProfileRequired):
            self.service.verify_otp(
                phone=PHONE,
                code=code,
                name=None,
                role=None,
            )

        result = self.service.verify_otp(
            phone=PHONE,
            code=code,
            name="Asha",
            role=UserRole.CUSTOMER,
        )
        self.assertEqual(result.user.name, "Asha")


class OtpEndpointTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temporary_directory = TemporaryDirectory()
        self.database_path = Path(self.temporary_directory.name) / "endpoint.db"
        create_db_and_tables(self.database_path)
        self.sender = FakeOtpSender()

        def override_get_db():
            with closing(connect(self.database_path)) as connection:
                yield connection

        app.dependency_overrides[get_db] = override_get_db
        app.dependency_overrides[get_otp_sender] = lambda: self.sender
        self.pepper_patch = patch.dict(os.environ, {"OTP_PEPPER": OTP_PEPPER.decode()})
        self.pepper_patch.start()

    def tearDown(self) -> None:
        app.dependency_overrides.clear()
        self.pepper_patch.stop()
        self.temporary_directory.cleanup()

    def test_send_and_verify_endpoints_return_session_and_user(self) -> None:
        with TestClient(app) as client:
            send_response = client.post(
                "/api/auth/send-otp",
                json={"phone": PHONE},
            )
            verify_response = client.post(
                "/api/auth/verify-otp",
                json={
                    "phone": PHONE,
                    "code": self.sender.sent_codes[0][1],
                    "name": "Asha",
                    "role": "CUSTOMER",
                },
            )
            token = verify_response.json()["access_token"]
            user_response = client.get(
                "/api/auth/me",
                headers={"Authorization": f"Bearer {token}"},
            )
            logout_response = client.post(
                "/api/auth/logout",
                headers={"Authorization": f"Bearer {token}"},
            )
            revoked_response = client.get(
                "/api/auth/me",
                headers={"Authorization": f"Bearer {token}"},
            )

        self.assertEqual(send_response.status_code, 200)
        self.assertEqual(verify_response.status_code, 200)
        self.assertEqual(verify_response.json()["user"]["phone"], PHONE)
        self.assertEqual(verify_response.json()["token_type"], "bearer")
        self.assertEqual(user_response.status_code, 200)
        self.assertEqual(user_response.json()["phone"], PHONE)
        self.assertEqual(logout_response.status_code, 204)
        self.assertEqual(revoked_response.status_code, 401)

    def test_otp_delivery_unavailable_returns_service_unavailable(self) -> None:
        app.dependency_overrides.pop(get_otp_sender)

        with TestClient(app) as client:
            response = client.post(
                "/api/auth/send-otp",
                json={"phone": PHONE},
            )

        self.assertEqual(response.status_code, 503)

    def test_missing_otp_pepper_returns_service_unavailable(self) -> None:
        with patch.dict(os.environ, {"OTP_PEPPER": ""}):
            with TestClient(app) as client:
                response = client.post(
                    "/api/auth/send-otp",
                    json={"phone": PHONE},
                )

        self.assertEqual(response.status_code, 503)

    def test_current_user_requires_a_valid_bearer_token(self) -> None:
        with TestClient(app) as client:
            response = client.get("/api/auth/me")
            invalid_token_response = client.get(
                "/api/auth/me",
                headers={"Authorization": "Bearer invalid"},
            )

        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.headers["www-authenticate"], "Bearer")
        self.assertEqual(invalid_token_response.status_code, 401)
