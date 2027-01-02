"""Cart, checkout and booking business logic.

Checkout is one DB transaction: validate everything, snapshot prices,
group by worker, create Order + Bookings + BookingItems, consume cart
items — any failure rolls back the whole thing.
"""
import uuid
from datetime import datetime, timezone
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.models.catalog import Service, WorkerService
from app.models.chat import Conversation
from app.models.commerce import (
    Booking,
    BookingItem,
    BookingStatus,
    Cart,
    CartItem,
    Order,
    PaymentStatus,
    Review,
)
from app.models.location import CustomerAddress
from app.models.user import User
from app.models.worker import VerificationStatus, WorkerProfile
from app.services import notifications as notif_svc
from app.schemas.commerce import (
    BookingItemResponse,
    BookingResponse,
    CartItemCreate,
    CartItemResponse,
    CartItemUpdate,
    CheckoutRequest,
)
from app.services.helpers import clean_update_data

# ---------- cart ----------

def get_or_create_cart(db: Session, user: User) -> Cart:
    cart = db.execute(select(Cart).where(Cart.user_id == user.id)).scalar_one_or_none()
    if cart is None:
        cart = Cart(user_id=user.id)
        db.add(cart)
        db.commit()
        db.refresh(cart)
    return cart


def enrich_item(db: Session, item: CartItem) -> CartItemResponse:
    ws = item.worker_service
    service = ws.service
    worker = ws.worker
    line_total = (ws.price * item.quantity).quantize(Decimal("0.01"))
    return CartItemResponse(
        id=item.id,
        worker_service_id=ws.id,
        quantity=item.quantity,
        details=item.details,
        unit_price=ws.price,
        line_total=line_total,
        pricing_type=ws.pricing_type,
        service_id=service.id,
        service_name=service.name,
        worker_id=worker.id,
        worker_name=worker.display_name,
        is_available=ws.is_available and service.is_active,
    )


def cart_response(db: Session, cart: Cart) -> dict:
    # Eager-load the chain once instead of lazy-loading per item (N+1).
    items = db.execute(
        select(CartItem)
        .options(
            selectinload(CartItem.worker_service).selectinload(WorkerService.service),
            selectinload(CartItem.worker_service).selectinload(WorkerService.worker),
        )
        .where(CartItem.cart_id == cart.id)
        .order_by(CartItem.created_at)
    ).scalars().all()
    enriched = [enrich_item(db, i) for i in items]
    return {
        "id": cart.id,
        "items": enriched,
        "total": sum((i.line_total for i in enriched), Decimal("0.00")),
        "item_count": sum(i.quantity for i in items),
    }


def _get_valid_worker_service(db: Session, ws_id: uuid.UUID) -> tuple[WorkerService, WorkerProfile, Service]:
    row = db.execute(
        select(WorkerService, WorkerProfile, Service, User)
        .join(WorkerProfile, WorkerService.worker_id == WorkerProfile.id)
        .join(Service, WorkerService.service_id == Service.id)
        .join(User, WorkerProfile.user_id == User.id)
        .where(WorkerService.id == ws_id)
    ).first()
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Service offering not found")
    ws, profile, service, user = row
    if (
        not ws.is_available
        or not service.is_active
        or profile.verification_status != VerificationStatus.VERIFIED
        or not user.is_active
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This service is no longer available for booking",
        )
    return ws, profile, service


