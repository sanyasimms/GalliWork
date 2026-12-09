import enum
from datetime import datetime, time, timezone
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.database import DatabaseConnection, get_db
from app.models import Subscription, SubscriptionStatus, UserRole, WorkerCategory
from app.repositories.subscriptions import (
    create_subscription,
    get_subscription,
    list_subscriptions_for_user,
    update_subscription,
)
from app.repositories.workers import get_worker_profile
from app.routers.auth import AuthenticatedSession, get_authenticated_session
from app.services.subscriptions import (
    SUBSCRIPTION_TIMEZONE,
    first_run_at,
    next_future_run_at,
)

router = APIRouter(prefix="/api/subscriptions", tags=["subscriptions"])
SUBSCRIPTION_CATEGORIES = {WorkerCategory.IRONING, WorkerCategory.TAILOR}


class SubscriptionAction(str, enum.Enum):
    PAUSE = "PAUSE"
    RESUME = "RESUME"
    SKIP_NEXT = "SKIP_NEXT"
    CANCEL = "CANCEL"


class CreateSubscriptionRequest(BaseModel):
    worker_id: UUID
    frequency_days: Literal[2, 3, 7]
    preferred_slot: time
    estimated_items: int = Field(ge=1, le=500)


class ToggleSubscriptionRequest(BaseModel):
    action: SubscriptionAction


class SubscriptionResponse(BaseModel):
    id: UUID
    customer_id: UUID
    customer_name: str
    worker_id: UUID
    worker_name: str
    worker_category: WorkerCategory
    frequency_days: int
    preferred_slot: str
    timezone: str
    estimated_items: int
    status: SubscriptionStatus
    skip_next_cycle: bool
    next_run_at: datetime
    created_at: datetime
    updated_at: datetime


def to_subscription_response(subscription: Subscription) -> SubscriptionResponse:
    return SubscriptionResponse(
        id=subscription.id,
        customer_id=subscription.customer_id,
        customer_name=subscription.customer_name,
        worker_id=subscription.worker_id,
        worker_name=subscription.worker_name,
        worker_category=subscription.worker_category,
        frequency_days=subscription.frequency_days,
        preferred_slot=subscription.preferred_slot,
        timezone=SUBSCRIPTION_TIMEZONE.key,
        estimated_items=subscription.estimated_items,
        status=subscription.status,
        skip_next_cycle=subscription.skip_next_cycle,
        next_run_at=subscription.next_run_at,
        created_at=subscription.created_at,
        updated_at=subscription.updated_at,
    )


@router.post(
    "",
    response_model=SubscriptionResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_customer_subscription(
    request: CreateSubscriptionRequest,
    session: AuthenticatedSession = Depends(get_authenticated_session),
    connection: DatabaseConnection = Depends(get_db),
) -> SubscriptionResponse:
    if session.user.role != UserRole.CUSTOMER:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="A customer account is required to create a subscription.",
        )
    if request.preferred_slot.tzinfo is not None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Preferred slot must be a local time without a timezone.",
        )
    if request.preferred_slot.second or request.preferred_slot.microsecond:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Preferred slot must use hour and minute precision.",
        )

    profile = get_worker_profile(connection, request.worker_id)
    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Worker profile not found.",
        )
    if profile.category not in SUBSCRIPTION_CATEGORIES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Recurring plans are currently available for ironing and tailoring.",
        )
    if not profile.is_available:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This worker is not currently available.",
        )

    subscription = create_subscription(
        connection,
        customer_id=session.user.id,
        worker_id=profile.user_id,
        frequency_days=request.frequency_days,
        preferred_slot=request.preferred_slot.strftime("%H:%M"),
        estimated_items=request.estimated_items,
        next_run_at=first_run_at(request.preferred_slot),
    )
    return to_subscription_response(subscription)


@router.get("", response_model=list[SubscriptionResponse])
def get_my_subscriptions(
    session: AuthenticatedSession = Depends(get_authenticated_session),
    connection: DatabaseConnection = Depends(get_db),
) -> list[SubscriptionResponse]:
    subscriptions = list_subscriptions_for_user(
        connection,
        user_id=session.user.id,
        role=session.user.role,
    )
    return [
        to_subscription_response(subscription)
        for subscription in subscriptions
    ]


@router.patch("/{subscription_id}/toggle", response_model=SubscriptionResponse)
def change_my_subscription(
    subscription_id: UUID,
    request: ToggleSubscriptionRequest,
    session: AuthenticatedSession = Depends(get_authenticated_session),
    connection: DatabaseConnection = Depends(get_db),
) -> SubscriptionResponse:
    if session.user.role != UserRole.CUSTOMER:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the customer who owns a subscription can change it.",
        )
    subscription = get_subscription(connection, subscription_id)
    if subscription is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Subscription not found.",
        )
    if subscription.customer_id != session.user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only change your own subscriptions.",
        )

    current_status = subscription.status
    next_status = current_status
    skip_next_cycle = subscription.skip_next_cycle
    next_run_at = subscription.next_run_at
    if request.action == SubscriptionAction.PAUSE:
        if current_status != SubscriptionStatus.ACTIVE:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Only active subscriptions can be paused.",
            )
        next_status = SubscriptionStatus.PAUSED
    elif request.action == SubscriptionAction.RESUME:
        if current_status != SubscriptionStatus.PAUSED:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Only paused subscriptions can be resumed.",
            )
        next_status = SubscriptionStatus.ACTIVE
        now = datetime.now(timezone.utc)
        if next_run_at <= now:
            next_run_at = next_future_run_at(
                next_run_at,
                frequency_days=subscription.frequency_days,
                now=now,
            )
    elif request.action == SubscriptionAction.SKIP_NEXT:
        if current_status != SubscriptionStatus.ACTIVE:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Only active subscriptions can skip a cycle.",
            )
        skip_next_cycle = True
    elif request.action == SubscriptionAction.CANCEL:
        if current_status == SubscriptionStatus.CANCELLED:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Subscription is already cancelled.",
            )
        next_status = SubscriptionStatus.CANCELLED
        skip_next_cycle = False

    updated = update_subscription(
        connection,
        subscription_id=subscription.id,
        current_status=subscription.status,
        current_skip_next_cycle=subscription.skip_next_cycle,
        status=next_status,
        skip_next_cycle=skip_next_cycle,
        next_run_at=next_run_at,
    )
    if updated is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Subscription changed before this update could be applied.",
        )
    return to_subscription_response(updated)
