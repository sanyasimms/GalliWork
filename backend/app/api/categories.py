import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import require_role
from app.db.session import get_db
from app.models.catalog import Category, Service
from app.schemas.catalog import (
    CategoryCreate,
    CategoryResponse,
    CategoryUpdate,
    ServiceResponse,
)
from app.services import catalog as catalog_svc

router = APIRouter(prefix="/categories", tags=["categories"])

admin_only = require_role("admin")


@router.get("", response_model=list[CategoryResponse])
def list_categories(db: Session = Depends(get_db)):
    """Public: active categories only, ordered by name."""
    return db.execute(
        select(Category).where(Category.is_active.is_(True)).order_by(Category.name)
    ).scalars().all()


@router.get("/{category_id}", response_model=CategoryResponse)
def get_category(category_id: uuid.UUID, db: Session = Depends(get_db)):
    return catalog_svc.get_category_or_404(db, category_id)


@router.get("/{category_id}/services", response_model=list[ServiceResponse])
def list_category_services(category_id: uuid.UUID, db: Session = Depends(get_db)):
    """Public: active services belonging to a category."""
    category = catalog_svc.get_category_or_404(db, category_id)
    return db.execute(
        select(Service)
        .where(Service.category_id == category.id, Service.is_active.is_(True))
        .order_by(Service.name)
    ).scalars().all()


@router.post("", response_model=CategoryResponse, status_code=201)
def create_category(
    payload: CategoryCreate,
    db: Session = Depends(get_db),
    admin=Depends(admin_only),
):
    return catalog_svc.create_category(db, payload)


@router.patch("/{category_id}", response_model=CategoryResponse)
def update_category(
    category_id: uuid.UUID,
    payload: CategoryUpdate,
    db: Session = Depends(get_db),
    admin=Depends(admin_only),
):
    # Admins may edit inactive categories too (e.g. to reactivate them).
    category = catalog_svc.get_category_or_404(db, category_id, include_inactive=True)
    return catalog_svc.update_category(db, category, payload)


@router.delete("/{category_id}", response_model=CategoryResponse)
def deactivate_category(
    category_id: uuid.UUID,
    db: Session = Depends(get_db),
    admin=Depends(admin_only),
):
    """Soft-delete: sets is_active=false. Row and history are preserved."""
    category = catalog_svc.get_category_or_404(db, category_id, include_inactive=True)
    return catalog_svc.deactivate_category(db, category)
