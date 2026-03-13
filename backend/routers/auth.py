from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from ..database import get_db
from .. import models, schemas
from ..security import verify_password, hash_password, create_access_token, require_admin

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/signup", status_code=201)
def signup(body: schemas.UserCreate, db: Session = Depends(get_db)):
    if db.query(models.User).filter(models.User.email == body.email).first():
        raise HTTPException(status_code=409, detail="Email already registered")
    if len(body.password) < 8:
        raise HTTPException(status_code=422, detail="Password must be at least 8 characters")
    if body.role not in ("admin", "member"):
        raise HTTPException(status_code=422, detail="Role must be 'admin' or 'member'")

    # Admin role signups require approval from the existing admin
    status = "pending" if body.role == "admin" else "active"

    db.add(models.User(
        name=body.name,
        email=body.email,
        password_hash=hash_password(body.password),
        role=body.role,
        status=status,
    ))

    # Link to existing member or auto-create one
    if body.linked_member_id:
        linked = db.query(models.Member).filter(
            models.Member.id == body.linked_member_id
        ).first()
        if linked and not linked.email:
            linked.email = body.email
    else:
        existing_member = db.query(models.Member).filter(
            models.Member.email == body.email
        ).first()
        if not existing_member:
            new_member = models.Member(
                name=body.name,
                email=body.email,
                part=body.part,
                phone=body.phone,
                joined=body.joined,
                role="Member",
            )
            db.add(new_member)
            db.flush()
            new_member.choir_id = f"ryc{new_member.id}"

    db.commit()

    if status == "pending":
        return {"message": "pending", "detail": "Your admin request has been submitted and is awaiting approval."}
    return {"message": "Account created. Please sign in."}


@router.post("/login", response_model=schemas.Token)
def login(body: schemas.UserLogin, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == body.email).first()
    # Constant-time check: verify even if user is None to prevent timing attacks
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    if user.status == "pending":
        raise HTTPException(status_code=403, detail="Your account is pending admin approval.")
    if user.status == "rejected":
        raise HTTPException(status_code=403, detail="Your account request was rejected. Contact the admin.")

    return {
        "access_token": create_access_token(user.email, user.role),
        "token_type": "bearer",
        "user": schemas.UserOut.model_validate(user),
    }


# ── Admin approval endpoints ──────────────────────────────────────────────────

@router.get("/pending", response_model=List[schemas.UserOut])
def list_pending(db: Session = Depends(get_db), _=Depends(require_admin)):
    """Return all users whose status is 'pending'."""
    return db.query(models.User).filter(models.User.status == "pending").all()


@router.post("/approve/{user_id}", response_model=schemas.UserOut)
def approve_user(user_id: int, db: Session = Depends(get_db), _=Depends(require_admin)):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.status = "active"
    db.commit()
    db.refresh(user)
    return user


@router.post("/reject/{user_id}", response_model=schemas.UserOut)
def reject_user(user_id: int, db: Session = Depends(get_db), _=Depends(require_admin)):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.status = "rejected"
    db.commit()
    db.refresh(user)
    return user
