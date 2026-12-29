import uuid
from pathlib import Path
from urllib.parse import urlparse
import aiofiles
import httpx
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from app.core.config import settings
from app.db.database import get_db
from app.db.models import MediaAsset, Project
from app.routers.projects import serialize_media
from app.schemas.project import ExternalSourceRegister, MediaAssetOut, ThumbnailPayload
from app.services.storage import (
    resolve_storage_file,
    save_thumbnail_data_url,
    save_upload_stream,
    validate_video_upload,
)

router = APIRouter(prefix="/api/media", tags=["media"])


@router.get("", response_model=list[MediaAssetOut])
def list_media(db: Session = Depends(get_db)):
    assets = db.query(MediaAsset).order_by(MediaAsset.created_at.desc()).all()
    return [serialize_media(a) for a in assets]


@router.post("/upload", response_model=MediaAssetOut, status_code=201)
async def upload_media(
    project_id: str = Form(...),
    asset_role: str = Form("source"),
    duration_seconds: float | None = Form(None),
    width: int | None = Form(None),
    height: int | None = Form(None),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Target project not found.")

    safe_name, _ = validate_video_upload(file.filename or "video.mp4", file.content_type)
    rel_path, file_size = await save_upload_stream(file, project_id, safe_name)

    asset = MediaAsset(
        project_id=project_id,
        original_filename=safe_name,
        storage_path=str(rel_path).replace("\\", "/"),
        mime_type=file.content_type or "video/mp4",
        file_size_bytes=file_size,
        duration_seconds=duration_seconds,
        width=width,
        height=height,
        asset_role=asset_role,
    )
    db.add(asset)

    if project.status == "draft":
        project.status = "uploaded"
    if duration_seconds and not project.duration_seconds:
        project.duration_seconds = duration_seconds

    db.commit()
    db.refresh(asset)
    return serialize_media(asset)


@router.post("/{media_id}/thumbnail", response_model=MediaAssetOut)
def upload_media_thumbnail(
    media_id: str,
    payload: ThumbnailPayload,
    db: Session = Depends(get_db),
):
    asset = db.query(MediaAsset).filter(MediaAsset.id == media_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Media asset not found.")

    thumb_rel = save_thumbnail_data_url(asset.project_id, asset.id, payload.data_url)
    asset.thumbnail_path = thumb_rel
    if payload.duration_seconds is not None:
        asset.duration_seconds = payload.duration_seconds
    if payload.width is not None:
        asset.width = payload.width
    if payload.height is not None:
        asset.height = payload.height

    project = db.query(Project).filter(Project.id == asset.project_id).first()
    if project:
        project.thumbnail_path = thumb_rel
        if payload.duration_seconds is not None:
            project.duration_seconds = payload.duration_seconds

    db.commit()
    db.refresh(asset)
    return serialize_media(asset)


@router.post("/external", response_model=MediaAssetOut, status_code=201)
async def register_external_source(payload: ExternalSourceRegister, db: Session = Depends(get_db)):
    if not payload.authorized_confirmation:
        raise HTTPException(
            status_code=400,
            detail="You must confirm authorization to use this external video source.",
        )
    parsed = urlparse(payload.source_url)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise HTTPException(status_code=400, detail="Valid http/https URL is required.")

    project = db.query(Project).filter(Project.id == payload.project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Target project not found.")

    project.source_type = "external_url"
    project.source_url = payload.source_url
    project.status = "uploaded"

    # Attempt direct authorized media stream download (no DRM/platform bypass)
    storage_rel = payload.source_url
    mime_type = "video/external"
    file_size = 0
    meta_extra = {"external_url": payload.source_url, "authorized": True, "downloaded": False}

    try:
        async with httpx.AsyncClient(follow_redirects=True, timeout=60.0) as client:
            async with client.stream("GET", payload.source_url) as resp:
                ctype = (resp.headers.get("content-type") or "").lower()
                if resp.status_code == 200 and ctype.startswith("video/"):
                    ext = Path(parsed.path).suffix.lower()
                    if ext not in (".mp4", ".mov", ".webm", ".mkv", ".m4v"):
                        ext = ".mp4"
                    rel_dir = Path("projects") / project.id / "media"
                    target_dir = (settings.storage_path / rel_dir).resolve()
                    target_dir.mkdir(parents=True, exist_ok=True)
                    file_id = str(uuid.uuid4())
                    target_path = target_dir / f"{file_id}{ext}"

                    total = 0
                    async with aiofiles.open(target_path, "wb") as out:
                        async for chunk in resp.aiter_bytes(1024 * 512):
                            total += len(chunk)
                            if total > settings.max_upload_bytes:
                                await out.close()
                                target_path.unlink(missing_ok=True)
                                raise HTTPException(status_code=413, detail="Remote video exceeds max upload size.")
                            await out.write(chunk)

                    if total > 0:
                        storage_rel = str(rel_dir / f"{file_id}{ext}").replace("\\", "/")
                        mime_type = ctype.split(";")[0]
                        file_size = total
                        meta_extra["downloaded"] = True
    except HTTPException:
        raise
    except Exception:
        pass

    # If direct HTTP stream was not a video/* file, try yt-dlp for authorized public video URLs
    duration_sec = None
    width_px = None
    height_px = None
    if not meta_extra["downloaded"]:
        try:
            import asyncio
            import yt_dlp  # type: ignore

            rel_dir = Path("projects") / project.id / "media"
            target_dir = (settings.storage_path / rel_dir).resolve()
            target_dir.mkdir(parents=True, exist_ok=True)
            file_id = str(uuid.uuid4())
            out_tmpl = str(target_dir / f"{file_id}.%(ext)s")

            def _dl():
                ydl_opts = {
                    "format": "best[ext=mp4]/best",
                    "outtmpl": out_tmpl,
                    "noplaylist": True,
                    "quiet": True,
                    "no_warnings": True,
                    "max_filesize": settings.max_upload_bytes,
                }
                with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                    return ydl.extract_info(payload.source_url, download=True)

            info = await asyncio.to_thread(_dl)
            if info:
                ext = info.get("ext") or "mp4"
                dl_path = target_dir / f"{file_id}.{ext}"
                if not dl_path.exists():
                    matches = list(target_dir.glob(f"{file_id}.*"))
                    if matches:
                        dl_path = matches[0]
                if dl_path.exists() and dl_path.stat().st_size > 0:
                    storage_rel = str(rel_dir / dl_path.name).replace("\\", "/")
                    mime_type = f"video/{dl_path.suffix.lstrip('.') or 'mp4'}"
                    file_size = dl_path.stat().st_size
                    duration_sec = info.get("duration")
                    width_px = info.get("width")
                    height_px = info.get("height")
                    meta_extra["downloaded"] = True
        except Exception as exc:
            meta_extra["download_error"] = str(exc)[:240]

    if duration_sec:
        project.duration_seconds = float(duration_sec)

    asset = MediaAsset(
        project_id=project.id,
        original_filename=payload.title or Path(parsed.path).name or parsed.netloc,
        storage_path=storage_rel,
        mime_type=mime_type,
        file_size_bytes=file_size,
        duration_seconds=float(duration_sec) if duration_sec else None,
        width=int(width_px) if width_px else None,
        height=int(height_px) if height_px else None,
        asset_role="source",
        metadata_json=meta_extra,
    )
    db.add(asset)
    db.commit()
    db.refresh(asset)
    return serialize_media(asset)


@router.get("/{media_id}/file")
def stream_media_file(media_id: str, db: Session = Depends(get_db)):
    asset = db.query(MediaAsset).filter(MediaAsset.id == media_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Media asset not found.")
    if asset.storage_path.startswith("http"):
        raise HTTPException(status_code=400, detail="External media URLs are not stored locally.")
    file_path = resolve_storage_file(asset.storage_path)
    return FileResponse(path=file_path, media_type=asset.mime_type, filename=asset.original_filename)


@router.get("/{media_id}/thumbnail")
def get_media_thumbnail(media_id: str, db: Session = Depends(get_db)):
    asset = db.query(MediaAsset).filter(MediaAsset.id == media_id).first()
    if not asset or not asset.thumbnail_path:
        raise HTTPException(status_code=404, detail="Thumbnail not found.")
    file_path = resolve_storage_file(asset.thumbnail_path)
    return FileResponse(path=file_path)


@router.delete("/{media_id}", status_code=204)
def delete_media(media_id: str, db: Session = Depends(get_db)):
    asset = db.query(MediaAsset).filter(MediaAsset.id == media_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Media asset not found.")
    for rel in (asset.storage_path, asset.thumbnail_path):
        if rel and not rel.startswith("http"):
            try:
                resolve_storage_file(rel).unlink(missing_ok=True)
            except HTTPException:
                pass
    db.delete(asset)
    db.commit()
    return None
