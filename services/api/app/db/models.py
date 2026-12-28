import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Column,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
    Boolean,
)
from sqlalchemy.orm import relationship
from app.db.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def new_uuid() -> str:
    return str(uuid.uuid4())


class Profile(Base):
    __tablename__ = "profiles"

    id = Column(String(36), primary_key=True, default=new_uuid)
    email = Column(String(255), unique=True, nullable=False, index=True)
    display_name = Column(String(120), nullable=False)
    workspace_name = Column(String(120), nullable=False, default="BARMO Studio")
    avatar_url = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class BrandProfile(Base):
    __tablename__ = "brand_profiles"

    id = Column(String(36), primary_key=True, default=new_uuid)
    owner_id = Column(String(36), ForeignKey("profiles.id", ondelete="SET NULL"), nullable=True, index=True)
    name = Column(String(120), nullable=False)
    logo_path = Column(Text, nullable=True)
    primary_color = Column(String(32), nullable=False, default="#f4f4f5")
    secondary_color = Column(String(32), nullable=False, default="#18181b")
    accent_color = Column(String(32), nullable=False, default="#f59e0b")
    font_family = Column(String(120), nullable=False, default="Inter")
    caption_style = Column(JSON, nullable=False, default=dict)
    watermark_text = Column(String(120), nullable=True)
    preferred_style_slug = Column(String(64), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class StylePreset(Base):
    __tablename__ = "style_presets"

    id = Column(String(36), primary_key=True, default=new_uuid)
    slug = Column(String(64), unique=True, nullable=False, index=True)
    name = Column(String(120), nullable=False)
    category = Column(String(64), nullable=False)
    description = Column(Text, nullable=False)
    config = Column(JSON, nullable=False, default=dict)
    is_system = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class Project(Base):
    __tablename__ = "projects"

    id = Column(String(36), primary_key=True, default=new_uuid)
    owner_id = Column(String(36), ForeignKey("profiles.id", ondelete="SET NULL"), nullable=True, index=True)
    brand_profile_id = Column(String(36), ForeignKey("brand_profiles.id", ondelete="SET NULL"), nullable=True)
    name = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)
    source_type = Column(String(32), nullable=False, default="upload")  # upload | external_url
    source_url = Column(Text, nullable=True)
    status = Column(String(32), nullable=False, default="draft", index=True)  # draft | uploaded | analyzing | ready | rendering | completed | failed
    duration_seconds = Column(Float, nullable=True)
    thumbnail_path = Column(Text, nullable=True)
    aspect_ratio = Column(String(16), nullable=False, default="9:16")
    active_style_slug = Column(String(64), nullable=False, default="cinematic")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    media_assets = relationship("MediaAsset", back_populates="project", cascade="all, delete-orphan")
    clip_candidates = relationship("ClipCandidate", back_populates="project", cascade="all, delete-orphan")
    clips = relationship("Clip", back_populates="project", cascade="all, delete-orphan")
    exports = relationship("Export", back_populates="project", cascade="all, delete-orphan")


class MediaAsset(Base):
    __tablename__ = "media_assets"

    id = Column(String(36), primary_key=True, default=new_uuid)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    original_filename = Column(String(255), nullable=False)
    storage_path = Column(Text, nullable=False)
    thumbnail_path = Column(Text, nullable=True)
    mime_type = Column(String(120), nullable=False)
    file_size_bytes = Column(Integer, nullable=False)
    duration_seconds = Column(Float, nullable=True)
    width = Column(Integer, nullable=True)
    height = Column(Integer, nullable=True)
    fps = Column(Float, nullable=True)
    has_audio = Column(Boolean, default=True, nullable=False)
    asset_role = Column(String(32), nullable=False, default="source")  # source | broll | audio | logo
    metadata_json = Column(JSON, nullable=False, default=dict)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    project = relationship("Project", back_populates="media_assets")


class Transcript(Base):
    __tablename__ = "transcripts"

    id = Column(String(36), primary_key=True, default=new_uuid)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    media_asset_id = Column(String(36), ForeignKey("media_assets.id", ondelete="CASCADE"), nullable=False)
    language = Column(String(16), nullable=False, default="en")
    provider = Column(String(64), nullable=False)
    full_text = Column(Text, nullable=False, default="")
    segments = Column(JSON, nullable=False, default=list)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class Speaker(Base):
    __tablename__ = "speakers"

    id = Column(String(36), primary_key=True, default=new_uuid)
    transcript_id = Column(String(36), ForeignKey("transcripts.id", ondelete="CASCADE"), nullable=False, index=True)
    speaker_label = Column(String(64), nullable=False)
    display_name = Column(String(120), nullable=True)
    color_hex = Column(String(16), nullable=False, default="#38bdf8")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class ClipCandidate(Base):
    __tablename__ = "clip_candidates"

    id = Column(String(36), primary_key=True, default=new_uuid)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(200), nullable=False)
    rationale = Column(Text, nullable=False)
    start_seconds = Column(Float, nullable=False)
    end_seconds = Column(Float, nullable=False)
    intelligence_score = Column(Float, nullable=False)
    score_breakdown = Column(JSON, nullable=False, default=dict)
    status = Column(String(32), nullable=False, default="suggested")  # suggested | approved | rejected
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    project = relationship("Project", back_populates="clip_candidates")


