from contextlib import closing

from app.database import connect, create_db_and_tables
from app.services.notification_dispatch import dispatch_pending_notifications
from app.services.twilio_messaging import (
    TwilioMessagingConfig,
    TwilioSmsSender,
)


def main() -> None:
    create_db_and_tables()
    sender = TwilioSmsSender(TwilioMessagingConfig.from_environment())
    with closing(connect()) as connection:
        result = dispatch_pending_notifications(connection, sender)
    print(
        "Notification dispatcher completed: "
        f"{result.sent} sent, {result.retrying} retrying, "
        f"{result.failed} permanently failed."
    )


if __name__ == "__main__":
    main()
