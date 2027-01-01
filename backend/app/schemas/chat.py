import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field

from app.models.commerce import BookingStatus


class MessageCreate(BaseModel):
    content: str = Field(min_length=1, max_length=2000)


class MessageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    conversation_id: uuid.UUID
    sender_id: uuid.UUID
    sender_name: str
    content: str
    type: str
    # Whether the *requesting* user has read it — computed per request.
    read: bool
    created_at: datetime


class MessageListResponse(BaseModel):
    items: list[MessageResponse]
    total: int
    page: int
    page_size: int


class ConversationResponse(BaseModel):
    id: uuid.UUID
    booking_id: uuid.UUID
    booking_number: str
    booking_status: BookingStatus
    # The other participant from the current user's perspective.
    other_name: str
    other_role: str
    last_message_at: datetime | None
    last_message_preview: str | None
    unread_count: int
    can_send: bool
    created_at: datetime
