"""Admin-only endpoints: worker verification, user management, booking
oversight and dashboard stats. All routes require role=admin."""
import uuid
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import require_role
from app.db.session import get_db
from app.models.commerce import Booking, BookingStatus, Order
from app.models.user import User, UserRole
from app.models.worker import VerificationStatus, WorkerProfile

router = APIRouter(prefix="/admin", tags=["admin"])
admin_only = require_role("admin")


# ---------- schemas ----------

class RejectBody(BaseModel):
    reason: str = Field(min_length=3, max_length=500)


class AdminWorkerOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    display_name: str
    business_name: str | None
    bio: str | None
    experience: str | None
    verification_status: str
    rejection_reason: str | None
    average_rating: float
    total_reviews: int
    user_name: str
    user_phone: str
    user_email: str | None
    created_at: str

    model_config = {"from_attributes": True}


class AdminUserOut(BaseModel):
    id: uuid.UUID
    full_name: str
    email: str | None
    phone: str
    role: str
    is_active: bool
    is_verified: bool
    created_at: str

    model_config = {"from_attributes": True}


class AdminBookingOut(BaseModel):
    id: uuid.UUID
    booking_number: str
    order_number: str
    status: str
    booking_type: str
    scheduled_for: str | None
    service_address: str | None
    payment_method: str
    payment_status: str
    total_amount: float
    customer_name: str
    worker_name: str
    items: list[dict]
    created_at: str


class AdminStatsOut(BaseModel):
    total_users: int
    total_customers: int
    total_workers: int
    pending_workers: int
    verified_workers: int
    rejected_workers: int
    total_bookings: int
    bookings_by_status: dict[str, int]


def _worker_out(w: WorkerProfile, u: User) -> dict:
    return {
        "id": w.id, "user_id": w.user_id, "display_name": w.display_name,
        "business_name": w.business_name, "bio": w.bio, "experience": w.experience,
        "verification_status": w.verification_status.value,
        "rejection_reason": w.rejection_reason,
        "average_rating": float(w.average_rating), "total_reviews": w.total_reviews,
        "user_name": u.full_name, "user_phone": u.phone, "user_email": u.email,
        "created_at": w.created_at.isoformat() if w.created_at else None,
    }


def _get_worker_or_404(db: Session, worker_id: uuid.UUID) -> WorkerProfile:
    w = db.get(WorkerProfile, worker_id)
    if not w:
        raise HTTPException(status_code=404, detail="Worker profile not found")
    return w


# ---------- worker verification ----------

@router.get("/workers", response_model=list[AdminWorkerOut])
def list_workers(
    vstatus: str | None = Query(default=None),
    q: str | None = Query(default=None, max_length=100),
    db: Session = Depends(get_db),
    admin=Depends(admin_only),
):
    stmt = select(WorkerProfile).join(User, WorkerProfile.user_id == User.id)
    if vstatus:
        try:
            stmt = stmt.where(WorkerProfile.verification_status == VerificationStatus(vstatus))
        except ValueError:
            raise HTTPException(status_code=422, detail="Invalid verification status")
    if q:
        like = f"%{q}%"
        stmt = stmt.where(or_(WorkerProfile.display_name.ilike(like), WorkerProfile.business_name.ilike(like), User.full_name.ilike(like)))
    rows = db.execute(stmt.order_by(WorkerProfile.created_at.desc()).limit(200)).scalars().all()
    users = {u.id: u for u in db.query(User).filter(User.id.in_([w.user_id for w in rows])).all()} if rows else {}
    return [_worker_out(w, users[w.user_id]) for w in rows]


@router.get("/workers/{worker_id}", response_model=AdminWorkerOut)
def get_worker(worker_id: uuid.UUID, db: Session = Depends(get_db), admin=Depends(admin_only)):
    w = _get_worker_or_404(db, worker_id)
    u = db.get(User, w.user_id)
    return _worker_out(w, u)


@router.post("/workers/{worker_id}/approve", response_model=AdminWorkerOut)
def approve_worker(worker_id: uuid.UUID, db: Session = Depends(get_db), admin=Depends(admin_only)):
    w = _get_worker_or_404(db, worker_id)
    w.verification_status = VerificationStatus.VERIFIED
    w.rejection_reason = None
    db.commit()
    u = db.get(User, w.user_id)
    return _worker_out(w, u)


@router.post("/workers/{worker_id}/reject", response_model=AdminWorkerOut)
def reject_worker(worker_id: uuid.UUID, payload: RejectBody, db: Session = Depends(get_db), admin=Depends(admin_only)):
    w = _get_worker_or_404(db, worker_id)
    w.verification_status = VerificationStatus.REJECTED
    w.rejection_reason = payload.reason
    db.commit()
    u = db.get(User, w.user_id)
    return _worker_out(w, u)


# ---------- users ----------

