import uuid
from pathlib import Path

from fastapi import APIRouter, UploadFile, File, Depends, HTTPException

from ..security import get_current_user

router = APIRouter(prefix="/uploads", tags=["uploads"])

_UPLOAD_DIR = Path(__file__).parent.parent / "data" / "uploads"
_UPLOAD_DIR.mkdir(exist_ok=True)

_ALLOWED_EXT = {".mp3", ".wav", ".m4a", ".ogg", ".pdf", ".png", ".jpg", ".jpeg"}
_MAX_BYTES   = 20 * 1024 * 1024  # 20 MB


@router.post("/")
async def upload_file(file: UploadFile = File(...), _=Depends(get_current_user)):
    ext = Path(file.filename).suffix.lower()
    if ext not in _ALLOWED_EXT:
        raise HTTPException(400, f"File type '{ext}' not allowed. Allowed: {', '.join(_ALLOWED_EXT)}")

    contents = await file.read()
    if len(contents) > _MAX_BYTES:
        raise HTTPException(413, "File too large (max 20 MB)")

    safe_name = f"{uuid.uuid4().hex}{ext}"
    (_UPLOAD_DIR / safe_name).write_bytes(contents)
    return {"url": f"/uploads/{safe_name}"}
