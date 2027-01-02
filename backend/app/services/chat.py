"""Chat business logic — booking-linked 1:1 conversations.

Participants are always derived server-side: the booking's customer and
the assigned worker's user account. Clients can never pick a sender or
a conversation partner.
"""
import uuid
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.models.chat import Conversation, Message, MessageRead
from app.models.commerce import Booking, BookingStatus
from app.models.user import User
from app.models.worker import WorkerProfile
from app.schemas.chat import MessageCreate
from app.services import notifications as notif_svc

# Terminal booking states → history stays readable, new messages blocked.
READ_ONLY_STATUSES = {BookingStatus.COMPLETED, BookingStatus.REJECTED, BookingStatus.CANCELLED}

PREVIEW_LEN = 100


def _participant_ids(booking: Booking) -> tuple[uuid.UUID, uuid.UUID]:
    """(customer_user_id, worker_user_id) for a booking."""
    return booking.customer_id, booking.worker.user_id


def get_conversation_or_404(db: Session, conv_id: uuid.UUID, user: User) -> Conversation:
    conv = db.execute(
        select(Conversation)
        .options(
            selectinload(Conversation.booking).selectinload(Booking.customer),
            selectinload(Conversation.booking).selectinload(Booking.worker),
            selectinload(Conversation.booking).selectinload(Booking.order),
        )
        .where(Conversation.id == conv_id)
    ).scalar_one_or_none()
    if conv is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")
    customer_id, worker_user_id = _participant_ids(conv.booking)
    if user.id not in (customer_id, worker_user_id):
        # 404, not 403 — don't leak that the conversation exists.
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")
    return conv


def _my_conversation_ids(db: Session, user: User):
    return (
        select(Conversation.id)
        .join(Booking, Conversation.booking_id == Booking.id)
        .outerjoin(WorkerProfile, Booking.worker_id == WorkerProfile.id)
        .where(or_(Booking.customer_id == user.id, WorkerProfile.user_id == user.id))
    )


def _unread_count_for(db: Session, conv_ids, user_id: uuid.UUID) -> int:
    return db.execute(
        select(func.count(Message.id))
        .where(
            Message.conversation_id.in_(conv_ids),
            Message.sender_id != user_id,
            ~Message.reads.any(MessageRead.user_id == user_id),
        )
    ).scalar_one()


def conversation_response(db: Session, conv: Conversation, user: User) -> dict:
    booking = conv.booking
    customer_id, worker_user_id = _participant_ids(booking)
    is_customer = user.id == customer_id
    other_name = booking.worker.display_name if is_customer else booking.customer.full_name
    other_role = "worker" if is_customer else "customer"

    last_msg = db.execute(
        select(Message).where(Message.conversation_id == conv.id).order_by(Message.created_at.desc()).limit(1)
    ).scalar_one_or_none()
    unread = _unread_count_for(db, select(Conversation.id).where(Conversation.id == conv.id), user.id)

    return {
        "id": conv.id,
        "booking_id": booking.id,
        "booking_number": booking.booking_number,
        "booking_status": booking.status,
        "other_name": other_name,
        "other_role": other_role,
        "last_message_at": conv.last_message_at,
        "last_message_preview": (last_msg.content[:PREVIEW_LEN] + "…") if last_msg and len(last_msg.content) > PREVIEW_LEN else (last_msg.content if last_msg else None),
        "unread_count": unread,
        "can_send": booking.status not in READ_ONLY_STATUSES,
        "created_at": conv.created_at,
    }


def list_conversations(db: Session, user: User) -> list[dict]:
    convs = db.execute(
        select(Conversation)
        .join(Booking, Conversation.booking_id == Booking.id)
        .outerjoin(WorkerProfile, Booking.worker_id == WorkerProfile.id)
        .options(
            selectinload(Conversation.booking).selectinload(Booking.customer),
            selectinload(Conversation.booking).selectinload(Booking.worker),
            selectinload(Conversation.booking).selectinload(Booking.order),
        )
        .where(or_(Booking.customer_id == user.id, WorkerProfile.user_id == user.id))
        .order_by(Conversation.last_message_at.desc().nullslast(), Conversation.created_at.desc())
    ).scalars().all()
    return [conversation_response(db, c, user) for c in convs]


def list_messages(db: Session, conv: Conversation, user: User, page: int, page_size: int) -> dict:
    base = select(Message).where(Message.conversation_id == conv.id)
    total = db.execute(select(func.count(Message.id)).where(Message.conversation_id == conv.id)).scalar_one()
    msgs = db.execute(
        base.options(selectinload(Message.sender))
        .order_by(Message.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).scalars().all()

    # Which of these has the current user read?
    read_ids = set(
        db.execute(
            select(MessageRead.message_id).where(
                MessageRead.user_id == user.id,
                MessageRead.message_id.in_([m.id for m in msgs]),
            )
        ).scalars().all()
    )
    items = [
        {
            "id": m.id,
            "conversation_id": m.conversation_id,
            "sender_id": m.sender_id,
            "sender_name": m.sender.full_name,
            "content": m.content,
            "type": m.type,
            "read": m.sender_id == user.id or m.id in read_ids,
            "created_at": m.created_at,
        }
        for m in msgs
    ]
    return {"items": items, "total": total, "page": page, "page_size": page_size}


def send_message(db: Session, conv: Conversation, user: User, data: MessageCreate) -> Message:
    booking = conv.booking
    if booking.status in READ_ONLY_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Conversation is read-only — booking is {booking.status.value}",
        )
    content = data.content.strip()
    if not content:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Message cannot be empty")

    message = Message(conversation_id=conv.id, sender_id=user.id, content=content)
    db.add(message)
    db.flush()

    conv.last_message_at = datetime.now(timezone.utc)

    # Notify the other participant — never the sender.
    customer_id, worker_user_id = _participant_ids(booking)
    recipient_id = worker_user_id if user.id == customer_id else customer_id
    preview = content[:PREVIEW_LEN] + ("…" if len(content) > PREVIEW_LEN else "")
    notif_svc.notify(
        db,
        recipient_id,
        "chat_message",
        f"New message from {user.full_name}",
        f"{booking.booking_number}: {preview}",
        related_entity_type="message",
        related_entity_id=message.id,
    )
    db.commit()
    db.refresh(message)
    return message


def mark_read(db: Session, conv: Conversation, user: User) -> int:
    """Insert read receipts for every incoming message the user hasn't read."""
    unread = db.execute(
        select(Message.id)
        .outerjoin(
            MessageRead,
            (MessageRead.message_id == Message.id) & (MessageRead.user_id == user.id),
        )
        .where(
            Message.conversation_id == conv.id,
            Message.sender_id != user.id,
            MessageRead.id.is_(None),
        )
    ).scalars().all()
    for mid in unread:
        db.add(MessageRead(message_id=mid, user_id=user.id))
    db.commit()
    return len(unread)


def total_unread(db: Session, user: User) -> int:
    return _unread_count_for(db, _my_conversation_ids(db, user), user.id)
