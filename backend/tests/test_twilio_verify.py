import base64
import io
import json
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.parse import parse_qs

from app.services.otp import OtpDeliveryError
from app.services.twilio_verify import (
    TwilioVerifyConfig,
    TwilioVerifyConfigurationError,
    TwilioVerifyOtpSender,
)


class FakeResponse:
    def __init__(self, payload: dict[str, str]) -> None:
        self.payload = json.dumps(payload).encode()

    def __enter__(self) -> "FakeResponse":
        return self

    def __exit__(self, *_: object) -> None:
        pass

    def read(self) -> bytes:
        return self.payload


class TwilioVerifyTests(unittest.TestCase):
    def setUp(self) -> None:
        self.config = TwilioVerifyConfig(
            account_sid="AC" + "a" * 32,
            auth_token="test-auth-token",
            service_sid="VA" + "b" * 32,
        )
        self.sender = TwilioVerifyOtpSender(self.config)

    def test_send_uses_verify_custom_code_and_basic_auth(self) -> None:
        response = FakeResponse({"status": "pending"})

        with patch("app.services.twilio_verify.urlopen", return_value=response) as call:
            self.sender.send_otp("+919876543210", "012345")

        request = call.call_args.args[0]
        fields = parse_qs(request.data.decode())
        expected_auth = base64.b64encode(
            f"{self.config.account_sid}:{self.config.auth_token}".encode()
        ).decode()
        self.assertIn("/Verifications", request.full_url)
        self.assertEqual(
            fields,
            {
                "To": ["+919876543210"],
                "Channel": ["sms"],
                "CustomCode": ["012345"],
            },
        )
        self.assertEqual(request.get_header("Authorization"), f"Basic {expected_auth}")

    def test_verification_check_uses_twilio_approved_status(self) -> None:
        response = FakeResponse({"status": "approved"})

        with patch("app.services.twilio_verify.urlopen", return_value=response) as call:
            is_valid = self.sender.verify_otp("+919876543210", "012345")

        request = call.call_args.args[0]
        self.assertTrue(is_valid)
        self.assertIn("/VerificationCheck", request.full_url)
        self.assertEqual(
            parse_qs(request.data.decode()),
            {"To": ["+919876543210"], "Code": ["012345"]},
        )

    def test_pending_verification_is_not_approved(self) -> None:
        response = FakeResponse({"status": "pending"})

        with patch("app.services.twilio_verify.urlopen", return_value=response):
            self.assertFalse(self.sender.verify_otp("+919876543210", "012345"))

    def test_expired_or_missing_twilio_verification_is_invalid(self) -> None:
        error = HTTPError(
            self.sender.service_url,
            404,
            "Not Found",
            None,
            io.BytesIO(b""),
        )

        with patch("app.services.twilio_verify.urlopen", side_effect=error):
            self.assertFalse(self.sender.verify_otp("+919876543210", "012345"))

    def test_twilio_api_failures_are_reported_without_response_details(self) -> None:
        error = HTTPError(
            self.sender.service_url,
            401,
            "Unauthorized",
            None,
            io.BytesIO(b"private provider response"),
        )

        with patch("app.services.twilio_verify.urlopen", side_effect=error):
            with self.assertRaises(OtpDeliveryError) as raised:
                self.sender.send_otp("+919876543210", "012345")

        self.assertNotIn("private provider response", str(raised.exception))

    def test_environment_configuration_requires_all_twilio_values(self) -> None:
        with patch.dict(
            "os.environ",
            {
                "TWILIO_ACCOUNT_SID": self.config.account_sid,
                "TWILIO_AUTH_TOKEN": self.config.auth_token,
                "TWILIO_VERIFY_SERVICE_SID": self.config.service_sid,
            },
        ):
            self.assertEqual(
                TwilioVerifyConfig.from_environment(),
                self.config,
            )

        with patch.dict("os.environ", {}, clear=True):
            with self.assertRaises(TwilioVerifyConfigurationError):
                TwilioVerifyConfig.from_environment()


if __name__ == "__main__":
    unittest.main()
