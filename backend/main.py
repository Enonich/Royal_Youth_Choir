"""
Ahenema Kokoben Royal Choir API — FastAPI entry point.

Run from the project root:
    uvicorn backend.main:app --reload

The SQLite database (Royal_YC.db) is created automatically on first start.
Set CHOIR_SECRET_KEY in the environment before deploying to production.
"""
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqladmin import Admin, ModelView
from sqladmin.authentication import AuthenticationBackend

from .database import engine, Base
from .models import User, Member, Song, Rehearsal, Attendance, QuarterlySong
from .routers import auth, members, songs, rehearsals, quarterly, uploads
from .security import SECRET_KEY, verify_password, create_access_token
from jose import JWTError, jwt
from datetime import datetime, timezone


# ── SQLAdmin authentication (admin-role users only) ──────────────────────────
class AdminAuth(AuthenticationBackend):
    async def login(self, request: Request) -> bool:
        form = await request.form()
        email, password = form.get("username"), form.get("password")
        # Validate credentials against the users table
        from .database import SessionLocal
        from . import models as m
        db = SessionLocal()
        try:
            user = db.query(m.User).filter(m.User.email == email).first()
            if not user or user.role != "admin" or not verify_password(password, user.password_hash):
                return False
            token = create_access_token(user.email, user.role)
            request.session.update({"token": token})
            return True
        finally:
            db.close()

    async def logout(self, request: Request) -> bool:
        request.session.clear()
        return True

    async def authenticate(self, request: Request) -> bool:
        token = request.session.get("token")
        if not token:
            return False
        try:
            payload = jwt.decode(token, SECRET_KEY, algorithms=["HS256"])
            return payload.get("role") == "admin" and datetime.fromtimestamp(
                payload["exp"], tz=timezone.utc
            ) > datetime.now(timezone.utc)
        except JWTError:
            return False


# ── SQLAdmin model views ──────────────────────────────────────────────────────
class UserAdmin(ModelView, model=User):
    name, name_plural  = "User", "Users"
    icon               = "fa-solid fa-user-shield"
    column_list        = [User.id, User.name, User.email, User.role]
    column_searchable_list = [User.name, User.email]
    column_sortable_list   = [User.id, User.name, User.email, User.role]
    can_delete         = True
    # Never expose the password hash in list/detail views
    column_details_exclude_list = [User.password_hash]
    form_excluded_columns       = [User.password_hash]


class MemberAdmin(ModelView, model=Member):
    name, name_plural  = "Member", "Members"
    icon               = "fa-solid fa-users"
    column_list        = [Member.id, Member.choir_id, Member.name, Member.part, Member.role, Member.title, Member.phone, Member.email, Member.joined]
    column_searchable_list = [Member.name, Member.email, Member.phone, Member.choir_id]
    column_sortable_list   = [Member.id, Member.choir_id, Member.name, Member.part, Member.role]
    can_create = can_edit = can_delete = True


class SongAdmin(ModelView, model=Song):
    name, name_plural  = "Song", "Songs"
    icon               = "fa-solid fa-music"
    column_list        = [Song.id, Song.title, Song.category, Song.key, Song.notes]
    column_searchable_list = [Song.title, Song.category]
    column_sortable_list   = [Song.id, Song.title, Song.category, Song.key]
    can_create = can_edit = can_delete = True


class RehearsalAdmin(ModelView, model=Rehearsal):
    name, name_plural  = "Rehearsal", "Rehearsals"
    icon               = "fa-solid fa-calendar-days"
    column_list        = [Rehearsal.id, Rehearsal.title, Rehearsal.date, Rehearsal.time, Rehearsal.venue]
    column_searchable_list = [Rehearsal.title, Rehearsal.venue]
    column_sortable_list   = [Rehearsal.id, Rehearsal.title, Rehearsal.date]
    can_create = can_edit = can_delete = True


class AttendanceAdmin(ModelView, model=Attendance):
    name, name_plural  = "Attendance", "Attendance"
    icon               = "fa-solid fa-clipboard-check"
    column_list        = [Attendance.rehearsal_id, Attendance.member_id, Attendance.present]
    column_sortable_list = [Attendance.rehearsal_id, Attendance.member_id, Attendance.present]
    can_create = can_edit = can_delete = True


class QuarterlyAdmin(ModelView, model=QuarterlySong):
    name, name_plural  = "Quarterly Song", "Quarterly Songs"
    icon               = "fa-solid fa-layer-group"
    column_list        = [QuarterlySong.id, QuarterlySong.quarter, QuarterlySong.song_id]
    column_searchable_list = [QuarterlySong.quarter]
    column_sortable_list   = [QuarterlySong.id, QuarterlySong.quarter]
    can_create = can_edit = can_delete = True


