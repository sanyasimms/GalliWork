import math
from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field

from app.database import DatabaseConnection, get_db
from app.models import UserRole, WorkerCategory, WorkerProfile
from app.repositories.workers import (
    get_worker_profile,
    list_available_workers,
    save_worker_profile,
    set_worker_sms_notifications,
    set_worker_status,
)
from app.routers.auth import AuthenticatedSession, get_authenticated_session

router = APIRouter(prefix="/api/workers", tags=["workers"])


class WorkerProfileRequest(BaseModel):
    category: WorkerCategory
    spot_description: str = Field(min_length=1, max_length=240)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    base_rate: float = Field(ge=0, le=1_000_000)
    rate_unit: str = Field(min_length=1, max_length=40)


class WorkerStatusRequest(BaseModel):
    is_available: bool
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)


class WorkerSmsNotificationsRequest(BaseModel):
    enabled: bool


class WorkerSmsNotificationsResponse(BaseModel):
    enabled: bool


class WorkerResponse(BaseModel):
    user_id: UUID
    name: str
    category: WorkerCategory
    spot_description: str
    latitude: float
    longitude: float
    base_rate: float
    rate_unit: str
    is_available: bool
    updated_at: datetime


class NearbyWorkerResponse(WorkerResponse):
    distance_km: float


def require_worker(session: AuthenticatedSession) -> None:
    if session.user.role != UserRole.WORKER:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="A worker account is required.",
        )


def to_worker_response(profile: WorkerProfile) -> WorkerResponse:
    return WorkerResponse(
        user_id=profile.user_id,
        name=profile.name,
        category=profile.category,
        spot_description=profile.spot_description,
        latitude=profile.latitude,
        longitude=profile.longitude,
        base_rate=profile.base_rate,
        rate_unit=profile.rate_unit,
        is_available=profile.is_available,
        updated_at=profile.updated_at,
    )


def distance_in_km(
    origin_latitude: float,
    origin_longitude: float,
    destination_latitude: float,
    destination_longitude: float,
) -> float:
    earth_radius_km = 6371.0088
    origin_lat = math.radians(origin_latitude)
    destination_lat = math.radians(destination_latitude)
    latitude_delta = destination_lat - origin_lat
    longitude_delta = math.radians(destination_longitude - origin_longitude)
    haversine = (
        math.sin(latitude_delta / 2) ** 2
        + math.cos(origin_lat)
        * math.cos(destination_lat)
        * math.sin(longitude_delta / 2) ** 2
    )
    return 2 * earth_radius_km * math.asin(math.sqrt(min(1.0, haversine)))


@router.put("/me", response_model=WorkerResponse)
def upsert_my_profile(
    request: WorkerProfileRequest,
    session: AuthenticatedSession = Depends(get_authenticated_session),
    connection: DatabaseConnection = Depends(get_db),
) -> WorkerResponse:
    require_worker(session)
    profile = save_worker_profile(
        connection,
        user_id=session.user.id,
        category=request.category,
        spot_description=request.spot_description,
        latitude=request.latitude,
        longitude=request.longitude,
        base_rate=request.base_rate,
        rate_unit=request.rate_unit,
    )
    return to_worker_response(profile)


@router.get("/me", response_model=WorkerResponse)
def get_my_profile(
    session: AuthenticatedSession = Depends(get_authenticated_session),
    connection: DatabaseConnection = Depends(get_db),
) -> WorkerResponse:
    require_worker(session)
    profile = get_worker_profile(connection, session.user.id)
    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Worker profile not found.",
        )
    return to_worker_response(profile)


@router.patch("/status", response_model=WorkerResponse)
def update_my_status(
    request: WorkerStatusRequest,
    session: AuthenticatedSession = Depends(get_authenticated_session),
    connection: DatabaseConnection = Depends(get_db),
) -> WorkerResponse:
    require_worker(session)
    if (request.latitude is None) != (request.longitude is None):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Latitude and longitude must be provided together.",
        )
    profile = set_worker_status(
        connection,
        user_id=session.user.id,
        is_available=request.is_available,
        latitude=request.latitude,
        longitude=request.longitude,
    )
    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Create a worker profile before changing availability.",
        )
    return to_worker_response(profile)


@router.patch(
    "/notifications/sms",
    response_model=WorkerSmsNotificationsResponse,
)
def update_my_sms_notifications(
    request: WorkerSmsNotificationsRequest,
    session: AuthenticatedSession = Depends(get_authenticated_session),
    connection: sqlite3.Connection = Depends(get_db),
) -> WorkerSmsNotificationsResponse:
    require_worker(session)
    if not set_worker_sms_notifications(
        connection,
        user_id=session.user.id,
        enabled=request.enabled,
    ):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Create a worker profile before setting notification preferences.",
        )
    return WorkerSmsNotificationsResponse(enabled=request.enabled)


@router.get("/nearby", response_model=list[NearbyWorkerResponse])
def get_nearby_workers(
    latitude: float = Query(ge=-90, le=90),
    longitude: float = Query(ge=-180, le=180),
    radius_km: float = Query(default=2, ge=2, le=5),
    category: WorkerCategory | None = None,
    _: AuthenticatedSession = Depends(get_authenticated_session),
    connection: DatabaseConnection = Depends(get_db),
) -> list[NearbyWorkerResponse]:
    matches: list[tuple[float, WorkerProfile]] = []
    for profile in list_available_workers(connection, category):
        distance = distance_in_km(
            latitude,
            longitude,
            profile.latitude,
            profile.longitude,
        )
        if distance <= radius_km:
            matches.append((distance, profile))
    return [
        NearbyWorkerResponse(
            user_id=profile.user_id,
            name=profile.name,
            category=profile.category,
            spot_description=profile.spot_description,
            latitude=profile.latitude,
            longitude=profile.longitude,
            base_rate=profile.base_rate,
            rate_unit=profile.rate_unit,
            is_available=profile.is_available,
            updated_at=profile.updated_at,
            distance_km=round(distance, 3),
        )
        for distance, profile in sorted(matches, key=lambda match: match[0])
    ]