def add_cart_item(db: Session, cart: Cart, data: CartItemCreate) -> CartItem:
    _get_valid_worker_service(db, data.worker_service_id)
    existing = db.execute(
        select(CartItem).where(
            CartItem.cart_id == cart.id, CartItem.worker_service_id == data.worker_service_id
        )
    ).scalar_one_or_none()
    if existing is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Item already in cart")
    item = CartItem(cart_id=cart.id, **data.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


def get_cart_item_or_404(db: Session, cart: Cart, item_id: uuid.UUID) -> CartItem:
    item = db.execute(
        select(CartItem).where(CartItem.id == item_id, CartItem.cart_id == cart.id)
    ).scalar_one_or_none()
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cart item not found")
    return item


def update_cart_item(db: Session, item: CartItem, data: CartItemUpdate) -> CartItem:
    for field, value in clean_update_data(CartItem, data.model_dump(exclude_unset=True)).items():
        setattr(item, field, value)
    db.commit()
    db.refresh(item)
    return item


def delete_cart_item(db: Session, item: CartItem):
    db.delete(item)
    db.commit()


def clear_cart(db: Session, cart: Cart):
    for item in list(cart.items):
        db.delete(item)
    db.commit()


# ---------- checkout ----------

def _order_number() -> str:
    return f"ORD-{uuid.uuid4().hex[:8].upper()}"


def _booking_number() -> str:
    return f"BK-{uuid.uuid4().hex[:8].upper()}"


def checkout(db: Session, user: User, data: CheckoutRequest) -> Order:
    # Idempotent retry: same key returns the original order.
    if data.idempotency_key:
        existing = db.execute(select(Order).where(Order.idempotency_key == data.idempotency_key)).scalar_one_or_none()
        if existing is not None:
            return existing

    cart = get_or_create_cart(db, user)
    wanted = set(data.cart_item_ids)
    items = [i for i in cart.items if i.id in wanted]
    if len(items) != len(wanted):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Some cart items were not found")

    # Address must belong to this customer.
    address = None
    if data.address_id:
        address = db.execute(
            select(CustomerAddress).where(
                CustomerAddress.id == data.address_id, CustomerAddress.user_id == user.id
            )
        ).scalar_one_or_none()
        if address is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Address not found")

    if data.scheduled_for:
        # Naive datetimes are treated as UTC — comparing them against an
        # aware "now" would otherwise raise TypeError (a 500).
        sf = data.scheduled_for if data.scheduled_for.tzinfo else data.scheduled_for.replace(tzinfo=timezone.utc)
        if sf <= datetime.now(timezone.utc):
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Scheduled time must be in the future")

    # Re-validate every item against live DB state and group by worker.
    # Keep (item, worker_service, service) tuples so snapshots use the
    # exact rows validated above — no re-fetch, no drift.
    by_worker: dict[uuid.UUID, list[tuple[CartItem, WorkerService, Service]]] = {}
    total = Decimal("0.00")
    for item in items:
        ws, profile, service = _get_valid_worker_service(db, item.worker_service_id)
        line = (ws.price * item.quantity).quantize(Decimal("0.01"))
        total += line
        by_worker.setdefault(profile.id, []).append((item, ws, service))

    address_text = _format_address(address) if address else None

    order = Order(
        order_number=_order_number(),
        customer_id=user.id,
        address_id=address.id if address else None,
        instructions=data.instructions,
        payment_method=data.payment_method,
        payment_status=PaymentStatus.PENDING,
        total_amount=total,
        idempotency_key=data.idempotency_key,
    )
    db.add(order)
    db.flush()

    for worker_id, worker_items in by_worker.items():
        booking = Booking(
            booking_number=_booking_number(),
            order_id=order.id,
            customer_id=user.id,
            worker_id=worker_id,
            status=BookingStatus.PENDING,
            booking_type=data.booking_type,
            scheduled_for=data.scheduled_for,
            service_address=address_text,
            instructions=data.instructions,
            payment_method=data.payment_method,
            payment_status=PaymentStatus.PENDING,
            total_amount=sum(
                (ws.price * item.quantity).quantize(Decimal("0.01"))
                for item, ws, _svc in worker_items
            ),
        )
        db.add(booking)
        db.flush()
        # One conversation per booking, created in the same transaction.
        db.add(Conversation(booking_id=booking.id))
        # Each assigned worker gets their own booking notification.
        notif_svc.notify(
            db,
            db.get(WorkerProfile, worker_id).user_id,
            "booking_created",
            "New booking request",
            f"{booking.booking_number} · {len(worker_items)} service(s) · total Rs {booking.total_amount}",
            related_entity_type="booking",
            related_entity_id=booking.id,
        )
        for item, ws, service in worker_items:
            db.add(
                BookingItem(
                    booking_id=booking.id,
                    worker_service_id=ws.id,
                    service_name=service.name,
                    price=ws.price,
                    pricing_type=ws.pricing_type,
                    quantity=item.quantity,
                    details=item.details,
                )
            )
            # Consume each checked-out cart item.
            db.delete(item)

    # One order-level notification for the customer (not one per worker —
    # avoids noise on multi-worker checkouts).
    notif_svc.notify(
        db,
        user.id,
        "booking_created",
        "Order placed",
        f"{order.order_number} · {len(by_worker)} worker booking(s) · total Rs {order.total_amount}",
        related_entity_type="order",
        related_entity_id=order.id,
    )

    try:
        db.commit()
    except IntegrityError:
        # Order/booking number collision — roll everything back and ask
        # the client to retry rather than risk a partial order.
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Checkout conflict — please retry"
        )
    db.refresh(order)
    return order