class Clip(Base):
    __tablename__ = "clips"

    id = Column(String(36), primary_key=True, default=new_uuid)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    candidate_id = Column(String(36), ForeignKey("clip_candidates.id", ondelete="SET NULL"), nullable=True)
    title = Column(String(200), nullable=False)
    start_seconds = Column(Float, nullable=False)
    end_seconds = Column(Float, nullable=False)
    aspect_ratio = Column(String(16), nullable=False, default="9:16")
    style_slug = Column(String(64), nullable=False, default="cinematic")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    project = relationship("Project", back_populates="clips")


class EditingProject(Base):
    __tablename__ = "editing_projects"

    id = Column(String(36), primary_key=True, default=new_uuid)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    clip_id = Column(String(36), ForeignKey("clips.id", ondelete="SET NULL"), nullable=True)
    name = Column(String(200), nullable=False)
    aspect_ratio = Column(String(16), nullable=False, default="9:16")
    fps = Column(Integer, nullable=False, default=30)
    duration_seconds = Column(Float, nullable=False, default=0.0)
    style_slug = Column(String(64), nullable=False, default="cinematic")
    state_snapshot = Column(JSON, nullable=False, default=dict)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class EditingTrack(Base):
    __tablename__ = "editing_tracks"

    id = Column(String(36), primary_key=True, default=new_uuid)
    editing_project_id = Column(String(36), ForeignKey("editing_projects.id", ondelete="CASCADE"), nullable=False, index=True)
    track_type = Column(String(32), nullable=False)  # video | audio | caption | text | graphic
    name = Column(String(120), nullable=False)
    order_index = Column(Integer, nullable=False, default=0)
    is_muted = Column(Boolean, default=False, nullable=False)
    is_locked = Column(Boolean, default=False, nullable=False)
    items = Column(JSON, nullable=False, default=list)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class CaptionSegment(Base):
    __tablename__ = "caption_segments"

    id = Column(String(36), primary_key=True, default=new_uuid)
    editing_project_id = Column(String(36), ForeignKey("editing_projects.id", ondelete="CASCADE"), nullable=False, index=True)
    speaker_id = Column(String(36), ForeignKey("speakers.id", ondelete="SET NULL"), nullable=True)
    start_seconds = Column(Float, nullable=False)
    end_seconds = Column(Float, nullable=False)
    text = Column(Text, nullable=False)
    words = Column(JSON, nullable=False, default=list)
    animation_preset = Column(String(64), nullable=False, default="pop")
    style_config = Column(JSON, nullable=False, default=dict)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class AIJob(Base):
    __tablename__ = "ai_jobs"

    id = Column(String(36), primary_key=True, default=new_uuid)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    job_type = Column(String(64), nullable=False)  # transcribe | discover_clips | ai_director | broll_suggest
    provider = Column(String(64), nullable=False)
    status = Column(String(32), nullable=False, default="queued", index=True)  # queued | running | completed | failed
    progress = Column(Float, nullable=False, default=0.0)
    error_message = Column(Text, nullable=True)
    result_summary = Column(JSON, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class RenderJob(Base):
    __tablename__ = "render_jobs"

    id = Column(String(36), primary_key=True, default=new_uuid)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    editing_project_id = Column(String(36), ForeignKey("editing_projects.id", ondelete="SET NULL"), nullable=True)
    status = Column(String(32), nullable=False, default="queued", index=True)  # queued | rendering | completed | failed | cancelled
    progress = Column(Float, nullable=False, default=0.0)
    output_format = Column(String(16), nullable=False, default="mp4")
    aspect_ratio = Column(String(16), nullable=False, default="9:16")
    resolution = Column(String(32), nullable=False, default="1080x1920")
    fps = Column(Integer, nullable=False, default=30)
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class Export(Base):
    __tablename__ = "exports"

    id = Column(String(36), primary_key=True, default=new_uuid)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    render_job_id = Column(String(36), ForeignKey("render_jobs.id", ondelete="SET NULL"), nullable=True)
    filename = Column(String(255), nullable=False)
    storage_path = Column(Text, nullable=False)
    file_size_bytes = Column(Integer, nullable=False, default=0)
    duration_seconds = Column(Float, nullable=True)
    aspect_ratio = Column(String(16), nullable=False, default="9:16")
    resolution = Column(String(32), nullable=False, default="1080x1920")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    project = relationship("Project", back_populates="exports")


Index("ix_projects_updated_at", Project.updated_at)
Index("ix_media_assets_project_role", MediaAsset.project_id, MediaAsset.asset_role)
