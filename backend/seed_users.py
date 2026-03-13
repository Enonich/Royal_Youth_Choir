"""
One-time script: seed users from backend/data/user.json into the SQLite database.
Run from the project root:
    python -m backend.seed_users
"""
import json
from pathlib import Path

from .database import engine, SessionLocal, Base
from . import models
from .security import hash_password


def main():
    Base.metadata.create_all(bind=engine)

    seed_file = Path(__file__).parent / "data" / "user.json"
    data = json.loads(seed_file.read_text(encoding="utf-8"))

    db = SessionLocal()
    try:
        for entry in data.get("users", []):
            if db.query(models.User).filter(models.User.email == entry["email"]).first():
                print(f"  SKIP (already exists): {entry['email']}")
                continue
            db.add(models.User(
                name=entry["name"],
                email=entry["email"],
                password_hash=hash_password(entry["password"]),
                role=entry.get("role", "member"),
            ))
            print(f"  ADDED: {entry['email']} ({entry.get('role', 'member')})")
        db.commit()
    finally:
        db.close()


if __name__ == "__main__":
    main()
