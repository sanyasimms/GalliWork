import uuid

from app.models import BookingType


def build_worker_order_message(
    order_id: uuid.UUID,
    booking_type: BookingType,
) -> str:
    if booking_type == BookingType.MICRO_PICKUP:
        description = "pickup"
    elif booking_type == BookingType.SUBSCRIPTION:
        description = "recurring pickup"
    else:
        description = "home visit"
    return (
        f"GalliWork: New {description} order {str(order_id)[:8]} is waiting. "
        "Sign in to review and respond."
    )