def _format_address(addr: CustomerAddress) -> str:
    parts = [
        addr.house_flat_room, addr.building, addr.floor, addr.street,
        addr.locality, addr.landmark, addr.city, addr.state, addr.pincode,
    ]
    return ", ".join(p for p in parts if p)


# ---------- booking responses ----------

def booking_item_response(item: BookingItem) -> BookingItemResponse:
    return BookingItemResponse(
        id=item.id,
        service_name=item.service_name,
        price=item.price,
        pricing_type=item.pricing_type,
        quantity=item.quantity,
        details=item.details,
        line_total=(item.price * item.quantity).quantize(Decimal("0.01")),
    )


def booking_response(booking: Booking) -> BookingResponse:
    return BookingResponse(
        id=booking.id,
        booking_number=booking.booking_number,
        order_id=booking.order_id,
        order_number=booking.order.order_number,
        customer_id=booking.customer_id,
        customer_name=booking.customer.full_name,
        worker_id=booking.worker_id,
        worker_name=booking.worker.display_name,
        status=booking.status,
        booking_type=booking.booking_type,
        scheduled_for=booking.scheduled_for,
        service_address=booking.service_address,
        instructions=booking.instructions,
        payment_method=booking.payment_method,
        payment_status=booking.payment_status,
        total_amount=booking.total_amount,
        items=[booking_item_response(i) for i in booking.items],
        created_at=booking.created_at,
    )


def get_order_or_404(db: Session, order_id: uuid.UUID) -> Order:
    order = db.execute(
        select(Order)
        .options(
            selectinload(Order.bookings).selectinload(Booking.items),
            selectinload(Order.bookings).selectinload(Booking.customer),
            selectinload(Order.bookings).selectinload(Booking.worker),
            selectinload(Order.bookings).selectinload(Booking.order),
        )
        .where(Order.id == order_id)
    ).scalar_one_or_none()
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    return order


def order_response(order: Order) -> dict:
    return {
        "id": order.id,
        "order_number": order.order_number,
        "customer_id": order.customer_id,
        "address_id": order.address_id,
        "instructions": order.instructions,
        "payment_method": order.payment_method,
        "payment_status": order.payment_status,
        "status": order.status,
        "total_amount": order.total_amount,
        "bookings": [booking_response(b) for b in order.bookings],
        "created_at": order.created_at,
    }


# ---------- booking lifecycle ----------

# pending → accepted | rejected | cancelled
# accepted → completed
# rejected / cancelled / completed → terminal
ALLOWED = {
    (BookingStatus.PENDING, "accept"): BookingStatus.ACCEPTED,
    (BookingStatus.PENDING, "reject"): BookingStatus.REJECTED,
    (BookingStatus.PENDING, "cancel"): BookingStatus.CANCELLED,
    (BookingStatus.ACCEPTED, "complete"): BookingStatus.COMPLETED,
}


def mark_payment_received(db: Session, booking: Booking, actor: User):
    """Assigned worker confirms they collected payment directly (cash/UPI).
    Only the booking's worker may mark it — never the customer, never admin."""
    profile = db.execute(select(WorkerProfile).where(WorkerProfile.user_id == actor.id)).scalar_one_or_none()
    if profile is None or profile.id != booking.worker_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found")
    if booking.status == BookingStatus.CANCELLED or booking.status == BookingStatus.REJECTED:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=f"Cannot record payment on a {booking.status.value} booking")
    if booking.payment_status == PaymentStatus.PAID:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Payment already recorded")
    booking.payment_status = PaymentStatus.PAID
    booking.updated_at = datetime.now(timezone.utc)
    notif_svc.notify(
        db,
        booking.customer_id,
        "payment_received",
        "Payment received",
        f"{booking.booking_number} · {booking.worker.display_name} confirmed {booking.payment_method.value} payment of Rs {booking.total_amount}",
        related_entity_type="booking",
        related_entity_id=booking.id,
    )
    db.commit()
    db.refresh(booking)
    return booking


