from urllib.parse import urlparse
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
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
def register_external_source(payload: ExternalSourceRegister, db: Session = Depends(get_db)):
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

    asset = MediaAsset(
        project_id=project.id,
        original_filename=payload.title or parsed.netloc,
        storage_path=payload.source_url,
        mime_type="video/external",
        file_size_bytes=0,
        asset_role="source",
        metadata_json={"external_url": payload.source_url, "authorized": True},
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