@router.get("/users", response_model=list[AdminUserOut])
def list_users(
    role: str | None = Query(default=None),
    q: str | None = Query(default=None, max_length=100),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
    admin=Depends(admin_only),
):
    stmt = select(User)
    if role:
        try:
            stmt = stmt.where(User.role == UserRole(role))
        except ValueError:
            raise HTTPException(status_code=422, detail="Invalid role")
    if q:
        like = f"%{q}%"
        stmt = stmt.where(or_(User.full_name.ilike(like), User.phone.ilike(like), User.email.ilike(like)))
    rows = db.execute(stmt.order_by(User.created_at.desc()).offset((page - 1) * page_size).limit(page_size)).scalars().all()
    return [{
        "id": u.id, "full_name": u.full_name, "email": u.email, "phone": u.phone,
        "role": u.role.value, "is_active": u.is_active, "is_verified": u.is_verified,
        "created_at": u.created_at.isoformat() if u.created_at else None,
    } for u in rows]


@router.patch("/users/{user_id}/active", response_model=AdminUserOut)
def set_user_active(user_id: uuid.UUID, active: bool = Query(...), db: Session = Depends(get_db), admin=Depends(admin_only)):
    u = db.get(User, user_id)
    if not u:
        raise HTTPException(status_code=404, detail="User not found")
    if u.id == admin.id:
        raise HTTPException(status_code=400, detail="Cannot deactivate your own admin account")
    u.is_active = active
    db.commit()
    return {"id": u.id, "full_name": u.full_name, "email": u.email, "phone": u.phone,
            "role": u.role.value, "is_active": u.is_active, "is_verified": u.is_verified,
            "created_at": u.created_at.isoformat() if u.created_at else None}


# ---------- bookings ----------

@router.get("/bookings", response_model=list[AdminBookingOut])
def list_bookings(
    status_filter: str | None = Query(default=None, alias="status"),
    q: str | None = Query(default=None, max_length=100),
    db: Session = Depends(get_db),
    admin=Depends(admin_only),
):
    stmt = (
        select(Booking, Order)
        .join(Order, Booking.order_id == Order.id)
        .order_by(Booking.created_at.desc())
        .limit(200)
    )
    if status_filter:
        try:
            stmt = stmt.where(Booking.status == BookingStatus(status_filter))
        except ValueError:
            raise HTTPException(status_code=422, detail="Invalid booking status")
    rows = db.execute(stmt).all()
    # Resolve names in two queries instead of per-row (avoid N+1).
    cust_ids = {b.customer_id for b, _ in rows}
    work_ids = {b.worker_id for b, _ in rows}
    profiles = {p.id: p for p in db.query(WorkerProfile).filter(WorkerProfile.id.in_(work_ids)).all()} if work_ids else {}
    cust_users = {u.id: u for u in db.query(User).filter(User.id.in_(cust_ids)).all()} if cust_ids else {}
    worker_users = {u.id: u for u in db.query(User).filter(User.id.in_([p.user_id for p in profiles.values()])).all()} if profiles else {}
    out = []
    for b, o in rows:
        prof = profiles.get(b.worker_id)
        wname = (worker_users.get(prof.user_id).full_name if prof and prof.user_id in worker_users else None) or (prof.display_name if prof else "Worker")
        cname = cust_users.get(b.customer_id).full_name if b.customer_id in cust_users else "Customer"
        items = [{"service_name": i.service_name, "price": float(i.price), "pricing_type": i.pricing_type, "quantity": i.quantity, "line_total": float(i.price) * i.quantity} for i in b.items]
        out.append({
            "id": b.id, "booking_number": b.booking_number, "order_number": o.order_number,
            "status": b.status.value, "booking_type": b.booking_type.value,
            "scheduled_for": b.scheduled_for.isoformat() if b.scheduled_for else None,
            "service_address": b.service_address,
            "payment_method": b.payment_method.value, "payment_status": b.payment_status.value,
            "total_amount": float(b.total_amount),
            "customer_name": cname, "worker_name": wname, "items": items,
            "created_at": b.created_at.isoformat() if b.created_at else None,
        })
    if q:
        ql = q.lower()
        out = [x for x in out if ql in (x["customer_name"] + x["worker_name"] + x["booking_number"] + x["order_number"]).lower()]
    return out


# ---------- dashboard stats ----------

@router.get("/stats", response_model=AdminStatsOut)
def stats(db: Session = Depends(get_db), admin=Depends(admin_only)):
    users_by_role = dict(db.execute(select(User.role, func.count()).group_by(User.role)).all())
    customers = int(users_by_role.get(UserRole.CUSTOMER, 0))
    workers_n = int(users_by_role.get(UserRole.WORKER, 0))
    total_users = int(db.execute(select(func.count()).select_from(User)).scalar_one())
    vs = dict(db.execute(select(WorkerProfile.verification_status, func.count()).group_by(WorkerProfile.verification_status)).all())
    bs = dict(db.execute(select(Booking.status, func.count()).group_by(Booking.status)).all())
    return {
        "total_users": total_users,
        "total_customers": customers,
        "total_workers": workers_n,
        "pending_workers": int(vs.get(VerificationStatus.PENDING, 0)),
        "verified_workers": int(vs.get(VerificationStatus.VERIFIED, 0)),
        "rejected_workers": int(vs.get(VerificationStatus.REJECTED, 0)),
        "total_bookings": int(db.execute(select(func.count()).select_from(Booking)).scalar_one()),
        "bookings_by_status": {k.value: int(v) for k, v in bs.items()},
    }
