import base64
import json
import os
from dataclasses import dataclass
from urllib.error import HTTPError
from urllib.parse import quote, urlencode
from urllib.request import Request, urlopen


MESSAGES_API_URL = "https://api.twilio.com/2010-04-01/Accounts"


class SmsNotificationConfigurationError(ValueError):
    pass


class SmsNotificationDeliveryError(RuntimeError):
    pass


@dataclass(frozen=True)
class TwilioMessagingConfig:
    account_sid: str
    auth_token: str
    messaging_service_sid: str

    @classmethod
    def from_environment(cls) -> "TwilioMessagingConfig":
        account_sid = os.getenv("TWILIO_ACCOUNT_SID")
        auth_token = os.getenv("TWILIO_AUTH_TOKEN")
        messaging_service_sid = os.getenv("TWILIO_MESSAGING_SERVICE_SID")
        if not account_sid or not auth_token or not messaging_service_sid:
            raise SmsNotificationConfigurationError(
                "TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and "
                "TWILIO_MESSAGING_SERVICE_SID are required for SMS alerts."
            )
        return cls(
            account_sid=account_sid,
            auth_token=auth_token,
            messaging_service_sid=messaging_service_sid,
        )


class TwilioSmsSender:
    def __init__(self, config: TwilioMessagingConfig) -> None:
        self.config = config
        account_sid = quote(config.account_sid, safe="")
        self.messages_url = f"{MESSAGES_API_URL}/{account_sid}/Messages.json"
        credentials = f"{config.account_sid}:{config.auth_token}".encode()
        self.authorization = "Basic " + base64.b64encode(credentials).decode("ascii")

    def send_sms(self, recipient: str, message: str) -> None:
        request = Request(
            self.messages_url,
            data=urlencode(
                {
                    "To": recipient,
                    "MessagingServiceSid": self.config.messaging_service_sid,
                    "Body": message,
                }
            ).encode(),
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
            raise SmsNotificationDeliveryError(
                "Twilio SMS request failed."
            ) from error
        except (OSError, UnicodeDecodeError, json.JSONDecodeError) as error:
            raise SmsNotificationDeliveryError(
                "Twilio SMS request failed."
            ) from error
        if not isinstance(payload, dict) or not isinstance(payload.get("sid"), str):
            raise SmsNotificationDeliveryError(
                "Twilio returned an invalid SMS response."
            )
