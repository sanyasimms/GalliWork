import base64
import json
import os
from dataclasses import dataclass
from urllib.error import HTTPError
from urllib.parse import quote, urlencode
from urllib.request import Request, urlopen

from app.services.otp import OtpDeliveryError, OtpSender

VERIFY_API_URL = "https://verify.twilio.com/v2/Services"


class TwilioVerifyConfigurationError(ValueError):
    pass


@dataclass(frozen=True)
class TwilioVerifyConfig:
    account_sid: str
    auth_token: str
    service_sid: str

    @classmethod
    def from_environment(cls) -> "TwilioVerifyConfig":
        account_sid = os.getenv("TWILIO_ACCOUNT_SID")
        auth_token = os.getenv("TWILIO_AUTH_TOKEN")
        service_sid = os.getenv("TWILIO_VERIFY_SERVICE_SID")
        if not account_sid or not auth_token or not service_sid:
            raise TwilioVerifyConfigurationError(
                "TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and "
                "TWILIO_VERIFY_SERVICE_SID are required."
            )
        return cls(
            account_sid=account_sid,
            auth_token=auth_token,
            service_sid=service_sid,
        )


class TwilioVerifyOtpSender(OtpSender):
    def __init__(self, config: TwilioVerifyConfig) -> None:
        self.config = config
        self.service_url = (
            f"{VERIFY_API_URL}/{quote(config.service_sid, safe='')}"
        )
        credentials = f"{config.account_sid}:{config.auth_token}".encode()
        self.authorization = "Basic " + base64.b64encode(credentials).decode("ascii")

    def send_otp(self, phone: str, code: str) -> None:
        response = self._post(
            "Verifications",
            {"To": phone, "Channel": "sms", "CustomCode": code},
        )
        if response.get("status") != "pending":
            raise OtpDeliveryError("Twilio Verify did not start the verification.")

    def verify_otp(self, phone: str, code: str) -> bool:
        response = self._post(
            "VerificationCheck",
            {"To": phone, "Code": code},
            not_found_is_invalid=True,
        )
        return response.get("status") == "approved"

    def _post(
        self,
        resource: str,
        fields: dict[str, str],
        *,
        not_found_is_invalid: bool = False,
    ) -> dict[str, object]:
        request = Request(
            f"{self.service_url}/{resource}",
            data=urlencode(fields).encode(),
            headers={
                "Authorization": self.authorization,
                "Content-Type": "application/x-www-form-urlencoded",
            },
            method="POST",
        )
        try:
            with urlopen(request, timeout=10) as response:
                payload = json.loads(response.read())
        except HTTPError as error:
            if not_found_is_invalid and error.code == 404:
                return {"status": "expired"}
            raise OtpDeliveryError("Twilio Verify request failed.") from error
        except (OSError, json.JSONDecodeError) as error:
            raise OtpDeliveryError("Twilio Verify request failed.") from error
        if not isinstance(payload, dict) or not isinstance(
            payload.get("status"), str
        ):
            raise OtpDeliveryError("Twilio Verify returned an invalid response.")
        return payload
