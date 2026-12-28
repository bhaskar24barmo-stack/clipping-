from pathlib import Path
from typing import Optional
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.core.config import settings
from app.db.database import SessionLocal, get_db
from app.db.models import Export, MediaAsset, Project, RenderJob
from app.services.media_processor import render_video_ffmpeg
from app.services.storage import resolve_storage_file

router = APIRouter(prefix="/api/exports", tags=["exports"])

ASPECT_DIMENSIONS = {
    "9:16": (1080, 1920),
    "16:9": (1920, 1080),
    "1:1": (1080, 1080),
}


class RenderRequest(BaseModel):
    project_id: str
    aspect_ratio: str = "9:16"
    width: Optional[int] = None
    height: Optional[int] = None
    fps: int = 30
    start_seconds: float = 0.0
    end_seconds: Optional[float] = None


def _execute_render_job(job_id: str, start_seconds: float, end_seconds: Optional[float]) -> None:
    db = SessionLocal()
    try:
        job = db.query(RenderJob).filter(RenderJob.id == job_id).first()
        if not job or job.status == "cancelled":
            return

        job.status = "rendering"
        job.progress = 15.0
        db.commit()

        asset = (
            db.query(MediaAsset)
            .filter(MediaAsset.project_id == job.project_id, MediaAsset.asset_role == "source")
            .first()
        )
        if not asset or asset.storage_path.startswith("http"):
            job.status = "failed"
            job.error_message = "No local source video file found for this project."
            db.commit()
            return

        w_str, h_str = job.resolution.split("x")
        width, height = int(w_str), int(h_str)

        source_file = resolve_storage_file(asset.storage_path)
        rel_out = Path("projects") / job.project_id / "exports" / f"{job.id}.mp4"
        out_file = settings.storage_path / rel_out

        render_video_ffmpeg(
            source_path=source_file,
            output_path=out_file,
            start_seconds=start_seconds,
            end_seconds=end_seconds,
            width=width,
            height=height,
            fps=job.fps,
        )

        job.status = "completed"
        job.progress = 100.0
        export_row = Export(
            project_id=job.project_id,
            render_job_id=job.id,
            filename=f"barmo-export-{job.id[:8]}.mp4",
            storage_path=str(rel_out).replace("\\", "/"),
            file_size_bytes=out_file.stat().st_size,
            aspect_ratio=job.aspect_ratio,
            resolution=job.resolution,
        )
        db.add(export_row)
        db.commit()
    except HTTPException as exc:
        job = db.query(RenderJob).filter(RenderJob.id == job_id).first()
        if job:
            job.status = "failed"
            job.error_message = str(exc.detail)
            db.commit()
    except Exception as exc:
        job = db.query(RenderJob).filter(RenderJob.id == job_id).first()
        if job:
            job.status = "failed"
            job.error_message = str(exc)
            db.commit()
    finally:
        db.close()


@router.post("/render", status_code=202)
def queue_render(
    payload: RenderRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    project = db.query(Project).filter(Project.id == payload.project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")

    w, h = ASPECT_DIMENSIONS.get(payload.aspect_ratio, (1080, 1920))
    if payload.width and payload.height:
        w, h = payload.width, payload.height

    job = RenderJob(
        project_id=project.id,
        aspect_ratio=payload.aspect_ratio,
        resolution=f"{w}x{h}",
        fps=payload.fps,
        status="queued",
        progress=0.0,
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    background_tasks.add_task(_execute_render_job, job.id, payload.start_seconds, payload.end_seconds)
    return {
        "id": job.id,
        "project_id": job.project_id,
        "status": job.status,
        "progress": job.progress,
        "aspect_ratio": job.aspect_ratio,
        "resolution": job.resolution,
        "fps": job.fps,
    }


@router.get("/jobs")
def list_render_jobs(db: Session = Depends(get_db)):
    jobs = db.query(RenderJob).order_by(RenderJob.created_at.desc()).all()
    return [
        {
            "id": j.id,
            "project_id": j.project_id,
            "status": j.status,
            "progress": j.progress,
            "aspect_ratio": j.aspect_ratio,
            "resolution": j.resolution,
            "fps": j.fps,
            "error_message": j.error_message,
            "created_at": j.created_at,
        }
        for j in jobs
    ]


@router.post("/jobs/{job_id}/cancel")
def cancel_render_job(job_id: str, db: Session = Depends(get_db)):
    job = db.query(RenderJob).filter(RenderJob.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Render job not found.")
    if job.status in ("queued", "rendering"):
        job.status = "cancelled"
        db.commit()
    return {"id": job.id, "status": job.status}


@router.get("")
def list_exports(db: Session = Depends(get_db)):
    rows = db.query(Export).order_by(Export.created_at.desc()).all()
    return [
        {
            "id": e.id,
            "project_id": e.project_id,
            "filename": e.filename,
            "file_size_bytes": e.file_size_bytes,
            "aspect_ratio": e.aspect_ratio,
            "resolution": e.resolution,
            "download_url": f"/api/exports/{e.id}/download",
            "created_at": e.created_at,
        }
        for e in rows
    ]


@router.get("/{export_id}/download")
def download_export(export_id: str, db: Session = Depends(get_db)):
    exp = db.query(Export).filter(Export.id == export_id).first()
    if not exp:
        raise HTTPException(status_code=404, detail="Export not found.")
    file_path = resolve_storage_file(exp.storage_path)
    return FileResponse(path=file_path, media_type="video/mp4", filename=exp.filename)
