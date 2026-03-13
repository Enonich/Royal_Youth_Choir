from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from typing import List
from pathlib import Path

from ..database import get_db
from .. import models, schemas
from ..security import get_current_user, require_admin

router = APIRouter(prefix="/members", tags=["members"])

_PROFILE_PICS = Path(__file__).parent.parent / "data" / "profile_pics"


@router.get("/lookup", response_model=List[schemas.MemberLookup])
def lookup_members(q: str = "", db: Session = Depends(get_db)):
    """Public name search — no auth required. Returns id, name, part only."""
    if len(q) < 2:
        return []
    return (
        db.query(models.Member)
        .filter(models.Member.name.ilike(f"%{q}%"))
        .limit(10)
        .all()
    )


@router.post("/{member_id}/photo")
async def upload_member_photo(
    member_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    m = db.query(models.Member).filter(models.Member.id == member_id).first()
    if not m:
        raise HTTPException(status_code=404, detail="Member not found")
    if current_user.role != "admin" and current_user.email != m.email:
        raise HTTPException(status_code=403, detail="Not authorized to update this photo")

    ext = Path(file.filename).suffix.lower()
    if ext not in {".jpg", ".jpeg", ".png", ".webp"}:
        raise HTTPException(status_code=400, detail="Only jpg, png, webp images allowed")
    contents = await file.read()
    if len(contents) > 5 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File too large (max 5 MB)")

    _PROFILE_PICS.mkdir(exist_ok=True)
    filename = f"{member_id}{ext}"
    (_PROFILE_PICS / filename).write_bytes(contents)
    m.profile_pic = f"/profile_pics/{filename}"
    db.commit()
    return {"profile_pic": m.profile_pic}


@router.get("/", response_model=List[schemas.MemberOut])
def list_members(db: Session = Depends(get_db), _=Depends(get_current_user)):
    return db.query(models.Member).all()


@router.post("/bulk")
def bulk_create_members(
    body: List[schemas.MemberCreate],
    db: Session = Depends(get_db),
    _=Depends(require_admin),
):
    """Import multiple members from a parsed CSV payload.
    Skips rows whose name already exists (case-insensitive).
    Returns { created: [...], skipped: N }.
    """
    existing_names = {
        m.name.strip().lower() for m in db.query(models.Member).all()
    }
    created = []
    skipped = 0
    for row in body:
        if row.name.strip().lower() in existing_names:
            skipped += 1
            continue
        row_data = row.model_dump()
        row_data.pop('choir_id', None)
        member = models.Member(**row_data)
        db.add(member)
        db.flush()          # get the auto-generated id
        member.choir_id = f"ryc{member.id}"
        db.refresh(member)
        created.append(member)
        existing_names.add(row.name.strip().lower())
    db.commit()
    return {"created": [schemas.MemberOut.model_validate(m) for m in created], "skipped": skipped}


@router.post("/", response_model=schemas.MemberOut, status_code=201)
def create_member(body: schemas.MemberCreate, db: Session = Depends(get_db), _=Depends(require_admin)):
    data = body.model_dump()
    data.pop('choir_id', None)  # always auto-generated
    member = models.Member(**data)
    db.add(member)
    db.flush()
    member.choir_id = f"ryc{member.id}"
    db.commit()
    db.refresh(member)
    return member


@router.get("/{member_id}", response_model=schemas.MemberOut)
def get_member(member_id: int, db: Session = Depends(get_db), _=Depends(get_current_user)):
    m = db.query(models.Member).filter(models.Member.id == member_id).first()
    if not m:
        raise HTTPException(status_code=404, detail="Member not found")
    return m


@router.put("/{member_id}/self", response_model=schemas.MemberOut)
def update_member_self(
    member_id: int,
    body: schemas.MemberSelfUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    m = db.query(models.Member).filter(models.Member.id == member_id).first()
    if not m:
        raise HTTPException(status_code=404, detail="Member not found")
    if current_user.role != "admin" and current_user.email != m.email:
        raise HTTPException(status_code=403, detail="Not authorized")
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(m, field, value)
    db.commit()
    db.refresh(m)
    return m


@router.put("/{member_id}", response_model=schemas.MemberOut)
def update_member(
    member_id: int,
    body: schemas.MemberUpdate,
    db: Session = Depends(get_db),
    _=Depends(require_admin),
):
    m = db.query(models.Member).filter(models.Member.id == member_id).first()
    if not m:
        raise HTTPException(status_code=404, detail="Member not found")
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(m, field, value)
    db.commit()
    db.refresh(m)
    return m


@router.delete("/{member_id}", status_code=204)
def delete_member(member_id: int, db: Session = Depends(get_db), _=Depends(require_admin)):
    m = db.query(models.Member).filter(models.Member.id == member_id).first()
    if not m:
        raise HTTPException(status_code=404, detail="Member not found")
    db.delete(m)
    db.commit()
