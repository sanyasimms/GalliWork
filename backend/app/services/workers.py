"""Worker business logic — profiles, service offerings, work locations."""
import uuid

from fastapi import HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models.catalog import Service, WorkerService
from app.models.location import WorkerLocation
from app.models.user import User
from app.models.worker import VerificationStatus, WorkerProfile
from app.schemas.address import WorkerLocationUpdate, WorkerLocationWrite
from app.schemas.worker import (
    WorkerProfileUpdate,
    WorkerServiceUpdate,
    WorkerServiceCreate,
)
from app.services import notifications as notif_svc
from app.services.helpers import clean_update_data


def get_profile_for_user(db: Session, user: User) -> WorkerProfile | None:
    return db.execute(select(WorkerProfile).where(WorkerProfile.user_id == user.id)).scalar_one_or_none()


def get_profile_or_404(db: Session, user: User) -> WorkerProfile:
    profile = get_profile_for_user(db, user)
    if profile is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Worker profile not found")
    return profile


def create_profile(db: Session, user: User, data) -> WorkerProfile:
    if user.role.value != "worker":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only worker accounts can create a worker profile")
    if get_profile_for_user(db, user) is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Worker profile already exists")
    profile = WorkerProfile(user_id=user.id, **data.model_dump())
    db.add(profile)
    db.flush()
    # Profile starts pending — alert admins for verification.
    notif_svc.notify_all_admins(
        db, "verification_requested", "Worker profile submitted",
        f"{profile.display_name} submitted a profile for verification.",
        related_entity_type="worker_profile", related_entity_id=profile.id,
    )
    db.commit()
    db.refresh(profile)
    return profile


def update_profile(db: Session, profile: WorkerProfile, data: WorkerProfileUpdate) -> WorkerProfile:
    for field, value in clean_update_data(WorkerProfile, data.model_dump(exclude_unset=True)).items():
        setattr(profile, field, value)
    db.commit()
    db.refresh(profile)
    return profile


def get_public_profile_or_404(db: Session, worker_id: uuid.UUID) -> WorkerProfile:
    """Public lookup: profile must exist, belong to an active user, and
    be admin-approved (verification_status = verified)."""
    profile = db.execute(
        select(WorkerProfile)
        .join(User, WorkerProfile.user_id == User.id)
        .where(
            WorkerProfile.id == worker_id,
            WorkerProfile.verification_status == VerificationStatus.VERIFIED,
            User.is_active.is_(True),
        )
    ).scalar_one_or_none()
    if profile is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Worker not found")
    return profile


# ---------- worker services ----------

def get_worker_service_or_404(db: Session, profile: WorkerProfile, ws_id: uuid.UUID) -> WorkerService:
    ws = db.execute(
        select(WorkerService).where(WorkerService.id == ws_id, WorkerService.worker_id == profile.id)
    ).scalar_one_or_none()
    if ws is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Service assignment not found")
    return ws


def add_worker_service(db: Session, profile: WorkerProfile, data: WorkerServiceCreate) -> WorkerService:
    service = db.get(Service, data.service_id)
    if service is None or not service.is_active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Service not found or inactive")
    existing = db.execute(
        select(WorkerService).where(
            WorkerService.worker_id == profile.id, WorkerService.service_id == data.service_id
        )
    ).scalar_one_or_none()
    if existing is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Service already added to your profile")
    ws = WorkerService(worker_id=profile.id, **data.model_dump())
    db.add(ws)
    db.commit()
    db.refresh(ws)
    return ws


def update_worker_service(db: Session, ws: WorkerService, data: WorkerServiceUpdate) -> WorkerService:
    for field, value in clean_update_data(WorkerService, data.model_dump(exclude_unset=True)).items():
        setattr(ws, field, value)
    db.commit()
    db.refresh(ws)
    return ws


def deactivate_worker_service(db: Session, ws: WorkerService) -> WorkerService:
    # Soft-delete: keeps history, hides from public listings.
    ws.is_available = False
    db.commit()
    db.refresh(ws)
    return ws


# ---------- worker locations ----------

def _enforce_single_primary(db: Session, worker_id: uuid.UUID, keep_id: uuid.UUID | None = None):
    stmt = (
        update(WorkerLocation)
        .where(WorkerLocation.worker_id == worker_id, WorkerLocation.is_primary.is_(True))
        .values(is_primary=False)
    )
    if keep_id:
        stmt = stmt.where(WorkerLocation.id != keep_id)
    db.execute(stmt)


def add_location(db: Session, profile: WorkerProfile, data: WorkerLocationWrite) -> WorkerLocation:
    loc = WorkerLocation(worker_id=profile.id, **data.model_dump())
    db.add(loc)
    db.flush()
    if loc.is_primary:
        _enforce_single_primary(db, profile.id, keep_id=loc.id)
    db.commit()
    db.refresh(loc)
    return loc


def get_location_or_404(db: Session, profile: WorkerProfile, loc_id: uuid.UUID) -> WorkerLocation:
    loc = db.execute(
        select(WorkerLocation).where(WorkerLocation.id == loc_id, WorkerLocation.worker_id == profile.id)
    ).scalar_one_or_none()
    if loc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Location not found")
    return loc


def update_location(db: Session, loc: WorkerLocation, data: WorkerLocationUpdate) -> WorkerLocation:
    changes = clean_update_data(WorkerLocation, data.model_dump(exclude_unset=True))
    for field, value in changes.items():
        setattr(loc, field, value)
    if changes.get("is_primary"):
        _enforce_single_primary(db, loc.worker_id, keep_id=loc.id)
    db.commit()
    db.refresh(loc)
    return loc


def delete_location(db: Session, loc: WorkerLocation):
    was_primary = loc.is_primary
    db.delete(loc)
    db.commit()
    if was_primary:
        # Promote the oldest remaining location so the worker always has
        # a primary while they have locations.
        remaining = db.execute(
            select(WorkerLocation)
            .where(WorkerLocation.worker_id == loc.worker_id)
            .order_by(WorkerLocation.created_at)
            .limit(1)
        ).scalar_one_or_none()
        if remaining:
            remaining.is_primary = True
            db.commit()
