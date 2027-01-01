import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.notification import Notification
from app.models.user import User
from app.schemas.notification import NotificationListResponse, NotificationResponse

router = APIRouter(prefix="/notifications", tags=["notifications"])


def _get_own(db: Session, user: User, notif_id: uuid.UUID) -> Notification:
    n = db.execute(
        select(Notification).where(Notification.id == notif_id, Notification.user_id == user.id)
    ).scalar_one_or_none()
    if n is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found")
    return n


@router.get("", response_model=NotificationListResponse)
def list_notifications(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    unread_only: bool = Query(default=False),
    ntype: str | None = Query(default=None, max_length=40),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=50),
):
    base = select(Notification).where(Notification.user_id == user.id)
    count_base = select(func.count(Notification.id)).where(Notification.user_id == user.id)
    if unread_only:
        base = base.where(Notification.is_read.is_(False))
        count_base = count_base.where(Notification.is_read.is_(False))
    if ntype:
        base = base.where(Notification.type == ntype)
        count_base = count_base.where(Notification.type == ntype)

    total = db.execute(count_base).scalar_one()
    unread = db.execute(
        select(func.count(Notification.id)).where(
            Notification.user_id == user.id, Notification.is_read.is_(False)
        )
    ).scalar_one()
    items = db.execute(
        base.order_by(Notification.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).scalars().all()
    return NotificationListResponse(
        items=items, total=total, unread_count=unread, page=page, page_size=page_size
    )


@router.get("/unread-count")
def unread_count(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    count = db.execute(
        select(func.count(Notification.id)).where(
            Notification.user_id == user.id, Notification.is_read.is_(False)
        )
    ).scalar_one()
    return {"unread_count": count}


@router.get("/{notif_id}", response_model=NotificationResponse)
def get_notification(notif_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _get_own(db, user, notif_id)


@router.patch("/{notif_id}/read", response_model=NotificationResponse)
def mark_read(notif_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    n = _get_own(db, user, notif_id)
    n.is_read = True
    db.commit()
    db.refresh(n)
    return n


@router.patch("/read-all")
def mark_all_read(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    from sqlalchemy import update
    result = db.execute(
        update(Notification)
        .where(Notification.user_id == user.id, Notification.is_read.is_(False))
        .values(is_read=True)
    )
    db.commit()
    return {"marked": result.rowcount}


@router.delete("/{notif_id}", status_code=204)
def delete_notification(notif_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    n = _get_own(db, user, notif_id)
    db.delete(n)
    db.commit()


@router.delete("", status_code=204)
def clear_all(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    from sqlalchemy import delete
    db.execute(delete(Notification).where(Notification.user_id == user.id))
    db.commit()