def get_booking_or_404(db: Session, booking_id: uuid.UUID) -> Booking:
    booking = db.execute(
        select(Booking)
        .options(selectinload(Booking.items), selectinload(Booking.order), selectinload(Booking.customer), selectinload(Booking.worker))
        .where(Booking.id == booking_id)
    ).scalar_one_or_none()
    if booking is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found")
    return booking


def transition_booking(db: Session, booking: Booking, action: str, actor: User):
    key = (booking.status, action)
    if key not in ALLOWED:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Cannot {action} a {booking.status.value} booking",
        )
    if action == "cancel":
        if booking.customer_id != actor.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the customer can cancel")
    else:
        # Worker actions — actor must own the assigned worker profile.
        profile = db.execute(select(WorkerProfile).where(WorkerProfile.user_id == actor.id)).scalar_one_or_none()
        if profile is None or profile.id != booking.worker_id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found")
    booking.status = ALLOWED[key]
    booking.updated_at = datetime.now(timezone.utc)

    # Notify the counterparty — same transaction, rolls back together.
    worker_name = booking.worker.display_name
    if action in ("accept", "reject", "complete"):
        titles = {"accept": "Booking accepted", "reject": "Booking rejected", "complete": "Booking completed"}
        notif_svc.notify(
            db,
            booking.customer_id,
            f"booking_{'accepted' if action == 'accept' else 'rejected' if action == 'reject' else 'completed'}",
            titles[action],
            f"{booking.booking_number} · {worker_name}",
            related_entity_type="booking",
            related_entity_id=booking.id,
        )
    elif action == "cancel":
        notif_svc.notify(
            db,
            booking.worker.user_id,
            "booking_cancelled",
            "Booking cancelled by customer",
            f"{booking.booking_number} · {booking.customer.full_name}",
            related_entity_type="booking",
            related_entity_id=booking.id,
        )

    db.commit()
    db.refresh(booking)
    return booking


# ---------- reviews ----------

def create_review(db: Session, customer: User, data) -> Review:
    booking = get_booking_or_404(db, data.booking_id)
    if booking.customer_id != customer.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found")
    if booking.status != BookingStatus.COMPLETED:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Only completed bookings can be reviewed")
    existing = db.execute(select(Review).where(Review.booking_id == booking.id)).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This booking already has a review")
    review = Review(
        booking_id=booking.id,
        customer_id=customer.id,
        worker_id=booking.worker_id,
        rating=data.rating,
        comment=data.comment,
    )
    db.add(review)
    db.flush()  # make the new review visible to the aggregate below
    # Recompute the worker's public rating aggregate.
    profile = db.get(WorkerProfile, booking.worker_id)
    rows = db.execute(
        select(func.avg(Review.rating), func.count(Review.id)).where(Review.worker_id == booking.worker_id)
    ).one()
    profile.average_rating = Decimal(str(round(float(rows[0] or 0), 2)))
    profile.total_reviews = int(rows[1] or 0)
    notif_svc.notify(
        db,
        profile.user_id,
        "review_received",
        "New review",
        f"{customer.full_name} rated you {data.rating}/5",
        related_entity_type="booking",
        related_entity_id=booking.id,
    )
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This booking already has a review")
    db.refresh(review)
    return review


def list_worker_reviews(db: Session, worker_profile_id: uuid.UUID, page: int, page_size: int) -> dict:
    stmt = (
        select(Review)
        .where(Review.worker_id == worker_profile_id)
        .order_by(Review.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    rows = db.execute(stmt).scalars().all()
    total = db.execute(select(func.count(Review.id)).where(Review.worker_id == worker_profile_id)).scalar_one()
    return {"items": rows, "total": total, "page": page, "page_size": page_size}


def review_response(review: Review) -> dict:
    return {
        "id": review.id,
        "booking_id": review.booking_id,
        "customer_id": review.customer_id,
        "customer_name": review.customer.full_name if review.customer else "Customer",
        "worker_id": review.worker_id,
        "rating": review.rating,
        "comment": review.comment,
        "created_at": review.created_at.isoformat() if review.created_at else None,
    }
