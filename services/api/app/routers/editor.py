from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import CaptionSegment, EditingProject, EditingTrack, Project
from app.services.ai_providers import llm_structured_json

router = APIRouter(prefix="/api/editor", tags=["editor"])


class TrackPayload(BaseModel):
    id: Optional[str] = None
    track_type: str
    name: str
    order_index: int = 0
    is_muted: bool = False
    is_locked: bool = False
    items: List[Dict[str, Any]] = []


class CaptionPayload(BaseModel):
    id: Optional[str] = None
    start_seconds: float
    end_seconds: float
    text: str
    words: List[Dict[str, Any]] = []
    animation_preset: str = "pop"
    style_config: Dict[str, Any] = {}


class EditorStateSave(BaseModel):
    aspect_ratio: str
    style_slug: str
    duration_seconds: float
    tracks: List[TrackPayload]
    captions: List[CaptionPayload]
    state_snapshot: Dict[str, Any] = {}


class AIDirectorRequest(BaseModel):
    instruction: str
    current_style_slug: str
    current_caption_preset: str = "pop"


def _load_or_create_editing_project(project_id: str, db: Session) -> EditingProject:
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")

    ep = (
        db.query(EditingProject)
        .filter(EditingProject.project_id == project_id)
        .order_by(EditingProject.updated_at.desc())
        .first()
    )
    if ep:
        return ep

    duration = project.duration_seconds or 30.0
    ep = EditingProject(
        project_id=project.id,
        name=f"{project.name} — Edit",
        aspect_ratio=project.aspect_ratio,
        duration_seconds=duration,
        style_slug=project.active_style_slug,
    )
    db.add(ep)
    db.flush()

    default_tracks = [
        EditingTrack(
            editing_project_id=ep.id,
            track_type="video",
            name="V1 · Primary Video",
            order_index=0,
            items=[
                {
                    "id": "v1-main",
                    "label": project.name,
                    "start": 0.0,
                    "duration": duration,
                    "opacity": 1,
                    "scale": 1,
                }
            ],
        ),
        EditingTrack(
            editing_project_id=ep.id,
            track_type="audio",
            name="A1 · Dialogue Audio",
            order_index=1,
            items=[
                {
                    "id": "a1-main",
                    "label": "Original Audio",
                    "start": 0.0,
                    "duration": duration,
                    "volume": 100,
                }
            ],
        ),
        EditingTrack(
            editing_project_id=ep.id,
            track_type="caption",
            name="C1 · Animated Captions",
            order_index=2,
            items=[],
        ),
        EditingTrack(
            editing_project_id=ep.id,
            track_type="text",
            name="T1 · Motion & Overlays",
            order_index=3,
            items=[],
        ),
    ]
    for t in default_tracks:
        db.add(t)
    db.commit()
    db.refresh(ep)
    return ep


@router.get("/{project_id}")
def get_editor_state(project_id: str, db: Session = Depends(get_db)):
    ep = _load_or_create_editing_project(project_id, db)
    tracks = (
        db.query(EditingTrack)
        .filter(EditingTrack.editing_project_id == ep.id)
        .order_by(EditingTrack.order_index.asc())
        .all()
    )
    captions = (
        db.query(CaptionSegment)
        .filter(CaptionSegment.editing_project_id == ep.id)
        .order_by(CaptionSegment.start_seconds.asc())
        .all()
    )
    return {
        "editing_project_id": ep.id,
        "project_id": ep.project_id,
        "name": ep.name,
        "aspect_ratio": ep.aspect_ratio,
        "fps": ep.fps,
        "duration_seconds": ep.duration_seconds,
        "style_slug": ep.style_slug,
        "state_snapshot": ep.state_snapshot,
        "tracks": [
            {
                "id": t.id,
                "track_type": t.track_type,
                "name": t.name,
                "order_index": t.order_index,
                "is_muted": t.is_muted,
                "is_locked": t.is_locked,
                "items": t.items,
            }
            for t in tracks
        ],
        "captions": [
            {
                "id": c.id,
                "start_seconds": c.start_seconds,
                "end_seconds": c.end_seconds,
                "text": c.text,
                "words": c.words,
                "animation_preset": c.animation_preset,
                "style_config": c.style_config,
            }
            for c in captions
        ],
    }


@router.put("/{project_id}/state")
def save_editor_state(project_id: str, payload: EditorStateSave, db: Session = Depends(get_db)):
    ep = _load_or_create_editing_project(project_id, db)
    ep.aspect_ratio = payload.aspect_ratio
    ep.style_slug = payload.style_slug
    ep.duration_seconds = payload.duration_seconds
    ep.state_snapshot = payload.state_snapshot

    project = db.query(Project).filter(Project.id == project_id).first()
    if project:
        project.aspect_ratio = payload.aspect_ratio
        project.active_style_slug = payload.style_slug

    db.query(EditingTrack).filter(EditingTrack.editing_project_id == ep.id).delete()
    for idx, t in enumerate(payload.tracks):
        db.add(
            EditingTrack(
                editing_project_id=ep.id,
                track_type=t.track_type,
                name=t.name,
                order_index=idx,
                is_muted=t.is_muted,
                is_locked=t.is_locked,
                items=t.items,
            )
        )

    db.query(CaptionSegment).filter(CaptionSegment.editing_project_id == ep.id).delete()
    for c in payload.captions:
        db.add(
            CaptionSegment(
                editing_project_id=ep.id,
                start_seconds=c.start_seconds,
                end_seconds=c.end_seconds,
                text=c.text,
                words=c.words,
                animation_preset=c.animation_preset,
                style_config=c.style_config,
            )
        )

    db.commit()
    return get_editor_state(project_id, db)


@router.post("/{project_id}/ai-director")
async def run_ai_director(project_id: str, payload: AIDirectorRequest):
    system_prompt = (
        "You are AI Director in BARMO Clip Studio. Convert the user's editing instruction into a "
        "structured JSON plan without overwriting source media. Return JSON with keys: "
        "'summary' (short explanation), 'actions' (object with optional keys: "
        "'style_slug' from [cinematic, motion-graphics, minimal-professional, social-creator, premium-brand, documentary, educational], "
        "'caption_animation' from [pop, fade, slide, bounce, typewriter, highlight, scale-emphasis], "
        "'caption_font_size' (int 18-48), 'caption_color' (hex), 'zoom_scale' (float 1.0-1.15))."
    )
    user_prompt = (
        f"Current style: {payload.current_style_slug}. "
        f"Current caption animation: {payload.current_caption_preset}. "
        f"Instruction: {payload.instruction}"
    )
    return await llm_structured_json(system_prompt, user_prompt)
