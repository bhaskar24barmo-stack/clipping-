from pathlib import Path
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.core.config import settings
from app.db.database import get_db
from app.db.models import (
    AIJob,
    CaptionSegment,
    Clip,
    ClipCandidate,
    EditingProject,
    EditingTrack,
    MediaAsset,
    Project,
    Transcript,
)
from app.services.ai_providers import llm_structured_json, transcribe_with_whisper
from app.services.media_processor import extract_audio_wav
from app.services.storage import resolve_storage_file

router = APIRouter(prefix="/api/ai", tags=["ai"])


class TranscribeRequest(BaseModel):
    language: Optional[str] = None


class CandidateDecision(BaseModel):
    status: str  # approved | rejected | suggested


class AssistantMessageRequest(BaseModel):
    message: str
    confirmed_action: Optional[str] = None


@router.get("/projects/{project_id}/transcript")
def get_transcript(project_id: str, db: Session = Depends(get_db)):
    transcript = (
        db.query(Transcript)
        .filter(Transcript.project_id == project_id)
        .order_by(Transcript.created_at.desc())
        .first()
    )
    if not transcript:
        return None
    return {
        "id": transcript.id,
        "project_id": transcript.project_id,
        "language": transcript.language,
        "provider": transcript.provider,
        "full_text": transcript.full_text,
        "segments": transcript.segments,
        "created_at": transcript.created_at,
    }


