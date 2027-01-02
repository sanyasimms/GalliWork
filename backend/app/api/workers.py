import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_role
from app.db.session import get_db
from app.models.catalog import Category, Service, WorkerService
from app.models.location import WorkerLocation
from app.models.user import User
from app.models.worker import VerificationStatus, WorkerProfile
from app.schemas.address import (
    WorkerLocationPublicResponse,
    WorkerLocationResponse,
    WorkerLocationUpdate,
    WorkerLocationWrite,
)
from app.schemas.worker import (
    PublicWorkerResponse,
    PublicWorkerServiceResponse,
    WorkerProfileResponse,
    WorkerProfileUpdate,
    WorkerProfileWrite,
    WorkerServiceCreate,
    WorkerServiceResponse,
    WorkerServiceUpdate,
)
from app.services import workers as worker_svc

router = APIRouter(prefix="/workers", tags=["workers"])

worker_only = require_role("worker")


def _my_profile(user: User = Depends(worker_only), db: Session = Depends(get_db)) -> WorkerProfile:
    return worker_svc.get_profile_or_404(db, user)


# ---------- worker profile (owner) ----------

@router.post("/profile", response_model=WorkerProfileResponse, status_code=201)
def create_profile(
    payload: WorkerProfileWrite,
    user: User = Depends(worker_only),
    db: Session = Depends(get_db),
):
    return worker_svc.create_profile(db, user, payload)


@router.get("/profile/me", response_model=WorkerProfileResponse)
def my_profile(profile: WorkerProfile = Depends(_my_profile)):
    return profile


@router.patch("/profile/me", response_model=WorkerProfileResponse)
def update_my_profile(
    payload: WorkerProfileUpdate,
    profile: WorkerProfile = Depends(_my_profile),
    db: Session = Depends(get_db),
):
    return worker_svc.update_profile(db, profile, payload)


# ---------- public discovery ----------

