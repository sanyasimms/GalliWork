"""Customer address business logic."""
import uuid

from fastapi import HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models.location import CustomerAddress
from app.models.user import User
from app.schemas.address import CustomerAddressUpdate, CustomerAddressWrite
from app.services.helpers import clean_update_data


def get_address_or_404(db: Session, user: User, address_id: uuid.UUID) -> CustomerAddress:
    """Scoped to the owner — other customers' addresses 404, never 403,
    so IDs can't be probed."""
    addr = db.execute(
        select(CustomerAddress).where(CustomerAddress.id == address_id, CustomerAddress.user_id == user.id)
    ).scalar_one_or_none()
    if addr is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Address not found")
    return addr


def _clear_other_defaults(db: Session, user_id: uuid.UUID, keep_id: uuid.UUID | None = None):
    stmt = (
        update(CustomerAddress)
        .where(CustomerAddress.user_id == user_id, CustomerAddress.is_default.is_(True))
        .values(is_default=False)
    )
    if keep_id:
        stmt = stmt.where(CustomerAddress.id != keep_id)
    db.execute(stmt)


def create_address(db: Session, user: User, data: CustomerAddressWrite) -> CustomerAddress:
    addr = CustomerAddress(user_id=user.id, **data.model_dump())
    db.add(addr)
    db.flush()
    if addr.is_default:
        _clear_other_defaults(db, user.id, keep_id=addr.id)
    # First address becomes default automatically — matches the
    # frontend's "save as default" first-address behaviour.
    elif db.execute(
        select(CustomerAddress.id).where(CustomerAddress.user_id == user.id, CustomerAddress.id != addr.id).limit(1)
    ).first() is None:
        addr.is_default = True
    db.commit()
    db.refresh(addr)
    return addr


def update_address(db: Session, addr: CustomerAddress, data: CustomerAddressUpdate) -> CustomerAddress:
    changes = clean_update_data(CustomerAddress, data.model_dump(exclude_unset=True))
    for field, value in changes.items():
        setattr(addr, field, value)
    if changes.get("is_default"):
        _clear_other_defaults(db, addr.user_id, keep_id=addr.id)
    db.commit()
    db.refresh(addr)
    return addr


def set_default(db: Session, addr: CustomerAddress) -> CustomerAddress:
    _clear_other_defaults(db, addr.user_id, keep_id=addr.id)
    addr.is_default = True
    db.commit()
    db.refresh(addr)
    return addr


def delete_address(db: Session, addr: CustomerAddress):
    # If the default is deleted the customer simply has no default —
    # a consistent state; the next address they mark default wins.
    db.delete(addr)
    db.commit()
