# GalliWork API

## Run locally

From this directory, create and activate a virtual environment, then install the development dependencies:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements-dev.txt
```

Start the development server:

```powershell
python -m uvicorn app.main:app --reload
```

The health endpoint is available at `http://127.0.0.1:8000/health`. Interactive API documentation is at `http://127.0.0.1:8000/docs`.

## Database

The API creates a local SQLite database at `galliwork.db` when it starts. Set `DATABASE_PATH` to change the database file location. SQLite provides a zero-extra-dependency development database; PostgreSQL/MySQL support is planned for a later persistence adapter.

The initial `users` table stores a unique phone number, a `CUSTOMER` or `WORKER` role, optional locality and gate instructions, and a generated UUID and creation timestamp. Database access is separated into models and repositories.

## Phone OTP authentication

The API provides `POST /api/auth/send-otp`, `POST /api/auth/verify-otp`, `GET /api/auth/me`, and `POST /api/auth/logout`. OTPs are six digits, expire after five minutes, allow five verification attempts, and can be requested once per phone every 60 seconds. A new account must supply a name and `CUSTOMER` or `WORKER` role with its verification request. Issued bearer sessions expire after 30 days and can be revoked through logout. OTP values and session tokens are stored only as keyed hashes; set `OTP_PEPPER` to a secret of at least 32 bytes before using these endpoints.

SMS delivery uses Twilio Verify's REST API with a custom six-digit code. Configure `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_VERIFY_SERVICE_SID` in the server environment, in addition to `OTP_PEPPER`; missing configuration returns `503 Service Unavailable`. Never commit these credentials. The API uses Python's standard library for HTTPS requests, and tests mock the Twilio responses without making live calls.

## Run tests

```powershell
python -m unittest discover -s tests -v
```
