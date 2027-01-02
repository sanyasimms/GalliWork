from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.addresses import router as addresses_router
from app.api.admin import router as admin_router
from app.api.auth import router as auth_router
from app.api.bookings import router as bookings_router
from app.api.cart import router as cart_router
from app.api.categories import router as categories_router
from app.api.chat import router as chat_router
from app.api.notifications import router as notifications_router
from app.api.reviews import router as reviews_router
from app.api.services import router as services_router
from app.api.workers import router as workers_router
from app.core.config import settings

app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    docs_url="/docs",
    redoc_url="/redoc",
)

# Refuse to boot in production mode with the placeholder JWT secret.
if not settings.DEBUG and settings.JWT_SECRET_KEY == "change-me":
    raise RuntimeError("JWT_SECRET_KEY must be set to a strong secret when DEBUG=false")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {"message": "Welcome to GalliWork API", "version": settings.APP_VERSION}


@app.get("/health")
def health():
    return {"status": "ok"}


app.include_router(auth_router, prefix="/api/v1")
app.include_router(categories_router, prefix="/api/v1")
app.include_router(services_router, prefix="/api/v1")
app.include_router(workers_router, prefix="/api/v1")
app.include_router(addresses_router, prefix="/api/v1")
app.include_router(admin_router, prefix="/api/v1")
app.include_router(cart_router, prefix="/api/v1")
app.include_router(bookings_router, prefix="/api/v1")
app.include_router(notifications_router, prefix="/api/v1")
app.include_router(reviews_router, prefix="/api/v1")
app.include_router(chat_router, prefix="/api/v1")