@router.get("", response_model=dict)
def discover_workers(
    q: str | None = Query(default=None, max_length=100),
    service_id: uuid.UUID | None = None,
    category_id: uuid.UUID | None = None,
    locality: str | None = Query(default=None, max_length=120),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=50),
    db: Session = Depends(get_db),
):
    """Public discovery: only verified workers of active accounts.
    Filters: name search, service, category, locality."""
    stmt = (
        select(WorkerProfile)
        .join(User, WorkerProfile.user_id == User.id)
        .where(
            WorkerProfile.verification_status == VerificationStatus.VERIFIED,
            User.is_active.is_(True),
        )
    )
    if q:
        like = f"%{q}%"
        stmt = stmt.where(or_(WorkerProfile.display_name.ilike(like), WorkerProfile.business_name.ilike(like)))
    if service_id:
        stmt = stmt.where(
            WorkerProfile.id.in_(
                select(WorkerService.worker_id).where(
                    WorkerService.service_id == service_id, WorkerService.is_available.is_(True)
                )
            )
        )
    if category_id:
        stmt = stmt.where(
            WorkerProfile.id.in_(
                select(WorkerService.worker_id)
                .join(Service, WorkerService.service_id == Service.id)
                .where(Service.category_id == category_id, WorkerService.is_available.is_(True))
            )
        )
    if locality:
        stmt = stmt.where(
            WorkerProfile.id.in_(
                select(WorkerLocation.worker_id).where(WorkerLocation.locality.ilike(f"%{locality}%"))
            )
        )

    total = db.execute(select(func.count()).select_from(stmt.subquery())).scalar_one()
    rows = db.execute(stmt.order_by(WorkerProfile.display_name).offset((page - 1) * page_size).limit(page_size)).scalars().all()
    return {
        "items": [PublicWorkerResponse.model_validate(w) for w in rows],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.get("/{worker_id}", response_model=PublicWorkerResponse)
def get_public_worker(worker_id: uuid.UUID, db: Session = Depends(get_db)):
    return worker_svc.get_public_profile_or_404(db, worker_id)


@router.get("/{worker_id}/services", response_model=list[PublicWorkerServiceResponse])
def public_worker_services(worker_id: uuid.UUID, db: Session = Depends(get_db)):
    worker_svc.get_public_profile_or_404(db, worker_id)
    rows = db.execute(
        select(WorkerService, Service, Category)
        .join(Service, WorkerService.service_id == Service.id)
        .outerjoin(Category, Service.category_id == Category.id)
        .where(
            WorkerService.worker_id == worker_id,
            WorkerService.is_available.is_(True),
            Service.is_active.is_(True),
        )
    ).all()
    return [
        PublicWorkerServiceResponse(
            id=ws.id,
            service_id=svc.id,
            service_name=svc.name,
            category_name=cat.name if cat else None,
            price=ws.price,
            pricing_type=ws.pricing_type,
            description=ws.description,
        )
        for ws, svc, cat in rows
    ]


@router.get("/{worker_id}/locations", response_model=list[WorkerLocationPublicResponse])
def public_worker_locations(worker_id: uuid.UUID, db: Session = Depends(get_db)):
    worker_svc.get_public_profile_or_404(db, worker_id)
    locs = db.execute(
        select(WorkerLocation).where(WorkerLocation.worker_id == worker_id).order_by(WorkerLocation.is_primary.desc())
    ).scalars().all()
    out = []
    for loc in locs:
        data = WorkerLocationPublicResponse.model_validate(loc).model_dump()
        if not loc.is_public:
            # Service-area info only — strip house-level detail.
            for f in ("house_flat_room", "building", "floor", "street", "landmark"):
                data[f] = None
        out.append(WorkerLocationPublicResponse(**data))
    return out


# ---------- worker services (owner) ----------

@router.get("/profile/me/services", response_model=list[WorkerServiceResponse])
def my_services(profile: WorkerProfile = Depends(_my_profile), db: Session = Depends(get_db)):
    return db.execute(
        select(WorkerService).where(WorkerService.worker_id == profile.id).order_by(WorkerService.created_at)
    ).scalars().all()


@router.post("/profile/me/services", response_model=WorkerServiceResponse, status_code=201)
def add_my_service(
    payload: WorkerServiceCreate,
    profile: WorkerProfile = Depends(_my_profile),
    db: Session = Depends(get_db),
):
    return worker_svc.add_worker_service(db, profile, payload)


@router.patch("/profile/me/services/{ws_id}", response_model=WorkerServiceResponse)
def update_my_service(
    ws_id: uuid.UUID,
    payload: WorkerServiceUpdate,
    profile: WorkerProfile = Depends(_my_profile),
    db: Session = Depends(get_db),
):
    ws = worker_svc.get_worker_service_or_404(db, profile, ws_id)
    return worker_svc.update_worker_service(db, ws, payload)


@router.delete("/profile/me/services/{ws_id}", response_model=WorkerServiceResponse)
def remove_my_service(
    ws_id: uuid.UUID,
    profile: WorkerProfile = Depends(_my_profile),
    db: Session = Depends(get_db),
):
    ws = worker_svc.get_worker_service_or_404(db, profile, ws_id)
    return worker_svc.deactivate_worker_service(db, ws)


# ---------- worker locations (owner) ----------

@router.get("/profile/me/locations", response_model=list[WorkerLocationResponse])
def my_locations(profile: WorkerProfile = Depends(_my_profile), db: Session = Depends(get_db)):
    return db.execute(
        select(WorkerLocation).where(WorkerLocation.worker_id == profile.id).order_by(WorkerLocation.is_primary.desc(), WorkerLocation.created_at)
    ).scalars().all()


@router.post("/profile/me/locations", response_model=WorkerLocationResponse, status_code=201)
def add_my_location(
    payload: WorkerLocationWrite,
    profile: WorkerProfile = Depends(_my_profile),
    db: Session = Depends(get_db),
):
    return worker_svc.add_location(db, profile, payload)


@router.patch("/profile/me/locations/{loc_id}", response_model=WorkerLocationResponse)
def update_my_location(
    loc_id: uuid.UUID,
    payload: WorkerLocationUpdate,
    profile: WorkerProfile = Depends(_my_profile),
    db: Session = Depends(get_db),
):
    loc = worker_svc.get_location_or_404(db, profile, loc_id)
    return worker_svc.update_location(db, loc, payload)


@router.delete("/profile/me/locations/{loc_id}", status_code=204)
def delete_my_location(
    loc_id: uuid.UUID,
    profile: WorkerProfile = Depends(_my_profile),
    db: Session = Depends(get_db),
):
    loc = worker_svc.get_location_or_404(db, profile, loc_id)
    worker_svc.delete_location(db, loc)
