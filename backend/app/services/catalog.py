"""Catalog business logic — categories & services.

Routes stay thin; duplicate checks and safe-deactivation rules live here.
"""
import uuid

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.catalog import Category, Service
from app.schemas.catalog import CategoryUpdate, ServiceUpdate
from app.services.helpers import clean_update_data


def get_category_or_404(db: Session, category_id: uuid.UUID, *, include_inactive: bool = False) -> Category:
    stmt = select(Category).where(Category.id == category_id)
    if not include_inactive:
        stmt = stmt.where(Category.is_active.is_(True))
    category = db.execute(stmt).scalar_one_or_none()
    if category is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found")
    return category


def get_service_or_404(db: Session, service_id: uuid.UUID, *, include_inactive: bool = False) -> Service:
    stmt = select(Service).where(Service.id == service_id)
    if not include_inactive:
        stmt = stmt.where(Service.is_active.is_(True))
    service = db.execute(stmt).scalar_one_or_none()
    if service is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Service not found")
    return service


def _check_category_unique(db: Session, name: str | None, slug: str | None, exclude_id: uuid.UUID | None = None):
    stmt = select(Category).where((Category.name == name) | (Category.slug == slug))
    if exclude_id:
        stmt = stmt.where(Category.id != exclude_id)
    if db.execute(stmt).scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Category name or slug already exists")


def _check_service_unique(db: Session, category_id: uuid.UUID, name: str, exclude_id: uuid.UUID | None = None):
    stmt = select(Service).where(Service.category_id == category_id, Service.name == name)
    if exclude_id:
        stmt = stmt.where(Service.id != exclude_id)
    if db.execute(stmt).scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Service name already exists in this category")


def create_category(db: Session, data) -> Category:
    _check_category_unique(db, data.name, data.slug)
    category = Category(**data.model_dump())
    db.add(category)
    db.commit()
    db.refresh(category)
    return category


def update_category(db: Session, category: Category, data: CategoryUpdate) -> Category:
    changes = clean_update_data(Category, data.model_dump(exclude_unset=True))
    new_name = changes.get("name", category.name)
    new_slug = changes.get("slug", category.slug)
    if new_name != category.name or new_slug != category.slug:
        _check_category_unique(db, new_name, new_slug, exclude_id=category.id)
    for field, value in changes.items():
        setattr(category, field, value)
    db.commit()
    db.refresh(category)
    return category


def deactivate_category(db: Session, category: Category) -> Category:
    # Soft-delete only — historical bookings/reviews may reference it.
    category.is_active = False
    db.commit()
    db.refresh(category)
    return category


def create_service(db: Session, data) -> Service:
    # FK target must exist and be active.
    get_category_or_404(db, data.category_id)
    _check_service_unique(db, data.category_id, data.name)
    service = Service(**data.model_dump())
    db.add(service)
    db.commit()
    db.refresh(service)
    return service


def update_service(db: Session, service: Service, data: ServiceUpdate) -> Service:
    changes = clean_update_data(Service, data.model_dump(exclude_unset=True))
    if "name" in changes:
        _check_service_unique(db, service.category_id, changes["name"], exclude_id=service.id)
    for field, value in changes.items():
        setattr(service, field, value)
    db.commit()
    db.refresh(service)
    return service


def deactivate_service(db: Session, service: Service) -> Service:
    service.is_active = False
    db.commit()
    db.refresh(service)
    return service
