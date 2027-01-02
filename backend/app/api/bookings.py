import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_current_user, require_role
from app.db.session import get_db
from app.models.commerce import Booking
from app.models.user import User
from app.models.worker import WorkerProfile
from app.schemas.commerce import BookingResponse, CheckoutRequest, OrderResponse
from app.services import commerce as commerce_svc

router = APIRouter(prefix="/bookings", tags=["bookings"])

_BOOKING_LOADS = (
    selectinload(Booking.items),
    selectinload(Booking.order),
    selectinload(Booking.customer),
    selectinload(Booking.worker),
)


@router.post("/checkout", response_model=OrderResponse, status_code=201)
def checkout(
    payload: CheckoutRequest,
    user: User = Depends(require_role("customer")),
    db: Session = Depends(get_db),
):
    order = commerce_svc.checkout(db, user, payload)
    # Re-fetch with eager loads for a complete response.
    order = commerce_svc.get_order_or_404(db, order.id)
    return commerce_svc.order_response(order)


@router.get("", response_model=list[BookingResponse])
def list_bookings(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    limit: int = Query(default=100, ge=1, le=200),
):
    """Customers see their own bookings; workers see bookings assigned to
    their profile. Other roles get an empty list (admin view later)."""
    stmt = (
        select(Booking)
        .options(*_BOOKING_LOADS)
        .order_by(Booking.created_at.desc())
        .limit(limit)
    )
    if user.role.value == "customer":
        stmt = stmt.where(Booking.customer_id == user.id)
    elif user.role.value == "worker":
        profile = db.execute(select(WorkerProfile).where(WorkerProfile.user_id == user.id)).scalar_one_or_none()
        if profile is None:
            return []
        stmt = stmt.where(Booking.worker_id == profile.id)
    else:
        return []
    return [commerce_svc.booking_response(b) for b in db.execute(stmt).scalars().all()]


def _get_accessible_booking(db: Session, booking_id: uuid.UUID, user: User) -> Booking:
    booking = commerce_svc.get_booking_or_404(db, booking_id)
    allowed = booking.customer_id == user.id
    if not allowed and user.role.value == "worker":
        profile = db.execute(select(WorkerProfile).where(WorkerProfile.user_id == user.id)).scalar_one_or_none()
        allowed = profile is not None and profile.id == booking.worker_id
    if not allowed:
        # 404 not 403 — don't leak that the booking exists.
        from fastapi import HTTPException, status
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found")
    return booking


@router.get("/{booking_id}", response_model=BookingResponse)
def get_booking(booking_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return commerce_svc.booking_response(_get_accessible_booking(db, booking_id, user))


@router.patch("/{booking_id}/cancel", response_model=BookingResponse)
def cancel_booking(booking_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    booking = _get_accessible_booking(db, booking_id, user)
    return commerce_svc.booking_response(commerce_svc.transition_booking(db, booking, "cancel", user))


@router.patch("/{booking_id}/accept", response_model=BookingResponse)
def accept_booking(booking_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    booking = _get_accessible_booking(db, booking_id, user)
    return commerce_svc.booking_response(commerce_svc.transition_booking(db, booking, "accept", user))


@router.patch("/{booking_id}/reject", response_model=BookingResponse)
def reject_booking(booking_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    booking = _get_accessible_booking(db, booking_id, user)
    return commerce_svc.booking_response(commerce_svc.transition_booking(db, booking, "reject", user))


@router.patch("/{booking_id}/complete", response_model=BookingResponse)
def complete_booking(booking_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    booking = _get_accessible_booking(db, booking_id, user)
    return commerce_svc.booking_response(commerce_svc.transition_booking(db, booking, "complete", user))


@router.patch("/{booking_id}/payment", response_model=BookingResponse)
def record_payment(booking_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Assigned worker confirms cash/UPI was collected. GalliWork never
    processes money — this only records that the worker was paid."""
    booking = commerce_svc.get_booking_or_404(db, booking_id)
    return commerce_svc.booking_response(commerce_svc.mark_payment_received(db, booking, user))
