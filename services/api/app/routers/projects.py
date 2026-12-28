from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import MediaAsset, Project
from app.schemas.project import MediaAssetOut, ProjectCreate, ProjectOut, ProjectUpdate
from app.services.storage import resolve_storage_file

router = APIRouter(prefix="/api/projects", tags=["projects"])


def serialize_media(asset: MediaAsset) -> MediaAssetOut:
    return MediaAssetOut(
        id=asset.id,
        project_id=asset.project_id,
        original_filename=asset.original_filename,
        mime_type=asset.mime_type,
        file_size_bytes=asset.file_size_bytes,
        duration_seconds=asset.duration_seconds,
        width=asset.width,
        height=asset.height,
        fps=asset.fps,
        has_audio=asset.has_audio,
        asset_role=asset.asset_role,
        thumbnail_url=f"/api/media/{asset.id}/thumbnail" if asset.thumbnail_path else None,
        file_url=f"/api/media/{asset.id}/file",
        created_at=asset.created_at,
        updated_at=asset.updated_at,
    )


def serialize_project(project: Project) -> ProjectOut:
    thumb_url = None
    if project.thumbnail_path and project.media_assets:
        first_with_thumb = next((m for m in project.media_assets if m.thumbnail_path), None)
        if first_with_thumb:
            thumb_url = f"/api/media/{first_with_thumb.id}/thumbnail"

    return ProjectOut(
        id=project.id,
        name=project.name,
        description=project.description,
        source_type=project.source_type,
        source_url=project.source_url,
        status=project.status,
        duration_seconds=project.duration_seconds,
        thumbnail_url=thumb_url,
        aspect_ratio=project.aspect_ratio,
        active_style_slug=project.active_style_slug,
        clips_count=len(project.clips),
        exports_count=len(project.exports),
        media_assets=[serialize_media(m) for m in project.media_assets],
        created_at=project.created_at,
        updated_at=project.updated_at,
    )


@router.get("", response_model=list[ProjectOut])
def list_projects(db: Session = Depends(get_db)):
    projects = db.query(Project).order_by(Project.updated_at.desc()).all()
    return [serialize_project(p) for p in projects]


@router.post("", response_model=ProjectOut, status_code=201)
def create_project(payload: ProjectCreate, db: Session = Depends(get_db)):
    project = Project(
        name=payload.name.strip(),
        description=payload.description,
        aspect_ratio=payload.aspect_ratio,
        active_style_slug=payload.active_style_slug,
        source_type=payload.source_type,
        source_url=payload.source_url,
        status="draft",
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return serialize_project(project)


@router.get("/{project_id}", response_model=ProjectOut)
def get_project(project_id: str, db: Session = Depends(get_db)):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")
    return serialize_project(project)


@router.patch("/{project_id}", response_model=ProjectOut)
def update_project(project_id: str, payload: ProjectUpdate, db: Session = Depends(get_db)):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")

    update_data = payload.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(project, key, value)

    db.commit()
    db.refresh(project)
    return serialize_project(project)


@router.delete("/{project_id}", status_code=204)
def delete_project(project_id: str, db: Session = Depends(get_db)):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")

    for asset in project.media_assets:
        for rel in (asset.storage_path, asset.thumbnail_path):
            if rel and not rel.startswith("http"):
                try:
                    resolve_storage_file(rel).unlink(missing_ok=True)
                except HTTPException:
                    pass

    db.delete(project)
    db.commit()
    return None
