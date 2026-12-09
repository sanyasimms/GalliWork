import hashlib
import hmac
import secrets
import time
import uuid
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Protocol

from app.database import DatabaseConnection
from app.models import User, UserRole
from app.repositories.users import create_user, get_user_by_phone

OTP_LENGTH = 6
OTP_LIFETIME_SECONDS = 300
OTP_RESEND_DELAY_SECONDS = 60
OTP_MAX_ATTEMPTS = 5
SESSION_LIFETIME_SECONDS = 30 * 24 * 60 * 60


class OtpDeliveryError(Exception):
    pass


class OtpSender(Protocol):
    def send_otp(self, phone: str, code: str) -> None: ...

    def verify_otp(self, phone: str, code: str) -> bool: ...


class UnconfiguredOtpSender:
    def send_otp(self, phone: str, code: str) -> None:
        raise OtpDeliveryError("OTP delivery is not configured.")

    def verify_otp(self, phone: str, code: str) -> bool:
        raise OtpDeliveryError("OTP delivery is not configured.")


class OtpRateLimited(Exception):
    def __init__(self, retry_after: int) -> None:
        self.retry_after = retry_after
        super().__init__("Please wait before requesting another code.")


class OtpAttemptsExceeded(Exception):
    pass


class InvalidOtp(Exception):
    pass


class ProfileRequired(Exception):
    pass


@dataclass(frozen=True)
class AuthResult:
    access_token: str
    expires_at: datetime
    user: User


