"""Generic file upload + serve via Emergent object storage."""
from fastapi import APIRouter, UploadFile, File, HTTPException, Depends, Query
from fastapi.responses import Response
from core import db, get_current_user, put_object, get_object, new_id, now_iso, APP_NAME

router = APIRouter(prefix="/files", tags=["files"])

MAX_BYTES = 25 * 1024 * 1024


@router.post("/upload")
async def upload(file: UploadFile = File(...), user: dict = Depends(get_current_user)):
    data = await file.read()
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "File too large (max 25MB)")
    ext = (file.filename.rsplit(".", 1)[-1] if "." in file.filename else "bin").lower()
    path = f"{APP_NAME}/uploads/{user['user_id']}/{new_id()}.{ext}"
    result = put_object(path, data, file.content_type or "application/octet-stream")
    file_id = new_id()
    await db.files.insert_one({
        "id": file_id,
        "user_id": user["user_id"],
        "storage_path": result["path"],
        "original_filename": file.filename,
        "content_type": file.content_type,
        "size": result["size"],
        "is_deleted": False,
        "created_at": now_iso(),
    })
    return {"id": file_id, "path": result["path"], "size": result["size"]}


@router.get("/{file_id}/download")
async def download(file_id: str, user: dict = Depends(get_current_user)):
    rec = await db.files.find_one({"id": file_id, "is_deleted": False}, {"_id": 0})
    if not rec:
        raise HTTPException(404, "File not found")
    # access control: owner or admin
    if rec["user_id"] != user["user_id"] and user.get("role") not in ("super_admin", "admin"):
        raise HTTPException(403, "Forbidden")
    data, ct = get_object(rec["storage_path"])
    return Response(content=data, media_type=rec.get("content_type") or ct)
