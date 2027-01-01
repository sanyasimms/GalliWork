import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.chat import (
    ConversationResponse,
    MessageCreate,
    MessageListResponse,
    MessageResponse,
)
from app.services import chat as chat_svc

router = APIRouter(prefix="/conversations", tags=["chat"])


@router.get("/unread-count")
def unread_count(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return {"unread_count": chat_svc.total_unread(db, user)}


@router.get("", response_model=list[ConversationResponse])
def list_conversations(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return chat_svc.list_conversations(db, user)


@router.get("/{conv_id}", response_model=ConversationResponse)
def get_conversation(conv_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    conv = chat_svc.get_conversation_or_404(db, conv_id, user)
    return chat_svc.conversation_response(db, conv, user)


@router.get("/{conv_id}/messages", response_model=MessageListResponse)
def list_messages(
    conv_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=100),
):
    conv = chat_svc.get_conversation_or_404(db, conv_id, user)
    return chat_svc.list_messages(db, conv, user, page, page_size)


@router.post("/{conv_id}/messages", response_model=MessageResponse, status_code=201)
def send_message(
    conv_id: uuid.UUID,
    payload: MessageCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = chat_svc.get_conversation_or_404(db, conv_id, user)
    msg = chat_svc.send_message(db, conv, user, payload)
    return {
        "id": msg.id,
        "conversation_id": msg.conversation_id,
        "sender_id": msg.sender_id,
        "sender_name": user.full_name,
        "content": msg.content,
        "type": msg.type,
        "read": True,  # sender has implicitly read their own message
        "created_at": msg.created_at,
    }


@router.patch("/{conv_id}/read")
def mark_read(conv_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    conv = chat_svc.get_conversation_or_404(db, conv_id, user)
    marked = chat_svc.mark_read(db, conv, user)
    return {"marked": marked}
