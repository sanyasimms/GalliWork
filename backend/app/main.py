import os
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager, closing

from fastapi import FastAPI, Header, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware

from app.database import connect, create_db_and_tables
from app.routers.auth import router as auth_router
from app.routers.orders import router as orders_router
from app.routers.reviews import router as reviews_router
from app.routers.subscriptions import router as subscriptions_router
from app.routers.workers import router as workers_router
from app.services.subscriptions import process_due_subscriptions


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    create_db_and_tables()
    yield


app = FastAPI(title="GalliWork API", version="0.1.0", lifespan=lifespan)

cors_origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "*").split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(workers_router)
app.include_router(orders_router)
app.include_router(subscriptions_router)
app.include_router(reviews_router)


@app.get("/", tags=["health"])
async def root() -> dict[str, str]:
    return {"service": "GalliWork API", "status": "ok", "docs": "/docs"}


@app.get("/health", tags=["health"])
async def health_check() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/health/ready", tags=["health"])
def readiness_check() -> dict[str, str]:
    with closing(connect()) as connection:
        connection.execute("SELECT 1").fetchone()
    return {"status": "ready"}


@app.get("/api/internal/run-subscription-scheduler", tags=["internal"])
def run_subscription_scheduler(
    authorization: str | None = Header(default=None),
) -> dict[str, int]:
    secret = os.getenv("CRON_SECRET")
    if not secret:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Scheduler is not configured.",
        )
    if authorization != f"Bearer {secret}":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized.",
        )
    with closing(connect()) as connection:
        result = process_due_subscriptions(connection)
    return {
        "generated_orders": result.generated_orders,
        "skipped_cycles": result.skipped_cycles,
    }
