"""Vercel serverless entry point for the GalliWork FastAPI backend.

Vercel discovers every module under ``api/`` as a serverless function. The
whole app is exposed from a single function, and Vercel's FastAPI framework
detection forwards every incoming request to this ``app`` with its original
request path (for example ``/api/auth/send-otp``), so FastAPI's own router
matches the routes.
"""

import os
import sys
import traceback
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.responses import JSONResponse  # noqa: E402

from app.database import create_db_and_tables  # noqa: E402
from app.main import app  # noqa: E402

# Vercel may not run the ASGI lifespan startup, so create the schema once per
# cold start. The call is idempotent (CREATE TABLE IF NOT EXISTS behind an
# advisory lock), so it is safe to repeat. A failure here must not crash the
# whole function: we capture it and return a readable diagnostic instead of a
# blank 500.
startup_error = None
try:
    create_db_and_tables()
except Exception as error:  # noqa: BLE001
    startup_error = f"{type(error).__name__}: {error}"
    startup_traceback = traceback.format_exc()


@app.get("/startup-error", include_in_schema=False)
def startup_error_report():  # type: ignore[misc]
    if startup_error is None:
        return JSONResponse({"status": "ok", "startup_error": None})
    return JSONResponse(
        status_code=500,
        content={
            "status": "error",
            "startup_error": startup_error,
            "traceback": startup_traceback,
            "env": {
                "APP_ENV": os.getenv("APP_ENV"),
                "DATABASE_URL_set": bool(os.getenv("DATABASE_URL")),
                "OTP_PEPPER_set": bool(os.getenv("OTP_PEPPER")),
                "CRON_SECRET_set": bool(os.getenv("CRON_SECRET")),
            },
        },
    )


__all__ = ["app"]
