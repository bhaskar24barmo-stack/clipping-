export type ProjectStatus =
  | "draft"
  | "uploaded"
  | "analyzing"
  | "ready"
  | "rendering"
  | "completed"
  | "failed";

export interface MediaAsset {
  id: string;
  project_id: string;
  original_filename: string;
  mime_type: string;
  file_size_bytes: number;
  duration_seconds: number | null;
  width: number | null;
  height: number | null;
  fps: number | null;
  has_audio: boolean;
  asset_role: string;
  thumbnail_url: string | null;
  file_url: string;
  created_at: string;
  updated_at: string;
}

export interface Project {
  id: string;
  name: string;
  description: string | null;
  source_type: string;
  source_url: string | null;
  status: ProjectStatus;
  duration_seconds: number | null;
  thumbnail_url: string | null;
  aspect_ratio: string;
  active_style_slug: string;
  clips_count: number;
  exports_count: number;
  media_assets: MediaAsset[];
  created_at: string;
  updated_at: string;
}

export interface StylePreset {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string;
  config: Record<string, unknown>;
  is_system: boolean;
}

export interface BrandProfile {
  id: string;
  name: string;
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  font_family: string;
  watermark_text: string | null;
  preferred_style_slug: string | null;
  created_at: string;
}

export interface SystemStatus {
  status: string;
  app: string;
  environment: string;
  max_upload_size_mb: number;
  capabilities: {
    ffmpeg_available: boolean;
    ffprobe_available: boolean;
    faster_whisper_available?: boolean;
    openrouter_configured: boolean;
    nvidia_configured: boolean;
    gemini_configured?: boolean;
    local_llm_configured?: boolean;
    supabase_configured: boolean;
  };
}

export interface TranscriptSegment {
  id?: number;
  start: number;
  end: number;
  text: string;
  speaker?: string;
}

export interface Transcript {
  id: string;
  project_id: string;
  language: string;
  provider: string;
  full_text: string;
  segments: TranscriptSegment[];
}

export interface ClipCandidate {
  id: string;
  project_id: string;
  title: string;
  rationale: string;
  start_seconds: number;
  end_seconds: number;
  intelligence_score: number;
  score_breakdown: Record<string, number>;
  status: "suggested" | "approved" | "rejected";
}

export interface TrackItem {
  id: string;
  label: string;
  start: number;
  duration: number;
  opacity?: number;
  scale?: number;
  rotation?: number;
  x?: number;
  y?: number;
  color?: string;
  fontSize?: number;
  volume?: number;
}

export interface EditingTrack {
  id: string;
  track_type: string;
  name: string;
  order_index: number;
  is_muted: boolean;
  is_locked: boolean;
  items: TrackItem[];
}

export interface CaptionSegment {
  id: string;
  start_seconds: number;
  end_seconds: number;
  text: string;
  words: Record<string, unknown>[];
  animation_preset: string;
  style_config: Record<string, unknown>;
}

export interface EditorState {
  editing_project_id: string;
  project_id: string;
  name: string;
  aspect_ratio: string;
  fps: number;
  duration_seconds: number;
  style_slug: string;
  state_snapshot: Record<string, unknown>;
  tracks: EditingTrack[];
  captions: CaptionSegment[];
}

export interface RenderJob {
  id: string;
  project_id: string;
  status: "queued" | "rendering" | "completed" | "failed" | "cancelled";
  progress: number;
  aspect_ratio: string;
  resolution: string;
  fps: number;
  error_message?: string | null;
  created_at?: string;
}

export interface ExportItem {
  id: string;
  project_id: string;
  filename: string;
  file_size_bytes: number;
  aspect_ratio: string;
  resolution: string;
  download_url: string;
  created_at: string;
}
