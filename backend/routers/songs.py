from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from ..database import get_db
from .. import models, schemas
from ..security import get_current_user, require_admin

router = APIRouter(prefix="/songs", tags=["songs"])


@router.get("/", response_model=List[schemas.SongOut])
def list_songs(db: Session = Depends(get_db), _=Depends(get_current_user)):
    return db.query(models.Song).all()


@router.post("/", response_model=schemas.SongOut, status_code=201)
def create_song(body: schemas.SongCreate, db: Session = Depends(get_db), _=Depends(require_admin)):
    song = models.Song(**body.model_dump())
    db.add(song)
    db.commit()
    db.refresh(song)
    return song


@router.get("/{song_id}", response_model=schemas.SongOut)
def get_song(song_id: int, db: Session = Depends(get_db), _=Depends(get_current_user)):
    song = db.query(models.Song).filter(models.Song.id == song_id).first()
    if not song:
        raise HTTPException(status_code=404, detail="Song not found")
    return song


@router.delete("/{song_id}", status_code=204)
def delete_song(song_id: int, db: Session = Depends(get_db), _=Depends(require_admin)):
    song = db.query(models.Song).filter(models.Song.id == song_id).first()
    if not song:
        raise HTTPException(status_code=404, detail="Song not found")
    db.delete(song)
    db.commit()
