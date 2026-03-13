from sqlalchemy import Column, Integer, String, Boolean, ForeignKey
from sqlalchemy.orm import relationship
from .database import Base


class User(Base):
    """App login accounts (admin / member)."""
    __tablename__ = "users"

    id            = Column(Integer, primary_key=True, index=True)
    name          = Column(String, nullable=False)
    email         = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    role          = Column(String, default="member")   # "admin" | "member"
    status        = Column(String, default="active")   # "active" | "pending" | "rejected"


class Member(Base):
    """Choir member roster."""
    __tablename__ = "members"

    id     = Column(Integer, primary_key=True, index=True)
    name   = Column(String, nullable=False)
    part   = Column(String, default="")        # Soprano | Alto | Tenor | Bass
    role   = Column(String, default="Member")  # Executive | Member
    title  = Column(String, default="")
    phone  = Column(String, default="")
    email  = Column(String, default="")
    joined = Column(String, default="")        # ISO date "YYYY-MM-DD"

    age           = Column(String, default="")
    profile_pic   = Column(String, default="")
    choir_id      = Column(String, default="")
    hidden_fields = Column(String, default="phone,email,age")

    attendance_records = relationship(
        "Attendance", back_populates="member", cascade="all, delete-orphan"
    )


class Song(Base):
    """Song library."""
    __tablename__ = "songs"

    id       = Column(Integer, primary_key=True, index=True)
    title    = Column(String, nullable=False)
    category = Column(String, default="Worship")
    key      = Column(String, default="C")
    audio    = Column(String, default="")
    video    = Column(String, default="")
    sheet    = Column(String, default="")
    notes    = Column(String, default="")

    rehearsal_songs   = relationship("RehearsalSong",  back_populates="song", cascade="all, delete-orphan")
    quarterly_entries = relationship("QuarterlySong",  back_populates="song", cascade="all, delete-orphan")


class Rehearsal(Base):
    """Scheduled rehearsal sessions."""
    __tablename__ = "rehearsals"

    id    = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    date  = Column(String, default="")   # "YYYY-MM-DD"
    time  = Column(String, default="")   # "HH:MM"
    venue = Column(String, default="")
    notes = Column(String, default="")

    songs              = relationship("RehearsalSong", back_populates="rehearsal", cascade="all, delete-orphan")
    attendance_records = relationship("Attendance",    back_populates="rehearsal", cascade="all, delete-orphan")


class RehearsalSong(Base):
    """Many-to-many: rehearsal ↔ song."""
    __tablename__ = "rehearsal_songs"

    rehearsal_id = Column(Integer, ForeignKey("rehearsals.id"), primary_key=True)
    song_id      = Column(Integer, ForeignKey("songs.id"),      primary_key=True)

    rehearsal = relationship("Rehearsal", back_populates="songs")
    song      = relationship("Song",      back_populates="rehearsal_songs")


class Attendance(Base):
    """Attendance record per rehearsal + member."""
    __tablename__ = "attendance"

    rehearsal_id = Column(Integer, ForeignKey("rehearsals.id"), primary_key=True)
    member_id    = Column(Integer, ForeignKey("members.id"),    primary_key=True)
    present      = Column(Boolean, default=False)

    rehearsal = relationship("Rehearsal", back_populates="attendance_records")
    member    = relationship("Member",    back_populates="attendance_records")


class QuarterlySong(Base):
    """Songs assigned to a quarter (e.g. "Q2-2025")."""
    __tablename__ = "quarterly_songs"

    id      = Column(Integer, primary_key=True, index=True)
    quarter = Column(String, nullable=False, index=True)
    song_id = Column(Integer, ForeignKey("songs.id"), nullable=False)

    song = relationship("Song", back_populates="quarterly_entries")