class OtpAuthService:
    def __init__(
        self,
        connection: DatabaseConnection,
        sender: OtpSender,
        pepper: bytes,
        clock: Callable[[], int] = lambda: int(time.time()),
    ) -> None:
        if len(pepper) < 32:
            raise ValueError("OTP_PEPPER must contain at least 32 bytes.")
        self.connection = connection
        self.sender = sender
        self.pepper = pepper
        self.clock = clock

    def request_otp(self, phone: str) -> None:
        now = self.clock()
        code = f"{secrets.randbelow(10**OTP_LENGTH):0{OTP_LENGTH}d}"
        code_hash = self._hash(phone, code)
        with self.connection:
            self.connection.execute("BEGIN IMMEDIATE")
            previous = self.connection.execute(
                "SELECT created_at FROM otp_challenges WHERE phone = ?",
                (phone,),
            ).fetchone()
            if previous is not None:
                retry_after = (
                    int(previous["created_at"]) + OTP_RESEND_DELAY_SECONDS - now
                )
                if retry_after > 0:
                    raise OtpRateLimited(retry_after)
            self.connection.execute(
                """
                INSERT INTO otp_challenges
                    (phone, code_hash, created_at, expires_at, failed_attempts)
                VALUES (?, ?, ?, ?, 0)
                ON CONFLICT(phone) DO UPDATE SET
                    code_hash = excluded.code_hash,
                    created_at = excluded.created_at,
                    expires_at = excluded.expires_at,
                    failed_attempts = 0
                """,
                (phone, code_hash, now, now + OTP_LIFETIME_SECONDS),
            )

        try:
            self.sender.send_otp(phone, code)
        except OtpDeliveryError:
            with self.connection:
                self.connection.execute(
                    "DELETE FROM otp_challenges WHERE phone = ? AND code_hash = ?",
                    (phone, code_hash),
                )
            raise

    def verify_otp(
        self,
        *,
        phone: str,
        code: str,
        name: str | None,
        role: UserRole | None,
    ) -> AuthResult:
        now = self.clock()
        challenge = self.connection.execute(
            "SELECT * FROM otp_challenges WHERE phone = ?",
            (phone,),
        ).fetchone()
        if challenge is None:
            raise InvalidOtp
        expected_hash = str(challenge["code_hash"])
        if int(challenge["expires_at"]) <= now:
            with self.connection:
                self.connection.execute(
                    """
                    DELETE FROM otp_challenges
                    WHERE phone = ? AND code_hash = ? AND expires_at <= ?
                    """,
                    (phone, expected_hash, now),
                )
            raise InvalidOtp
        if int(challenge["failed_attempts"]) >= OTP_MAX_ATTEMPTS:
            with self.connection:
                self.connection.execute(
                    "DELETE FROM otp_challenges WHERE phone = ? AND code_hash = ?",
                    (phone, expected_hash),
                )
            raise OtpAttemptsExceeded

        if not hmac.compare_digest(expected_hash, self._hash(phone, code)):
            self._record_failed_attempt(phone, expected_hash, now)
            raise InvalidOtp
        if not self.sender.verify_otp(phone, code):
            self._record_failed_attempt(phone, expected_hash, now)
            raise InvalidOtp

        user = get_user_by_phone(self.connection, phone)
        if user is None:
            if not name or role is None:
                raise ProfileRequired

        with self.connection:
            consumed = self.connection.execute(
                """
                DELETE FROM otp_challenges
                WHERE phone = ? AND code_hash = ? AND expires_at > ?
                """,
                (phone, expected_hash, now),
            )
            if consumed.rowcount != 1:
                raise InvalidOtp

        if user is None:
            user = create_user(
                self.connection,
                name=name,
                phone=phone,
                role=role,
            )

        token = secrets.token_urlsafe(32)
        session_id = uuid.uuid4()
        expires_at = now + SESSION_LIFETIME_SECONDS
        with self.connection:
            self.connection.execute(
                """
                INSERT INTO auth_sessions
                    (id, user_id, token_hash, created_at, expires_at)
                VALUES (?, ?, ?, ?, ?)
                """,
                (
                    str(session_id),
                    str(user.id),
                    self._hash_token(token),
                    now,
                    expires_at,
                ),
            )

        return AuthResult(
            access_token=token,
            expires_at=datetime.fromtimestamp(expires_at, tz=timezone.utc),
            user=user,
        )

    def get_user_for_session(self, token: str) -> User | None:
        row = self.connection.execute(
            """
            SELECT users.*
            FROM auth_sessions
            JOIN users ON users.id = auth_sessions.user_id
            WHERE auth_sessions.token_hash = ? AND auth_sessions.expires_at > ?
            """,
            (self._hash_token(token), self.clock()),
        ).fetchone()
        return User.from_row(row) if row is not None else None

    def revoke_session(self, token: str) -> bool:
        with self.connection:
            deleted = self.connection.execute(
                "DELETE FROM auth_sessions WHERE token_hash = ?",
                (self._hash_token(token),),
            )
        return deleted.rowcount == 1

    def _record_failed_attempt(
        self,
        phone: str,
        code_hash: str,
        now: int,
    ) -> None:
        with self.connection:
            self.connection.execute("BEGIN IMMEDIATE")
            updated = self.connection.execute(
                """
                UPDATE otp_challenges
                SET failed_attempts = failed_attempts + 1
                WHERE phone = ? AND code_hash = ? AND expires_at > ?
                """,
                (phone, code_hash, now),
            )
            if updated.rowcount != 1:
                raise InvalidOtp
            current = self.connection.execute(
                """
                SELECT failed_attempts FROM otp_challenges
                WHERE phone = ? AND code_hash = ?
                """,
                (phone, code_hash),
            ).fetchone()
            if current is None:
                raise InvalidOtp
            failed_attempts = int(current["failed_attempts"])
            if failed_attempts >= OTP_MAX_ATTEMPTS:
                self.connection.execute(
                    "DELETE FROM otp_challenges WHERE phone = ? AND code_hash = ?",
                    (phone, code_hash),
                )
        if failed_attempts >= OTP_MAX_ATTEMPTS:
            raise OtpAttemptsExceeded

    def _hash(self, phone: str, code: str) -> str:
        return hmac.new(
            self.pepper,
            f"{phone}:{code}".encode(),
            hashlib.sha256,
        ).hexdigest()

    def _hash_token(self, token: str) -> str:
        return hmac.new(
            self.pepper,
            token.encode(),
            hashlib.sha256,
        ).hexdigest()
