from pydantic import BaseModel
from typing import Optional, List


# ── Auth ──────────────────────────────────────────────────────────────────────

class UserCreate(BaseModel):
    name: str
    email: str
    password: str
    role: str = "member"
    part: str = ""
    phone: str = ""
    joined: str = ""
    linked_member_id: Optional[int] = None


class UserLogin(BaseModel):
    email: str
    password: str


class UserOut(BaseModel):
    id: int
    name: str
    email: str
    role: str
    status: str = "active"

    model_config = {"from_attributes": True}


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ── Members ───────────────────────────────────────────────────────────────────

class MemberBase(BaseModel):
    name: str
    part: str = ""
    role: str = "Member"
    title: str = ""
    phone: str = ""
    email: str = ""
    joined: str = ""
    age: str = ""
    profile_pic: str = ""
    choir_id: str = ""
    hidden_fields: str = ""


class MemberCreate(MemberBase):
    pass


class MemberUpdate(BaseModel):
    name:        Optional[str] = None
    part:        Optional[str] = None
    role:        Optional[str] = None
    title:       Optional[str] = None
    phone:       Optional[str] = None
    email:       Optional[str] = None
    joined:      Optional[str] = None
    age:         Optional[str] = None
    profile_pic: Optional[str] = None
    choir_id:      Optional[str] = None
    hidden_fields: Optional[str] = None


class MemberOut(MemberBase):
    id: int

    model_config = {"from_attributes": True}


class MemberLookup(BaseModel):
    id: int
    name: str
    part: str = ""


class MemberSelfUpdate(BaseModel):
    name:         Optional[str] = None
    phone:        Optional[str] = None
    age:          Optional[str] = None
    part:         Optional[str] = None
    joined:       Optional[str] = None
    hidden_fields: Optional[str] = None

    model_config = {"from_attributes": True}


# ── Songs ─────────────────────────────────────────────────────────────────────

class SongBase(BaseModel):
    title:    str
    category: str = "Worship"
    key:      str = "C"
    audio:    str = ""
    video:    str = ""
    sheet:    str = ""
    notes:    str = ""


class SongCreate(SongBase):
    pass


class SongOut(SongBase):
    id: int

    model_config = {"from_attributes": True}


# ── Rehearsals ────────────────────────────────────────────────────────────────

class RehearsalCreate(BaseModel):
    title: str
    date:  str
    time:  str = ""
    venue: str = ""
    notes: str = ""
    songs: List[int] = []


class AttendanceUpdate(BaseModel):
    attendance: dict  # { "member_id": bool }


class RehearsalOut(BaseModel):
    id:         int
    title:      str
    date:       str
    time:       str
    venue:      str
    notes:      str
    songs:      List[int] = []
    attendance: dict = {}


# ── Quarterly ─────────────────────────────────────────────────────────────────

class QuarterlyAddSong(BaseModel):
    song_id: int


class QuarterlyOut(BaseModel):
    quarter: str
    songs:   List[int]
