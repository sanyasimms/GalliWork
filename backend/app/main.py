from collections.abc import AsyncIterator
from contextlib import asynccontextmanager, closing

from fastapi import FastAPI

from app.database import connect, create_db_and_tables
from app.routers.auth import router as auth_router
from app.routers.orders import router as orders_router
from app.routers.reviews import router as reviews_router
from app.routers.subscriptions import router as subscriptions_router
from app.routers.workers import router as workers_router


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    create_db_and_tables()
    yield


app = FastAPI(title="GalliWork API", version="0.1.0", lifespan=lifespan)
app.include_router(auth_router)
app.include_router(workers_router)
app.include_router(orders_router)
app.include_router(subscriptions_router)
app.include_router(reviews_router)


@app.get("/health", tags=["health"])
async def health_check() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/health/ready", tags=["health"])
def readiness_check() -> dict[str, str]:
    with closing(connect()) as connection:
        connection.execute("SELECT 1").fetchone()
    return {"status": "ready"}