def _seed_users_from_json():
    """Seed users from backend/data/user.json on first startup."""
    import json
    from pathlib import Path
    from .database import SessionLocal
    from . import models as m
    from .security import hash_password

    seed_file = Path(__file__).parent / "data" / "user.json"
    if not seed_file.exists():
        return
    data = json.loads(seed_file.read_text(encoding="utf-8"))
    db = SessionLocal()
    try:
        for entry in data.get("users", []):
            if db.query(m.User).filter(m.User.email == entry["email"]).first():
                continue  # already exists, skip
            db.add(m.User(
                name=entry["name"],
                email=entry["email"],
                password_hash=hash_password(entry["password"]),
                role=entry.get("role", "member"),
            ))
        db.commit()
    finally:
        db.close()


from pathlib import Path
from sqlalchemy import text as _sa_text

_PROFILE_PICS_DIR = Path(__file__).parent / "data" / "profile_pics"


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    _PROFILE_PICS_DIR.mkdir(exist_ok=True)
    # Add new columns that may not exist in older databases
    with engine.connect() as conn:
        for stmt in [
            "ALTER TABLE members ADD COLUMN age TEXT DEFAULT ''",
            "ALTER TABLE members ADD COLUMN profile_pic TEXT DEFAULT ''",
            "ALTER TABLE members ADD COLUMN choir_id TEXT DEFAULT ''",
            "ALTER TABLE members ADD COLUMN hidden_fields TEXT DEFAULT 'phone,email,age'",
        ]:
            try:
                conn.execute(_sa_text(stmt))
                conn.commit()
            except Exception:
                pass  # column already exists
    _seed_users_from_json()
    from .database import SessionLocal
    from . import models as _m
    _db = SessionLocal()
    try:
        # Back-fill choir_id for members that pre-date the feature
        for member in _db.query(_m.Member).filter(_m.Member.choir_id == "").all():
            member.choir_id = f"ryc{member.id}"
        # Clear the old default hidden_fields so nothing is hidden unless the user chose it
        for member in _db.query(_m.Member).filter(_m.Member.hidden_fields == "phone,email,age").all():
            member.hidden_fields = ""
        _db.commit()
    finally:
        _db.close()
    yield


app = FastAPI(
    title="Ahenema Kokoben Royal Choir API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount SQLAdmin — uses a signed session cookie (SECRET_KEY)
admin = Admin(
    app,
    engine,
    authentication_backend=AdminAuth(secret_key=SECRET_KEY),
    title="Ahenema Kokoben Royal Admin",
    base_url="/db-admin",
)
admin.add_view(UserAdmin)
admin.add_view(MemberAdmin)
admin.add_view(SongAdmin)
admin.add_view(RehearsalAdmin)
admin.add_view(AttendanceAdmin)
admin.add_view(QuarterlyAdmin)

# ── Routers ───────────────────────────────────────────────────────────────────
app.include_router(auth.router)
app.include_router(members.router)
app.include_router(songs.router)
app.include_router(rehearsals.router)
app.include_router(quarterly.router)
app.include_router(uploads.router)


@app.get("/health", tags=["health"])
def health():
    return {"status": "ok", "app": "Ahenema Kokoben Royal Choir API"}


# ── Serve frontend static files ───────────────────────────────────────────────
# Static assets (js, css, images) served under /static.
# Root / and /auth are handled as explicit routes so the catch-all mount
# doesn't block /db-admin or /docs.
# Frontend lives at <project_root>/frontend/
_frontend_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend"))

if os.path.isfile(os.path.join(_frontend_dir, "index.html")):
    # Serve uploaded files before the frontend catch-all
    _uploads_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "data", "uploads"))
    os.makedirs(_uploads_dir, exist_ok=True)
    app.mount("/uploads", StaticFiles(directory=_uploads_dir), name="uploads")

    # Serve profile pictures
    _profile_pics_dir = str(_PROFILE_PICS_DIR)
    os.makedirs(_profile_pics_dir, exist_ok=True)
    app.mount("/profile_pics", StaticFiles(directory=_profile_pics_dir), name="profile_pics")

    # Mount at root so relative asset paths (styles.css, app.js, …) resolve correctly.
    # All API routes are registered above, so they take priority over this catch-all.
    app.mount("/", StaticFiles(directory=_frontend_dir, html=True), name="frontend")
