import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import require_role
from app.db.session import get_db
from app.models.user import User
from app.schemas.commerce import (
    CartItemCreate,
    CartItemResponse,
    CartItemUpdate,
    CartResponse,
)
from app.services import commerce as commerce_svc

router = APIRouter(prefix="/cart", tags=["cart"])

customer_only = require_role("customer")


@router.get("", response_model=CartResponse)
def get_cart(user: User = Depends(customer_only), db: Session = Depends(get_db)):
    return commerce_svc.cart_response(db, commerce_svc.get_or_create_cart(db, user))


@router.post("/items", response_model=CartItemResponse, status_code=201)
def add_item(
    payload: CartItemCreate,
    user: User = Depends(customer_only),
    db: Session = Depends(get_db),
):
    cart = commerce_svc.get_or_create_cart(db, user)
    item = commerce_svc.add_cart_item(db, cart, payload)
    return commerce_svc.enrich_item(db, item)


@router.patch("/items/{item_id}", response_model=CartItemResponse)
def update_item(
    item_id: uuid.UUID,
    payload: CartItemUpdate,
    user: User = Depends(customer_only),
    db: Session = Depends(get_db),
):
    cart = commerce_svc.get_or_create_cart(db, user)
    item = commerce_svc.update_cart_item(db, commerce_svc.get_cart_item_or_404(db, cart, item_id), payload)
    return commerce_svc.enrich_item(db, item)


@router.delete("/items/{item_id}", status_code=204)
def remove_item(
    item_id: uuid.UUID,
    user: User = Depends(customer_only),
    db: Session = Depends(get_db),
):
    cart = commerce_svc.get_or_create_cart(db, user)
    commerce_svc.delete_cart_item(db, commerce_svc.get_cart_item_or_404(db, cart, item_id))


@router.delete("", status_code=204)
def clear(user: User = Depends(customer_only), db: Session = Depends(get_db)):
    commerce_svc.clear_cart(db, commerce_svc.get_or_create_cart(db, user))
