from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from ..database import get_db
from .. import models, schemas
from ..security import get_current_user, require_admin

router = APIRouter(prefix="/rehearsals", tags=["rehearsals"])


def _out(r: models.Rehearsal) -> dict:
    """Serialize a Rehearsal ORM object to the expected response shape."""
    return {
        "id":         r.id,
        "title":      r.title,
        "date":       r.date,
        "time":       r.time,
        "venue":      r.venue,
        "notes":      r.notes,
        "songs":      [rs.song_id for rs in r.songs],
        "attendance": {str(a.member_id): a.present for a in r.attendance_records},
    }


@router.get("/", response_model=List[schemas.RehearsalOut])
def list_rehearsals(db: Session = Depends(get_db), _=Depends(get_current_user)):
    return [_out(r) for r in db.query(models.Rehearsal).all()]


@router.get("/{rehearsal_id}", response_model=schemas.RehearsalOut)
def get_rehearsal(rehearsal_id: int, db: Session = Depends(get_db), _=Depends(get_current_user)):
    r = db.query(models.Rehearsal).filter(models.Rehearsal.id == rehearsal_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Rehearsal not found")
    return _out(r)


@router.post("/", response_model=schemas.RehearsalOut, status_code=201)
def create_rehearsal(
    body: schemas.RehearsalCreate,
    db: Session = Depends(get_db),
    _=Depends(require_admin),
):
    r = models.Rehearsal(
        title=body.title, date=body.date, time=body.time,
        venue=body.venue, notes=body.notes,
    )
    db.add(r)
    db.flush()  # get r.id before committing

    for song_id in body.songs:
        if db.query(models.Song).filter(models.Song.id == song_id).first():
            db.add(models.RehearsalSong(rehearsal_id=r.id, song_id=song_id))

    db.commit()
    db.refresh(r)
    return _out(r)


@router.put("/{rehearsal_id}/attendance", response_model=schemas.RehearsalOut)
def update_attendance(
    rehearsal_id: int,
    body: schemas.AttendanceUpdate,
    db: Session = Depends(get_db),
    _=Depends(get_current_user),  # any authenticated user can mark attendance
):
    r = db.query(models.Rehearsal).filter(models.Rehearsal.id == rehearsal_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Rehearsal not found")

    # Replace all attendance records for this rehearsal
    db.query(models.Attendance).filter(models.Attendance.rehearsal_id == rehearsal_id).delete()
    for member_id_str, present in body.attendance.items():
        mid = int(member_id_str)
        if db.query(models.Member).filter(models.Member.id == mid).first():
            db.add(models.Attendance(rehearsal_id=rehearsal_id, member_id=mid, present=bool(present)))

    db.commit()
    db.refresh(r)
    return _out(r)


@router.delete("/{rehearsal_id}", status_code=204)
def delete_rehearsal(rehearsal_id: int, db: Session = Depends(get_db), _=Depends(require_admin)):
    r = db.query(models.Rehearsal).filter(models.Rehearsal.id == rehearsal_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Rehearsal not found")
    db.delete(r)
    db.commit()
