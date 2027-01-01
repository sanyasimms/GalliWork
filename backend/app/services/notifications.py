"""Notification helpers — callers own the transaction.

`notify()` only does db.add(); it commits nothing, so notifications are
created inside the same transaction as the triggering operation and
roll back with it on failure.
"""
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.notification import Notification
from app.models.user import User, UserRole


def notify(
    db: Session,
    user_id: uuid.UUID,
    ntype: str,
    title: str,
    message: str,
    related_entity_type: str | None = None,
    related_entity_id: uuid.UUID | None = None,
) -> Notification:
    n = Notification(
        user_id=user_id,
        type=ntype,
        title=title,
        message=message,
        related_entity_type=related_entity_type,
        related_entity_id=related_entity_id,
    )
    db.add(n)
    return n


def notify_all_admins(
    db: Session,
    ntype: str,
    title: str,
    message: str,
    related_entity_type: str | None = None,
    related_entity_id: uuid.UUID | None = None,
):
    """Fan-out to every active admin account."""
    admins = db.execute(
        select(User.id).where(User.role == UserRole.ADMIN, User.is_active.is_(True))
    ).scalars().all()
    for admin_id in admins:
        notify(db, admin_id, ntype, title, message, related_entity_type, related_entity_id)
