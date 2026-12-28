import base64
import uuid
from pathlib import Path
from typing import Tuple
import aiofiles
from fastapi import HTTPException, UploadFile
from app.core.config import settings

ALLOWED_VIDEO_EXTENSIONS = {".mp4", ".mov", ".webm", ".mkv", ".m4v"}
ALLOWED_VIDEO_MIME_PREFIXES = ("video/", "application/octet-stream")


def sanitize_filename(filename: str) -> str:
    base = Path(filename or "video.mp4").name
    safe = "".join(ch for ch in base if ch.isalnum() or ch in ("-", "_", ".", " ")).strip()
    return safe or "video.mp4"


def validate_video_upload(filename: str, content_type: str | None) -> Tuple[str, str]:
    safe_name = sanitize_filename(filename)
    ext = Path(safe_name).suffix.lower()
    if ext not in ALLOWED_VIDEO_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported video format '{ext}'. Supported formats: {', '.join(sorted(ALLOWED_VIDEO_EXTENSIONS))}.",
        )
    mime = content_type or "video/mp4"
    if not any(mime.startswith(prefix) for prefix in ALLOWED_VIDEO_MIME_PREFIXES):
        raise HTTPException(status_code=400, detail=f"Invalid MIME type '{mime}' for video upload.")
    return safe_name, ext


async def save_upload_stream(file: UploadFile, project_id: str, safe_name: str) -> Tuple[Path, int]:
    ext = Path(safe_name).suffix.lower()
    asset_uuid = str(uuid.uuid4())
    rel_dir = Path("projects") / project_id / "media"
    target_dir = (settings.storage_path / rel_dir).resolve()
    if not str(target_dir).startswith(str(settings.storage_path)):
        raise HTTPException(status_code=400, detail="Invalid storage path.")
    target_dir.mkdir(parents=True, exist_ok=True)

    target_path = target_dir / f"{asset_uuid}{ext}"
    total_bytes = 0
    chunk_size = 1024 * 1024  # 1 MB chunks

    try:
        async with aiofiles.open(target_path, "wb") as out:
            while True:
                chunk = await file.read(chunk_size)
                if not chunk:
                    break
                total_bytes += len(chunk)
                if total_bytes > settings.max_upload_bytes:
                    await out.close()
                    target_path.unlink(missing_ok=True)
                    raise HTTPException(
                        status_code=413,
                        detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB} MB.",
                    )
                await out.write(chunk)
    except HTTPException:
        raise
    except Exception as exc:
        target_path.unlink(missing_ok=True)
        raise HTTPException(status_code=500, detail=f"Upload failed: {exc}") from exc

    if total_bytes == 0:
        target_path.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    rel_path = rel_dir / f"{asset_uuid}{ext}"
    return rel_path, total_bytes


def save_thumbnail_data_url(project_id: str, media_id: str, data_url: str) -> str:
    if "," not in data_url or not data_url.startswith("data:image/"):
        raise HTTPException(status_code=400, detail="Invalid thumbnail image data URL.")
    header, encoded = data_url.split(",", 1)
    ext = ".jpg" if "jpeg" in header or "jpg" in header else ".png"
    raw = base64.b64decode(encoded)

    rel_dir = Path("projects") / project_id / "thumbnails"
    target_dir = (settings.storage_path / rel_dir).resolve()
    target_dir.mkdir(parents=True, exist_ok=True)
    target_path = target_dir / f"{media_id}{ext}"
    target_path.write_bytes(raw)
    return str(rel_dir / f"{media_id}{ext}").replace("\\", "/")


def resolve_storage_file(relative_path: str) -> Path:
    candidate = (settings.storage_path / relative_path).resolve()
    if not str(candidate).startswith(str(settings.storage_path)):
        raise HTTPException(status_code=403, detail="Access denied.")
    if not candidate.exists() or not candidate.is_file():
        raise HTTPException(status_code=404, detail="Stored file not found.")
    return candidate
