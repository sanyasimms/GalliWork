"""Vercel serverless entry point for the GalliWork FastAPI backend.

Vercel discovers every module under ``api/`` as a serverless function. The
whole app is exposed from a single function; ``vercel.json`` rewrites all
incoming paths to this module so FastAPI keeps seeing the original request
path (for example ``/api/auth/send-otp``).
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.database import create_db_and_tables  # noqa: E402
from app.main import app  # noqa: E402

# Vercel may not run the ASGI lifespan startup, so create the schema once per
# cold start. The call is idempotent (CREATE TABLE IF NOT EXISTS behind an
# advisory lock), so it is safe to repeat.
create_db_and_tables()

__all__ = ["app"]
