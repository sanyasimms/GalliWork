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

## Docker and production configuration

The Docker Compose setup starts the API with PostgreSQL for local production-like testing. From this directory, copy the example environment file, replace the sample password and OTP pepper, and start the services:

```powershell
Copy-Item .env.example .env
docker compose up --build
```

The API is available at `http://127.0.0.1:8000`; PostgreSQL remains on the internal Compose network and stores data in a named volume. Do not use the example password or placeholder pepper in a deployed environment, and never commit `.env`.

For a hosting provider, deploy the `Dockerfile` in this directory, expose port `8000` behind HTTPS, and set `APP_ENV=production`, `DATABASE_URL`, and a random `OTP_PEPPER` of at least 32 bytes as protected environment variables. Set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_VERIFY_SERVICE_SID` to enable OTP delivery. PostgreSQL URLs should use the provider's SSL-required connection string. Configure database backups with the provider.

The API does not run recurring jobs inside the web process. Schedule the subscription scheduler as a separate task using the same production environment:

```powershell
docker compose run --rm api python -m app.scripts.run_subscription_scheduler
```

## Database

The API uses a local SQLite database at `galliwork.db` for development. Set `DATABASE_PATH` to change the file location. Set `DATABASE_URL` to a PostgreSQL connection URL to use PostgreSQL instead; in production (`APP_ENV=production`), `DATABASE_URL` is required so the service cannot silently fall back to a local SQLite file. The PostgreSQL schema is initialized idempotently at startup under a transaction-scoped advisory lock.

The SQLite database is not automatically copied into PostgreSQL. Back up or export any existing local data before switching databases.

The initial `users` table stores a unique phone number, a `CUSTOMER` or `WORKER` role, optional locality and gate instructions, and a generated UUID and creation timestamp. Database access is separated into models and repositories.

Worker discovery is currently stored in SQLite as well. A worker can create or update a profile with a service category, spot description, coordinates, and base rate. Profiles start offline; authenticated workers can update availability and their live coordinates. Authenticated users can search available workers by coordinates, service category, and a radius from 2 to 5 km, with results ordered by distance. The nearby search calculates great-circle distance in the application and returns only public profile fields (not phone numbers).

One-off bookings are stored in SQLite. Customers can request ironing/tailoring pickups (priced as item count times the worker's base rate) or schedule a future home-service visit (priced at the worker's base rate). Orders begin as `PENDING`; assigned workers accept or cancel them, then advance pickups through `PICKED_UP` to `COMPLETED` and visits from `ACCEPTED` to `COMPLETED`. Customers can cancel pending or accepted orders. Order lists are scoped to the signed-in customer or assigned worker.

Recurring plans are supported for ironing and tailoring workers at every 2 days, every 3 days, or weekly. The preferred local time is interpreted in `Asia/Kolkata`. A scheduler run creates a linked `SUBSCRIPTION` order and an idempotency record; customer-requested skipped cycles are recorded without creating an order. If the scheduler was offline for multiple cycles, it generates at most one due order per plan and advances to the next future slot, dropping missed intervals instead of creating a backlog.

Customers can review only their own completed orders, with one review allowed per order. A neighbor vouch is accepted only when both the customer and worker have a matching locality (trimmed and compared case-insensitively); normal ratings do not require a locality match. The API calculates rating average, rating count, and vouch count from the review records. Government-ID upload or verification is not implemented and the backend does not collect raw ID data.

## Worker SMS order alerts

Workers are opted out of SMS alerts by default. An authenticated worker can opt in or out with `PATCH /api/workers/notifications/sms` and a JSON body such as `{"enabled": true}`. When opted in, new one-off and recurring orders are placed in a transactional outbox; messages are sent separately from API requests. Pending messages are cancelled when a worker opts out.

Order alerts use Twilio Messaging, separately from the Twilio Verify service used for login codes. Configure `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_MESSAGING_SERVICE_SID` in the dispatcher environment. Never commit these credentials. The dispatcher retries temporary delivery failures with exponential backoff and stops after five attempts. Run it regularly against the same `DATABASE_PATH` as the API:

```powershell
python -m app.scripts.run_notification_dispatcher
```

The sender is tested with mocked HTTP responses; real SMS delivery requires valid Twilio Messaging configuration and has not been exercised by the test suite.

## Phone OTP authentication

The API provides `POST /api/auth/send-otp`, `POST /api/auth/verify-otp`, `GET /api/auth/me`, and `POST /api/auth/logout`. OTPs are six digits, expire after five minutes, allow five verification attempts, and can be requested once per phone every 60 seconds. A new account must supply a name and `CUSTOMER` or `WORKER` role with its verification request. Issued bearer sessions expire after 30 days and can be revoked through logout. OTP values and session tokens are stored only as keyed hashes; set `OTP_PEPPER` to a secret of at least 32 bytes before using these endpoints.

Use `PATCH /api/auth/me/locality` to set the account's locality; neighbor vouches require matching localities for both accounts.

SMS delivery uses Twilio Verify's REST API with a custom six-digit code. Configure `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_VERIFY_SERVICE_SID` in the server environment, in addition to `OTP_PEPPER`; missing configuration returns `503 Service Unavailable`. Never commit these credentials. The API uses Python's standard library for HTTPS requests, and tests mock the Twilio responses without making live calls.

## Worker profile and discovery endpoints

- `PUT /api/workers/me` — create or update the authenticated worker's service profile.
- `GET /api/workers/me` — retrieve the authenticated worker's profile.
- `PATCH /api/workers/status` — set availability and optionally update both live coordinates.
- `GET /api/workers/nearby?latitude=...&longitude=...&radius_km=2&category=IRONING` — list available workers within the requested radius. `radius_km` must be between 2 and 5; supported categories are `IRONING`, `TAILOR`, `PLUMBER`, `ELECTRICIAN`, `MAID`, and `CARPENTER`.

## Booking endpoints

- `POST /api/orders` — create a pickup or scheduled visit as a customer. The API checks that the worker is available and calculates the amount from the worker's saved base rate; clients cannot set the order price.
- `GET /api/orders` — list only the signed-in user's customer orders or assigned worker orders.
- `PATCH /api/orders/{order_id}/status` — advance or cancel an order according to the role-based status flow.

## Recurring subscription endpoints

- `POST /api/subscriptions` — create an active plan for an available ironing or tailoring worker with `frequency_days` set to `2`, `3`, or `7`, `preferred_slot` in `HH:MM` format, and `estimated_items`.
- `GET /api/subscriptions` — list plans owned by the signed-in customer or assigned to the signed-in worker.
- `PATCH /api/subscriptions/{subscription_id}/toggle` — send an action of `PAUSE`, `RESUME`, `SKIP_NEXT`, or `CANCEL`. Only the customer who owns the plan can change it.

The order scheduler is a separate, idempotent command. Configure the deployment platform to run it regularly (for example, once per minute) against the same `DATABASE_PATH` as the API:

```powershell
python -m app.scripts.run_subscription_scheduler
```

The command logs how many orders it generated and cycles it skipped. It does not start a background scheduler inside the web process, so multiple web workers will not accidentally run duplicate jobs.

Schedule the SMS dispatcher independently from the order scheduler so queued worker alerts are sent promptly.

## Reviews and neighbor vouches

- `PATCH /api/auth/me/locality` — set the signed-in user's locality.
- `POST /api/reviews` — review a completed order you placed, with a 1–5 rating, optional comment, and optional neighbor vouch.
- `GET /api/workers/{worker_id}/reviews` — retrieve paginated reviews and aggregate rating/vouch counts.

## Run tests

```powershell
python -m unittest discover -s tests -v
```
