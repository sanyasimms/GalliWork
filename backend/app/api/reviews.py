"""Reviews: customers review completed bookings; workers/public read them."""
import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.commerce import Review
from app.models.user import User
from app.models.worker import WorkerProfile
from app.schemas.commerce import ReviewCreate, ReviewResponse
from app.services import commerce as commerce_svc

router = APIRouter(prefix="/reviews", tags=["reviews"])


@router.post("", response_model=ReviewResponse, status_code=201)
def create_review(payload: ReviewCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Customer reviews their own completed booking — one review per booking."""
    review = commerce_svc.create_review(db, user, payload)
    db.refresh(review, ["customer"])
    return commerce_svc.review_response(review)


@router.get("/worker/{worker_id}", response_model=dict)
def worker_reviews(
    worker_id: uuid.UUID,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=50),
    db: Session = Depends(get_db),
):
    """Public: reviews for a worker profile (only meaningful for verified workers,
    but listing is harmless — profile id is already public via discovery)."""
    result = commerce_svc.list_worker_reviews(db, worker_id, page, page_size)
    return {
        "items": [commerce_svc.review_response(r) for r in result["items"]],
        "total": result["total"],
        "page": result["page"],
        "page_size": result["page_size"],
    }


@router.get("/mine", response_model=dict)
def my_reviews(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Worker: reviews received on their profile."""
    profile = db.execute(select(WorkerProfile).where(WorkerProfile.user_id == user.id)).scalar_one_or_none()
    if profile is None:
        return {"items": [], "total": 0}
    result = commerce_svc.list_worker_reviews(db, profile.id, 1, 100)
    return {
        "items": [commerce_svc.review_response(r) for r in result["items"]],
        "total": result["total"],
    }
