from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.security import create_access_token, hash_password, verify_password
from app.db.session import get_db
from app.models.user import User, UserRole
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse
from app.schemas.user import UserResponse
from app.services import notifications as notif_svc

router = APIRouter(prefix="/auth", tags=["auth"])

# Precomputed hash used only for timing-safe login comparisons —
# generated once at import so unknown-user logins cost the same as
# real ones (no account enumeration via response timing).
_DUMMY_HASH = hash_password("timing-dummy-password")


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    # Build conditions explicitly — `User.email == None` would render
    # `email IS NULL` and wrongly match every phone-only account.
    conditions = [User.phone == payload.phone]
    if payload.email:
        conditions.append(User.email == payload.email)
    existing = db.execute(select(User).where(or_(*conditions))).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Phone or email already registered")

    user = User(
        full_name=payload.full_name,
        phone=payload.phone,
        email=payload.email,
        password_hash=hash_password(payload.password),
        role=UserRole(payload.role),
    )
    db.add(user)
    db.flush()
    if user.role == UserRole.WORKER:
        notif_svc.notify_all_admins(
            db, "worker_registered", "New worker registered",
            f"{user.full_name} joined as a worker.",
            related_entity_type="user", related_entity_id=user.id,
        )
    db.commit()
    db.refresh(user)
    return user


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    stmt = select(User).where(
        or_(User.email == payload.identifier, User.phone == payload.identifier)
    )
    user = db.execute(stmt).scalar_one_or_none()
    # Always run a hash verification — unknown users get a dummy compare
    # so response timing doesn't reveal whether the account exists.
    password_ok = verify_password(
        payload.password, user.password_hash if user and user.password_hash else _DUMMY_HASH
    )
    # Same error for unknown user and wrong password — don't leak which.
    if user is None or user.password_hash is None or not password_ok:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is disabled")
    token = create_access_token(str(user.id), extra={"role": user.role.value})
    return TokenResponse(access_token=token, user_id=user.id)


@router.get("/me", response_model=UserResponse)
def me(user: User = Depends(get_current_user)):
    return user