@router.post("/projects/{project_id}/transcribe")
async def transcribe_project(
    project_id: str,
    payload: TranscribeRequest,
    db: Session = Depends(get_db),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")

    asset = (
        db.query(MediaAsset)
        .filter(MediaAsset.project_id == project_id, MediaAsset.asset_role == "source")
        .first()
    )
    if not asset or asset.storage_path.startswith("http"):
        raise HTTPException(status_code=400, detail="Upload a local video file before transcribing.")

    job = AIJob(
        project_id=project_id,
        job_type="transcribe",
        provider="whisper",
        status="running",
        progress=10.0,
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    try:
        video_path = resolve_storage_file(asset.storage_path)
        wav_path = settings.storage_path / "projects" / project_id / "audio" / f"{asset.id}.wav"
        extract_audio_wav(video_path, wav_path)
        result = await transcribe_with_whisper(wav_path, language=payload.language)

        segments = result.get("segments", [])
        transcript = Transcript(
            project_id=project_id,
            media_asset_id=asset.id,
            language=result.get("language") or payload.language or "en",
            provider="openai_whisper",
            full_text=result.get("text", ""),
            segments=segments,
        )
        db.add(transcript)
        job.status = "completed"
        job.progress = 100.0
        job.result_summary = {"segment_count": len(segments)}
        db.commit()
        db.refresh(transcript)
        return {
            "id": transcript.id,
            "project_id": transcript.project_id,
            "language": transcript.language,
            "provider": transcript.provider,
            "full_text": transcript.full_text,
            "segments": transcript.segments,
        }
    except HTTPException as exc:
        job.status = "failed"
        job.error_message = str(exc.detail)
        db.commit()
        raise
    except Exception as exc:
        job.status = "failed"
        job.error_message = str(exc)
        db.commit()
        raise HTTPException(status_code=500, detail=f"Transcription failed: {exc}") from exc


@router.get("/projects/{project_id}/candidates")
def list_candidates(project_id: str, db: Session = Depends(get_db)):
    rows = (
        db.query(ClipCandidate)
        .filter(ClipCandidate.project_id == project_id)
        .order_by(ClipCandidate.intelligence_score.desc())
        .all()
    )
    return [
        {
            "id": r.id,
            "project_id": r.project_id,
            "title": r.title,
            "rationale": r.rationale,
            "start_seconds": r.start_seconds,
            "end_seconds": r.end_seconds,
            "intelligence_score": r.intelligence_score,
            "score_breakdown": r.score_breakdown,
            "status": r.status,
        }
        for r in rows
    ]


@router.post("/projects/{project_id}/discover-clips")
async def discover_clips(project_id: str, db: Session = Depends(get_db)):
    transcript = (
        db.query(Transcript)
        .filter(Transcript.project_id == project_id)
        .order_by(Transcript.created_at.desc())
        .first()
    )
    if not transcript or not transcript.segments:
        raise HTTPException(
            status_code=400,
            detail="A completed transcript is required before running clip discovery.",
        )

    compact_segments = [
        {"start": s.get("start"), "end": s.get("end"), "text": s.get("text", "").strip()}
        for s in transcript.segments[:120]
    ]

    system_prompt = (
        "You are an editorial video producer. Analyze the timestamped transcript and propose 3 to 6 "
        "standalone clip candidates with natural sentence boundaries. Return JSON with key 'clips', "
        "each item having: title, rationale, start_seconds, end_seconds, intelligence_score (0-100), "
        "and score_breakdown with keys: context_completeness, message_clarity, standalone_usefulness, "
        "audio_quality, visual_quality, opening_strength (each 0-100). Never claim guaranteed virality."
    )
    data = await llm_structured_json(system_prompt, f"Transcript segments:\n{compact_segments}")

    created = []
    for item in data.get("clips", []):
        cand = ClipCandidate(
            project_id=project_id,
            title=str(item.get("title", "Untitled Clip"))[:200],
            rationale=str(item.get("rationale", "")),
            start_seconds=float(item.get("start_seconds", 0.0)),
            end_seconds=float(item.get("end_seconds", 30.0)),
            intelligence_score=float(item.get("intelligence_score", 75.0)),
            score_breakdown=item.get("score_breakdown", {}),
            status="suggested",
        )
        db.add(cand)
        created.append(cand)

    db.commit()
    for c in created:
        db.refresh(c)
    return list_candidates(project_id, db)


@router.patch("/candidates/{candidate_id}")
def decide_candidate(candidate_id: str, payload: CandidateDecision, db: Session = Depends(get_db)):
    cand = db.query(ClipCandidate).filter(ClipCandidate.id == candidate_id).first()
    if not cand:
        raise HTTPException(status_code=404, detail="Clip candidate not found.")
    cand.status = payload.status

    if payload.status == "approved":
        project = db.query(Project).filter(Project.id == cand.project_id).first()
        clip = Clip(
            project_id=cand.project_id,
            candidate_id=cand.id,
            title=cand.title,
            start_seconds=cand.start_seconds,
            end_seconds=cand.end_seconds,
            aspect_ratio=project.aspect_ratio if project else "9:16",
            style_slug=project.active_style_slug if project else "cinematic",
        )
        db.add(clip)
        db.flush()

        editing = EditingProject(
            project_id=cand.project_id,
            clip_id=clip.id,
            name=cand.title,
            aspect_ratio=clip.aspect_ratio,
            duration_seconds=max(1.0, cand.end_seconds - cand.start_seconds),
            style_slug=clip.style_slug,
        )
        db.add(editing)
        db.flush()

        db.add(
            EditingTrack(
                editing_project_id=editing.id,
                track_type="video",
                name="V1 · Main Video",
                order_index=0,
                items=[
                    {
                        "id": f"v-{clip.id}",
                        "label": cand.title,
                        "start": 0.0,
                        "duration": max(1.0, cand.end_seconds - cand.start_seconds),
                        "sourceStart": cand.start_seconds,
                        "sourceEnd": cand.end_seconds,
                    }
                ],
            )
        )
        db.add(
            EditingTrack(
                editing_project_id=editing.id,
                track_type="caption",
                name="C1 · Captions",
                order_index=1,
                items=[],
            )
        )

    db.commit()
    return {"id": cand.id, "status": cand.status}


@router.post("/projects/{project_id}/broll-suggestions")
async def suggest_broll(project_id: str, db: Session = Depends(get_db)):
    transcript = (
        db.query(Transcript)
        .filter(Transcript.project_id == project_id)
        .order_by(Transcript.created_at.desc())
        .first()
    )
    if not transcript or not transcript.full_text:
        raise HTTPException(status_code=400, detail="Transcript required for B-roll visual suggestions.")

    system_prompt = (
        "Suggest supporting B-roll, diagrams, or visual overlays for key moments in this transcript. "
        "Return JSON with key 'suggestions': list of {timestamp_seconds, topic, asset_type, search_prompt, rationale}."
    )
    return await llm_structured_json(system_prompt, transcript.full_text[:6000])


@router.post("/projects/{project_id}/assistant")
async def project_ai_assistant(
    project_id: str,
    payload: AssistantMessageRequest,
    db: Session = Depends(get_db),
):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")

    transcript = (
        db.query(Transcript)
        .filter(Transcript.project_id == project_id)
        .order_by(Transcript.created_at.desc())
        .first()
    )
    candidates = (
        db.query(ClipCandidate)
        .filter(ClipCandidate.project_id == project_id)
        .order_by(ClipCandidate.intelligence_score.desc())
        .all()
    )
    editing = (
        db.query(EditingProject)
        .filter(EditingProject.project_id == project_id)
        .order_by(EditingProject.updated_at.desc())
        .first()
    )

    context_summary = {
        "project_name": project.name,
        "status": project.status,
        "aspect_ratio": project.aspect_ratio,
        "active_style": project.active_style_slug,
        "duration_seconds": project.duration_seconds,
        "has_transcript": transcript is not None,
        "transcript_excerpt": (transcript.full_text[:3000] if transcript else ""),
        "transcript_segments_count": len(transcript.segments) if transcript else 0,
        "clip_candidates": [
            {
                "title": c.title,
                "start": c.start_seconds,
                "end": c.end_seconds,
                "status": c.status,
            }
            for c in candidates[:10]
        ],
    }

    system_prompt = (
        "You are BARMO AI Assistant for a video clipping and editing studio. "
        "You have real context of the user's project. Return strict JSON with keys:\n"
        "- 'reply': helpful, honest response grounded in the project context (never invent transcripts or scores).\n"
        "- 'requires_confirmation': boolean (true only for destructive actions like deleting clips/project).\n"
        "- 'action': optional object with 'type' in ['none', 'set_aspect_ratio', 'set_style', 'generate_captions', 'suggest_titles', 'search_transcript'] "
        "and 'params' (e.g. {'aspect_ratio': '9:16'} or {'style_slug': 'cinematic'} or {'query': '...'})."
    )
    user_prompt = f"Project Context:\n{context_summary}\n\nUser Command: {payload.message}"
    ai_res = await llm_structured_json(system_prompt, user_prompt)

    action = ai_res.get("action") or {}
    action_type = action.get("type", "none")
    params = action.get("params") or {}
    executed_actions = []

    if action_type == "set_aspect_ratio" and params.get("aspect_ratio") in ("9:16", "16:9", "1:1"):
        project.aspect_ratio = params["aspect_ratio"]
        if editing:
            editing.aspect_ratio = params["aspect_ratio"]
        db.commit()
        executed_actions.append(f"Converted project aspect ratio to {params['aspect_ratio']}")

    elif action_type == "set_style" and isinstance(params.get("style_slug"), str):
        project.active_style_slug = params["style_slug"]
        if editing:
            editing.style_slug = params["style_slug"]
        db.commit()
        executed_actions.append(f"Applied editing style '{params['style_slug']}'")

    elif action_type == "generate_captions":
        if not transcript or not transcript.segments:
            executed_actions.append("Cannot generate captions: no transcript found for this project yet.")
        else:
            if not editing:
                editing = EditingProject(
                    project_id=project.id,
                    name=f"{project.name} — Edit",
                    aspect_ratio=project.aspect_ratio,
                    duration_seconds=project.duration_seconds or 30.0,
                    style_slug=project.active_style_slug,
                )
                db.add(editing)
                db.flush()
            db.query(CaptionSegment).filter(CaptionSegment.editing_project_id == editing.id).delete()
            count = 0
            for seg in transcript.segments[:80]:
                text = str(seg.get("text", "")).strip()
                if not text:
                    continue
                db.add(
                    CaptionSegment(
                        editing_project_id=editing.id,
                        start_seconds=float(seg.get("start", 0.0)),
                        end_seconds=float(seg.get("end", 1.0)),
                        text=text,
                        animation_preset="pop",
                        style_config={"color": "#ffffff", "fontSize": 22},
                    )
                )
                count += 1
            db.commit()
            executed_actions.append(f"Generated {count} timestamped caption segments in Video Editor")

    return {
        "reply": ai_res.get("reply", "Done."),
        "requires_confirmation": bool(ai_res.get("requires_confirmation", False)),
        "action": action,
        "executed_actions": executed_actions,
    }


@router.post("/projects/{project_id}/auto-pipeline")
async def run_auto_pipeline(project_id: str, db: Session = Depends(get_db)):
    """End-to-end pipeline: Transcribe -> Discover Clips -> Approve Top Clip -> Populate Editor with Captions & Style."""
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")

    transcript = (
        db.query(Transcript)
        .filter(Transcript.project_id == project_id)
        .order_by(Transcript.created_at.desc())
        .first()
    )
    if not transcript:
        await transcribe_project(project_id, TranscribeRequest(), db)
        transcript = (
            db.query(Transcript)
            .filter(Transcript.project_id == project_id)
            .order_by(Transcript.created_at.desc())
            .first()
        )

    candidates = await discover_clips(project_id, db)
    if not candidates:
        raise HTTPException(status_code=422, detail="AI did not find any candidate clips.")

    top = candidates[0]
    decide_candidate(top["id"], CandidateDecision(status="approved"), db)

    # Sync transcript segments into CaptionSegment for the newly created EditingProject
    editing = (
        db.query(EditingProject)
        .filter(EditingProject.project_id == project_id)
        .order_by(EditingProject.updated_at.desc())
        .first()
    )
    if editing and transcript and transcript.segments:
        editing.state_snapshot = {
            "zoomFx": 1.08,
            "vignetteFx": True,
            "grainFx": False,
        }
        db.query(CaptionSegment).filter(CaptionSegment.editing_project_id == editing.id).delete()
        for seg in transcript.segments:
            s_start = float(seg.get("start", 0.0))
            s_end = float(seg.get("end", 0.0))
            if s_end >= top["start_seconds"] and s_start <= top["end_seconds"]:
                text = str(seg.get("text", "")).strip()
                if text:
                    db.add(
                        CaptionSegment(
                            editing_project_id=editing.id,
                            start_seconds=max(0.0, s_start - top["start_seconds"]),
                            end_seconds=max(0.5, s_end - top["start_seconds"]),
                            text=text,
                            animation_preset="pop",
                            style_config={"color": "#ffffff", "fontSize": 22},
                        )
                    )
        db.commit()

    project.status = "ready"
    db.commit()
    return {
        "project_id": project_id,
        "approved_clip": top,
        "editing_project_id": editing.id if editing else None,
        "candidates_count": len(candidates),
    }
