import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import require_role
from app.db.session import get_db
from app.models.catalog import Service
from app.schemas.catalog import ServiceCreate, ServiceResponse, ServiceUpdate
from app.services import catalog as catalog_svc

router = APIRouter(prefix="/services", tags=["services"])

admin_only = require_role("admin")


@router.get("", response_model=list[ServiceResponse])
def list_services(
    category_id: uuid.UUID | None = Query(default=None),
    db: Session = Depends(get_db),
):
    """Public: active services, optionally filtered by category."""
    stmt = select(Service).where(Service.is_active.is_(True)).order_by(Service.name)
    if category_id:
        stmt = stmt.where(Service.category_id == category_id)
    return db.execute(stmt).scalars().all()


@router.get("/{service_id}", response_model=ServiceResponse)
def get_service(service_id: uuid.UUID, db: Session = Depends(get_db)):
    return catalog_svc.get_service_or_404(db, service_id)


@router.post("", response_model=ServiceResponse, status_code=201)
def create_service(
    payload: ServiceCreate,
    db: Session = Depends(get_db),
    admin=Depends(admin_only),
):
    return catalog_svc.create_service(db, payload)


@router.patch("/{service_id}", response_model=ServiceResponse)
def update_service(
    service_id: uuid.UUID,
    payload: ServiceUpdate,
    db: Session = Depends(get_db),
    admin=Depends(admin_only),
):
    service = catalog_svc.get_service_or_404(db, service_id, include_inactive=True)
    return catalog_svc.update_service(db, service, payload)


@router.delete("/{service_id}", response_model=ServiceResponse)
def deactivate_service(
    service_id: uuid.UUID,
    db: Session = Depends(get_db),
    admin=Depends(admin_only),
):
    """Soft-delete: sets is_active=false. Row and history are preserved."""
    service = catalog_svc.get_service_or_404(db, service_id, include_inactive=True)
    return catalog_svc.deactivate_service(db, service)
