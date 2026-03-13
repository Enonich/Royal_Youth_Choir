from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from .. import models, schemas
from ..security import get_current_user, require_admin

router = APIRouter(prefix="/quarterly", tags=["quarterly"])


def _songs_for(quarter: str, db: Session) -> list[int]:
    return [
        e.song_id
        for e in db.query(models.QuarterlySong).filter(models.QuarterlySong.quarter == quarter).all()
    ]


@router.get("/{quarter}", response_model=schemas.QuarterlyOut)
def get_quarter(quarter: str, db: Session = Depends(get_db), _=Depends(get_current_user)):
    return {"quarter": quarter, "songs": _songs_for(quarter, db)}


@router.post("/{quarter}/songs", response_model=schemas.QuarterlyOut, status_code=201)
def add_song(
    quarter: str,
    body: schemas.QuarterlyAddSong,
    db: Session = Depends(get_db),
    _=Depends(require_admin),
):
    if not db.query(models.Song).filter(models.Song.id == body.song_id).first():
        raise HTTPException(status_code=404, detail="Song not found")

    already = (
        db.query(models.QuarterlySong)
        .filter(models.QuarterlySong.quarter == quarter, models.QuarterlySong.song_id == body.song_id)
        .first()
    )
    if not already:
        db.add(models.QuarterlySong(quarter=quarter, song_id=body.song_id))
        db.commit()

    return {"quarter": quarter, "songs": _songs_for(quarter, db)}


@router.delete("/{quarter}/songs/{song_id}", response_model=schemas.QuarterlyOut)
def remove_song(
    quarter: str,
    song_id: int,
    db: Session = Depends(get_db),
    _=Depends(require_admin),
):
    entry = (
        db.query(models.QuarterlySong)
        .filter(models.QuarterlySong.quarter == quarter, models.QuarterlySong.song_id == song_id)
        .first()
    )
    if entry:
        db.delete(entry)
        db.commit()

    return {"quarter": quarter, "songs": _songs_for(quarter, db)}
