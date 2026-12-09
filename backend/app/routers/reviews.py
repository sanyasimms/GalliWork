from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field

from app.database import DatabaseConnection, get_db
from app.models import OrderStatus, Review, UserRole
from app.repositories.orders import get_order
from app.repositories.reviews import (
    WorkerReviewStats,
    create_review,
    get_worker_review_stats,
    list_worker_reviews,
)
from app.repositories.users import get_user_by_id
from app.repositories.workers import get_worker_profile
from app.routers.auth import AuthenticatedSession, get_authenticated_session

router = APIRouter(tags=["reviews"])


class CreateReviewRequest(BaseModel):
    job_order_id: UUID
    rating: int = Field(ge=1, le=5)
    comment: str | None = Field(default=None, max_length=1000)
    is_neighbor_vouch: bool = False


class ReviewResponse(BaseModel):
    id: UUID
    customer_name: str
    rating: int
    comment: str | None
    is_neighbor_vouch: bool
    created_at: datetime


class WorkerReviewsResponse(BaseModel):
    rating_average: float
    rating_count: int
    vouch_count: int
    reviews: list[ReviewResponse]


def to_review_response(review: Review) -> ReviewResponse:
    return ReviewResponse(
        id=review.id,
        customer_name=review.customer_name,
        rating=review.rating,
        comment=review.comment,
        is_neighbor_vouch=review.is_neighbor_vouch,
        created_at=review.created_at,
    )


def to_stats_response(
    stats: WorkerReviewStats,
    reviews: list[Review],
) -> WorkerReviewsResponse:
    return WorkerReviewsResponse(
        rating_average=stats.rating_average,
        rating_count=stats.rating_count,
        vouch_count=stats.vouch_count,
        reviews=[to_review_response(review) for review in reviews],
    )


@router.post(
    "/api/reviews",
    response_model=ReviewResponse,
    status_code=status.HTTP_201_CREATED,
)
def submit_review(
    request: CreateReviewRequest,
    session: AuthenticatedSession = Depends(get_authenticated_session),
    connection: DatabaseConnection = Depends(get_db),
) -> ReviewResponse:
    if session.user.role != UserRole.CUSTOMER:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="A customer account is required to submit a review.",
        )
    order = get_order(connection, request.job_order_id)
    if order is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found.",
        )
    if order.customer_id != session.user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only review your own orders.",
        )
    if order.status != OrderStatus.COMPLETED:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only completed orders can be reviewed.",
        )

    if request.is_neighbor_vouch:
        worker = get_user_by_id(connection, order.worker_id)
        customer_locality = session.user.locality
        worker_locality = worker.locality if worker is not None else None
        if not customer_locality or not worker_locality:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Set both account localities before adding a neighbor vouch.",
            )
        if customer_locality.strip().casefold() != worker_locality.strip().casefold():
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Neighbor vouches are limited to customers in the worker's locality.",
            )

    review = create_review(
        connection,
        job_order_id=order.id,
        customer_id=session.user.id,
        worker_id=order.worker_id,
        rating=request.rating,
        comment=request.comment,
        is_neighbor_vouch=request.is_neighbor_vouch,
    )
    if review is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This order has already been reviewed.",
        )
    return to_review_response(review)


@router.get(
    "/api/workers/{worker_id}/reviews",
    response_model=WorkerReviewsResponse,
)
def get_worker_reviews(
    worker_id: UUID,
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    _: AuthenticatedSession = Depends(get_authenticated_session),
    connection: DatabaseConnection = Depends(get_db),
) -> WorkerReviewsResponse:
    if get_worker_profile(connection, worker_id) is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Worker profile not found.",
        )
    stats = get_worker_review_stats(connection, worker_id)
    reviews = list_worker_reviews(
        connection,
        worker_id=worker_id,
        limit=limit,
        offset=offset,
    )
    return to_stats_response(stats, reviews)
