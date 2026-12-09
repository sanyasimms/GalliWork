import sqlite3
from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field, HttpUrl

from app.database import get_db
from app.models import (
    BookingType,
    JobOrder,
    OrderStatus,
    UserRole,
    WorkerCategory,
)
from app.repositories.orders import (
    create_order,
    get_order,
    list_orders_for_user,
    update_order_status,
)
from app.repositories.workers import get_worker_profile
from app.routers.auth import AuthenticatedSession, get_authenticated_session

router = APIRouter(prefix="/api/orders", tags=["orders"])

MICRO_PICKUP_CATEGORIES = {WorkerCategory.IRONING, WorkerCategory.TAILOR}


class CreateOrderRequest(BaseModel):
    worker_id: UUID
    booking_type: BookingType
    item_count: int | None = Field(default=None, ge=1, le=500)
    notes: str | None = Field(default=None, max_length=500)
    attachment_url: HttpUrl | None = None
    scheduled_for: datetime | None = None


class UpdateOrderStatusRequest(BaseModel):
    status: OrderStatus


class OrderResponse(BaseModel):
    id: UUID
    customer_id: UUID
    customer_name: str
    worker_id: UUID
    worker_name: str
    booking_type: BookingType
    item_count: int | None
    notes: str | None
    attachment_url: str | None
    total_amount: float
    status: OrderStatus
    scheduled_for: datetime | None
    created_at: datetime
    updated_at: datetime


def to_order_response(order: JobOrder) -> OrderResponse:
    return OrderResponse(
        id=order.id,
        customer_id=order.customer_id,
        customer_name=order.customer_name,
        worker_id=order.worker_id,
        worker_name=order.worker_name,
        booking_type=order.booking_type,
        item_count=order.item_count,
        notes=order.notes,
        attachment_url=order.attachment_url,
        total_amount=order.total_amount,
        status=order.status,
        scheduled_for=order.scheduled_for,
        created_at=order.created_at,
        updated_at=order.updated_at,
    )


def validate_booking_request(
    *,
    booking_type: BookingType,
    category: WorkerCategory,
    item_count: int | None,
    scheduled_for: datetime | None,
    attachment_url: HttpUrl | None,
) -> None:
    if booking_type == BookingType.MICRO_PICKUP:
        if category not in MICRO_PICKUP_CATEGORIES:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Micro-pickups are available for ironing and tailoring workers.",
            )
        if item_count is None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Item count is required for a micro-pickup.",
            )
        if scheduled_for is not None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Micro-pickups cannot include a scheduled visit time.",
            )
    else:
        if category in MICRO_PICKUP_CATEGORIES:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Scheduled visits are for home-service workers.",
            )
        if item_count is not None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Item count is only supported for micro-pickups.",
            )
        if scheduled_for is None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="A scheduled visit requires a date and time.",
            )
        if scheduled_for.tzinfo is None or scheduled_for.utcoffset() is None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Scheduled visit time must include a timezone.",
            )
        if scheduled_for <= datetime.now(timezone.utc):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Scheduled visit time must be in the future.",
            )
    if attachment_url is not None and booking_type != BookingType.MICRO_PICKUP:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Attachments are currently supported for micro-pickups only.",
        )


@router.post(
    "",
    response_model=OrderResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_customer_order(
    request: CreateOrderRequest,
    session: AuthenticatedSession = Depends(get_authenticated_session),
    connection: sqlite3.Connection = Depends(get_db),
) -> OrderResponse:
    if session.user.role != UserRole.CUSTOMER:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="A customer account is required to create an order.",
        )
    profile = get_worker_profile(connection, request.worker_id)
    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Worker profile not found.",
        )
    if not profile.is_available:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This worker is not currently available.",
        )
    validate_booking_request(
        booking_type=request.booking_type,
        category=profile.category,
        item_count=request.item_count,
        scheduled_for=request.scheduled_for,
        attachment_url=request.attachment_url,
    )
    total_amount = round(profile.base_rate * (request.item_count or 1), 2)
    order = create_order(
        connection,
        customer_id=session.user.id,
        worker_id=profile.user_id,
        booking_type=request.booking_type,
        item_count=request.item_count,
        notes=request.notes,
        attachment_url=(
            str(request.attachment_url) if request.attachment_url is not None else None
        ),
        total_amount=total_amount,
        scheduled_for=(
            request.scheduled_for.astimezone(timezone.utc)
            if request.scheduled_for is not None
            else None
        ),
    )
    return to_order_response(order)


@router.get("", response_model=list[OrderResponse])
def get_my_orders(
    session: AuthenticatedSession = Depends(get_authenticated_session),
    connection: sqlite3.Connection = Depends(get_db),
) -> list[OrderResponse]:
    orders = list_orders_for_user(
        connection,
        user_id=session.user.id,
        role=session.user.role,
    )
    return [to_order_response(order) for order in orders]


@router.patch("/{order_id}/status", response_model=OrderResponse)
def update_my_order_status(
    order_id: UUID,
    request: UpdateOrderStatusRequest,
    session: AuthenticatedSession = Depends(get_authenticated_session),
    connection: sqlite3.Connection = Depends(get_db),
) -> OrderResponse:
    order = get_order(connection, order_id)
    if order is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found.",
        )

    if session.user.role == UserRole.CUSTOMER:
        if order.customer_id != session.user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only update your own orders.",
            )
        allowed_transitions = {
            OrderStatus.PENDING: {OrderStatus.CANCELLED},
            OrderStatus.ACCEPTED: {OrderStatus.CANCELLED},
        }
    else:
        if order.worker_id != session.user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only update orders assigned to you.",
            )
        allowed_transitions = {
            OrderStatus.PENDING: {OrderStatus.ACCEPTED, OrderStatus.CANCELLED},
            OrderStatus.ACCEPTED: {
                OrderStatus.PICKED_UP
                if order.booking_type == BookingType.MICRO_PICKUP
                else OrderStatus.COMPLETED,
                OrderStatus.CANCELLED,
            },
            OrderStatus.PICKED_UP: {OrderStatus.COMPLETED},
        }

    if request.status not in allowed_transitions.get(order.status, set()):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Order cannot transition from {order.status.value} to {request.status.value}.",
        )
    if not update_order_status(
        connection,
        order_id=order.id,
        current_status=order.status,
        new_status=request.status,
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Order status changed before this update could be applied.",
        )
    updated_order = get_order(connection, order.id)
    if updated_order is None:
        raise RuntimeError("Updated order could not be loaded.")
    return to_order_response(updated_order)
