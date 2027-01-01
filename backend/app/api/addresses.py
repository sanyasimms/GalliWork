import uuid

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import require_role
from app.db.session import get_db
from app.models.location import CustomerAddress
from app.models.user import User
from app.schemas.address import (
    CustomerAddressResponse,
    CustomerAddressUpdate,
    CustomerAddressWrite,
)
from app.services import addresses as address_svc

router = APIRouter(prefix="/addresses", tags=["addresses"])

customer_only = require_role("customer")


@router.get("", response_model=list[CustomerAddressResponse])
def list_addresses(user: User = Depends(customer_only), db: Session = Depends(get_db)):
    return db.execute(
        select(CustomerAddress)
        .where(CustomerAddress.user_id == user.id)
        .order_by(CustomerAddress.is_default.desc(), CustomerAddress.created_at)
    ).scalars().all()


@router.post("", response_model=CustomerAddressResponse, status_code=201)
def create_address(
    payload: CustomerAddressWrite,
    user: User = Depends(customer_only),
    db: Session = Depends(get_db),
):
    return address_svc.create_address(db, user, payload)


@router.get("/{address_id}", response_model=CustomerAddressResponse)
def get_address(
    address_id: uuid.UUID,
    user: User = Depends(customer_only),
    db: Session = Depends(get_db),
):
    return address_svc.get_address_or_404(db, user, address_id)


@router.patch("/{address_id}", response_model=CustomerAddressResponse)
def update_address(
    address_id: uuid.UUID,
    payload: CustomerAddressUpdate,
    user: User = Depends(customer_only),
    db: Session = Depends(get_db),
):
    addr = address_svc.get_address_or_404(db, user, address_id)
    return address_svc.update_address(db, addr, payload)


@router.patch("/{address_id}/default", response_model=CustomerAddressResponse)
def set_default_address(
    address_id: uuid.UUID,
    user: User = Depends(customer_only),
    db: Session = Depends(get_db),
):
    addr = address_svc.get_address_or_404(db, user, address_id)
    return address_svc.set_default(db, addr)


@router.delete("/{address_id}", status_code=204)
def delete_address(
    address_id: uuid.UUID,
    user: User = Depends(customer_only),
    db: Session = Depends(get_db),
):
    addr = address_svc.get_address_or_404(db, user, address_id)
    address_svc.delete_address(db, addr)
