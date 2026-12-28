from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class ProjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    description: Optional[str] = None
    aspect_ratio: str = Field(default="9:16")
    active_style_slug: str = Field(default="cinematic")
    source_type: str = Field(default="upload")
    source_url: Optional[str] = None


class ProjectUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=200)
    description: Optional[str] = None
    aspect_ratio: Optional[str] = None
    active_style_slug: Optional[str] = None
    status: Optional[str] = None


class MediaAssetOut(BaseModel):
    id: str
    project_id: str
    original_filename: str
    mime_type: str
    file_size_bytes: int
    duration_seconds: Optional[float] = None
    width: Optional[int] = None
    height: Optional[int] = None
    fps: Optional[float] = None
    has_audio: bool
    asset_role: str
    thumbnail_url: Optional[str] = None
    file_url: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ProjectOut(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    source_type: str
    source_url: Optional[str] = None
    status: str
    duration_seconds: Optional[float] = None
    thumbnail_url: Optional[str] = None
    aspect_ratio: str
    active_style_slug: str
    clips_count: int = 0
    exports_count: int = 0
    media_assets: List[MediaAssetOut] = []
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ThumbnailPayload(BaseModel):
    data_url: str
    duration_seconds: Optional[float] = None
    width: Optional[int] = None
    height: Optional[int] = None


class ExternalSourceRegister(BaseModel):
    project_id: str
    source_url: str = Field(min_length=8)
    title: Optional[str] = None
    authorized_confirmation: bool = True


class StylePresetOut(BaseModel):
    id: str
    slug: str
    name: str
    category: str
    description: str
    config: Dict[str, Any]
    is_system: bool

    model_config = {"from_attributes": True}


class BrandProfileOut(BaseModel):
    id: str
    name: str
    primary_color: str
    secondary_color: str
    accent_color: str
    font_family: str
    watermark_text: Optional[str] = None
    preferred_style_slug: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}
