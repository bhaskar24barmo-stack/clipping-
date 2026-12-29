import { extractYouTubeId } from "./format";
import { getAccessToken, isSupabaseConfigured, supabaseRest } from "./supabase";
import {
  BrandProfile,
  ClipCandidate,
  EditorState,
  ExportItem,
  MediaAsset,
  Project,
  RenderJob,
  StylePreset,
  SystemStatus,
  Transcript,
} from "./types";

export const DEFAULT_API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "";

export function getApiBase(): string {
  if (typeof window !== "undefined") {
    const override = localStorage.getItem("barmo_api_url_override")?.trim();
    if (override) return override.replace(/\/$/, "");
  }
  return DEFAULT_API_BASE;
}

export const API_BASE = DEFAULT_API_BASE;

const LOCAL_PROJECTS_KEY = "barmo_local_projects_v1";
const LOCAL_EDITOR_KEY = "barmo_local_editor_v1";
const LOCAL_CANDIDATES_KEY = "barmo_local_candidates_v1";

function readLocalCandidates(projectId: string): ClipCandidate[] {
  if (typeof window === "undefined") return [];
  try {
    const all = JSON.parse(localStorage.getItem(LOCAL_CANDIDATES_KEY) || "{}") as Record<string, ClipCandidate[]>;
    return all[projectId] || [];
  } catch {
    return [];
  }
}

function writeLocalCandidates(projectId: string, list: ClipCandidate[]) {
  if (typeof window === "undefined") return;
  try {
    const all = JSON.parse(localStorage.getItem(LOCAL_CANDIDATES_KEY) || "{}") as Record<string, ClipCandidate[]>;
    all[projectId] = list;
    localStorage.setItem(LOCAL_CANDIDATES_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
}

const DEFAULT_STYLES: StylePreset[] = [
  { id: "s1", slug: "cinematic", name: "Cinematic", category: "Storytelling", description: "Warm filmic grade, controlled dissolves, subtle zoom.", config: {}, is_system: true },
  { id: "s2", slug: "motion-graphics", name: "Motion Graphics", category: "Dynamic", description: "Kinetic typography, pop captions, crisp cuts.", config: {}, is_system: true },
  { id: "s3", slug: "minimal-professional", name: "Minimal Professional", category: "Corporate", description: "Clean neutral captions and balanced spacing.", config: {}, is_system: true },
  { id: "s4", slug: "social-creator", name: "Social Creator", category: "Short-Form", description: "Fast-paced zooms and high-energy highlights.", config: {}, is_system: true },
  { id: "s5", slug: "premium-brand", name: "Premium Brand", category: "Brand", description: "Consistent brand palette and watermark placement.", config: {}, is_system: true },
  { id: "s6", slug: "documentary", name: "Documentary", category: "Editorial", description: "Story-focused pacing and contextual callouts.", config: {}, is_system: true },
  { id: "s7", slug: "educational", name: "Educational", category: "Knowledge", description: "Highlighted keywords and structured hierarchy.", config: {}, is_system: true },
];

function readLocalProjects(): Project[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(LOCAL_PROJECTS_KEY) || "[]") as Project[];
  } catch {
    return [];
  }
}

function writeLocalProjects(projects: Project[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LOCAL_PROJECTS_KEY, JSON.stringify(projects));
  } catch {
    // ignore quota errors
  }
}

export function mediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("http") || path.startsWith("blob:") || path.startsWith("data:")) return path;
  return `${getApiBase()}${path}`;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  const token = await getAccessToken().catch(() => null);
  try {
    res = await fetch(`${getApiBase()}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init?.headers || {}),
      },
      cache: "no-store",
    });
  } catch {
    throw new Error(
      "Server API unreachable. Check your connection or backend URL in Settings."
    );
  }

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) message = data.detail;
    } catch {
      // ignore
    }
    throw new Error(message);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  systemStatus: () => request<SystemStatus>("/api/system/status"),
  listStyles: async () => {
    try {
      return await request<StylePreset[]>("/api/system/styles");
    } catch {
      return DEFAULT_STYLES;
    }
  },
  listBrands: async () => {
    try {
      return await request<BrandProfile[]>("/api/brands");
    } catch {
      return [];
    }
  },
  createBrand: (payload: {
    name: string;
    primary_color: string;
    secondary_color: string;
    accent_color: string;
    font_family: string;
    watermark_text?: string;
    preferred_style_slug?: string;
  }) =>
    request<BrandProfile>("/api/brands", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  deleteBrand: (id: string) => request<void>(`/api/brands/${id}`, { method: "DELETE" }),
  checkBrandConsistency: (brandId: string, projectId: string) =>
    request<{ consistent: boolean; issues: string[] }>(
      `/api/brands/${brandId}/check-consistency/${projectId}`,
      { method: "POST" }
    ),

  listProjects: async () => {
    try {
      return await request<Project[]>("/api/projects");
    } catch {
      const local = readLocalProjects();
      if (isSupabaseConfigured()) {
        try {
          const rows = await supabaseRest<Project[]>(
            "projects?select=*,media_assets(*)&order=updated_at.desc"
          );
          const merged = new Map<string, Project>();
          for (const r of rows) merged.set(r.id, { ...r, media_assets: r.media_assets || [] });
          for (const l of local) if (!merged.has(l.id)) merged.set(l.id, l);
          return Array.from(merged.values());
        } catch {
          // fall back to localStorage
        }
      }
      return local;
    }
  },
  getProject: async (id: string) => {
    try {
      return await request<Project>(`/api/projects/${id}`);
    } catch {
      const localHit = readLocalProjects().find((p) => p.id === id);
      if (localHit) return localHit;
      if (isSupabaseConfigured()) {
        try {
          const rows = await supabaseRest<Project[]>(
            `projects?id=eq.${encodeURIComponent(id)}&select=*,media_assets(*)`
          );
          if (rows[0]) return { ...rows[0], media_assets: rows[0].media_assets || [] };
        } catch {
          // ignore
        }
      }
      throw new Error("Project not found.");
    }
  },
  createProject: async (payload: {
    name: string;
    description?: string;
    aspect_ratio?: string;
    active_style_slug?: string;
  }) => {
    try {
      return await request<Project>("/api/projects", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    } catch {
      const now = new Date().toISOString();
      let proj: Project = {
        id: `local-${Date.now()}`,
        name: payload.name,
        description: payload.description || null,
        source_type: "upload",
        source_url: null,
        status: "draft",
        duration_seconds: null,
        thumbnail_url: null,
        aspect_ratio: payload.aspect_ratio || "9:16",
        active_style_slug: payload.active_style_slug || "cinematic",
        clips_count: 0,
        exports_count: 0,
        media_assets: [],
        created_at: now,
        updated_at: now,
      };
      if (isSupabaseConfigured()) {
        try {
          const created = await supabaseRest<Project[]>("projects", {
            method: "POST",
            body: JSON.stringify({
              name: payload.name,
              description: payload.description || null,
              aspect_ratio: payload.aspect_ratio || "9:16",
              active_style_slug: payload.active_style_slug || "cinematic",
              status: "draft",
            }),
          });
          if (created[0]) proj = { ...created[0], media_assets: [] };
        } catch {
          // keep local id
        }
      }
      writeLocalProjects([proj, ...readLocalProjects()]);
      return proj;
    }
  },
  deleteProject: async (id: string) => {
    try {
      await request<void>(`/api/projects/${id}`, { method: "DELETE" });
    } catch {
      if (isSupabaseConfigured()) {
        try {
          await supabaseRest<void>(`projects?id=eq.${encodeURIComponent(id)}`, {
            method: "DELETE",
          });
        } catch {
          // ignore
        }
      }
      writeLocalProjects(readLocalProjects().filter((p) => p.id !== id));
    }
  },

  listMedia: async () => {
    try {
      return await request<MediaAsset[]>("/api/media");
    } catch {
      return readLocalProjects().flatMap((p) => p.media_assets);
    }
  },
  deleteMedia: async (id: string) => {
    try {
      await request<void>(`/api/media/${id}`, { method: "DELETE" });
    } catch {
      const updated = readLocalProjects().map((p) => ({
        ...p,
        media_assets: p.media_assets.filter((m) => m.id !== id),
      }));
      writeLocalProjects(updated);
    }
  },
  registerExternalSource: async (payload: {
    project_id: string;
    source_url: string;
    title?: string;
    authorized_confirmation: boolean;
  }) => {
    try {
      return await request<MediaAsset>("/api/media/external", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    } catch {
      const now = new Date().toISOString();
      const ytId = extractYouTubeId(payload.source_url);
      const thumb = ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : null;
      const asset: MediaAsset = {
        id: `media-${Date.now()}`,
        project_id: payload.project_id,
        original_filename: payload.title || payload.source_url,
        mime_type: "video/external",
        file_size_bytes: 0,
        duration_seconds: null,
        width: null,
        height: null,
        fps: null,
        has_audio: true,
        asset_role: "source",
        thumbnail_url: thumb,
        file_url: payload.source_url,
        created_at: now,
        updated_at: now,
      };
      const updated = readLocalProjects().map((p) =>
        p.id === payload.project_id
          ? {
              ...p,
              source_type: "external_url",
              source_url: payload.source_url,
              status: "uploaded" as const,
              thumbnail_url: thumb || p.thumbnail_url,
              media_assets: [asset, ...p.media_assets],
              updated_at: now,
            }
          : p
      );
      writeLocalProjects(updated);
      return asset;
    }
  },
  uploadThumbnail: async (
    mediaId: string,
    payload: {
      data_url: string;
      duration_seconds?: number;
      width?: number;
      height?: number;
    }
  ) => {
    try {
      return await request<MediaAsset>(`/api/media/${mediaId}/thumbnail`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
    } catch {
      const updated = readLocalProjects().map((p) => {
        const has = p.media_assets.some((m) => m.id === mediaId);
        if (!has) return p;
        return {
          ...p,
          thumbnail_url: payload.data_url,
          duration_seconds: payload.duration_seconds ?? p.duration_seconds,
          media_assets: p.media_assets.map((m) =>
            m.id === mediaId ? { ...m, thumbnail_url: payload.data_url } : m
          ),
        };
      });
      writeLocalProjects(updated);
      return updated.flatMap((p) => p.media_assets).find((m) => m.id === mediaId)!;
    }
  },

  // AI Clipper & Transcription
  getTranscript: async (projectId: string) => {
    try {
      return await request<Transcript | null>(`/api/ai/projects/${projectId}/transcript`);
    } catch {
      return null;
    }
  },
  transcribeProject: (projectId: string, language?: string) =>
    request<Transcript>(`/api/ai/projects/${projectId}/transcribe`, {
      method: "POST",
      body: JSON.stringify({ language }),
    }),
  listCandidates: async (projectId: string) => {
    try {
      return await request<ClipCandidate[]>(`/api/ai/projects/${projectId}/candidates`);
    } catch {
      return readLocalCandidates(projectId);
    }
  },
  saveLocalCandidate: (projectId: string, candidate: ClipCandidate) => {
    const existing = readLocalCandidates(projectId);
    const updated = [candidate, ...existing.filter((c) => c.id !== candidate.id)];
    writeLocalCandidates(projectId, updated);
    const projs = readLocalProjects().map((p) =>
      p.id === projectId
        ? { ...p, clips_count: updated.filter((c) => c.status === "approved").length }
        : p
    );
    writeLocalProjects(projs);
    return updated;
  },
  discoverClips: (projectId: string) =>
    request<ClipCandidate[]>(`/api/ai/projects/${projectId}/discover-clips`, {
      method: "POST",
    }),
  autoPipeline: (projectId: string) =>
    request<{
      project_id: string;
      approved_clip: ClipCandidate;
      editing_project_id: string | null;
      candidates_count: number;
    }>(`/api/ai/projects/${projectId}/auto-pipeline`, {
      method: "POST",
    }),
  decideCandidate: async (candidateId: string, status: "approved" | "rejected" | "suggested", projectId?: string) => {
    try {
      return await request<{ id: string; status: string }>(`/api/ai/candidates/${candidateId}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
    } catch {
      if (projectId) {
        const list = readLocalCandidates(projectId).map((c) =>
          c.id === candidateId ? { ...c, status } : c
        );
        writeLocalCandidates(projectId, list);
        const projs = readLocalProjects().map((p) =>
          p.id === projectId
            ? { ...p, clips_count: list.filter((c) => c.status === "approved").length }
            : p
        );
        writeLocalProjects(projs);
      }
      return { id: candidateId, status };
    }
  },
  suggestBroll: (projectId: string) =>
    request<{ suggestions: Array<Record<string, unknown>> }>(
      `/api/ai/projects/${projectId}/broll-suggestions`,
      { method: "POST" }
    ),
  projectAssistant: (projectId: string, message: string) =>
    request<{
      reply: string;
      requires_confirmation: boolean;
      action: Record<string, unknown>;
      executed_actions: string[];
    }>(`/api/ai/projects/${projectId}/assistant`, {
      method: "POST",
      body: JSON.stringify({ message }),
    }),

  // Editor & AI Director
  getEditorState: async (projectId: string): Promise<EditorState> => {
    try {
      return await request<EditorState>(`/api/editor/${projectId}`);
    } catch {
      const saved =
        typeof window !== "undefined"
          ? localStorage.getItem(`${LOCAL_EDITOR_KEY}_${projectId}`)
          : null;
      if (saved) return JSON.parse(saved) as EditorState;
      const proj = readLocalProjects().find((p) => p.id === projectId);
      const dur = proj?.duration_seconds || 30;
      return {
        editing_project_id: `local-ed-${projectId}`,
        project_id: projectId,
        name: proj ? `${proj.name} — Edit` : "Studio Edit",
        aspect_ratio: proj?.aspect_ratio || "9:16",
        fps: 30,
        duration_seconds: dur,
        style_slug: proj?.active_style_slug || "cinematic",
        state_snapshot: {},
        tracks: [
          {
            id: "v1",
            track_type: "video",
            name: "V1 · Video",
            order_index: 0,
            is_muted: false,
            is_locked: false,
            items: [{ id: "v1-main", label: proj?.name || "Main Video", start: 0, duration: dur, opacity: 1, scale: 1 }],
          },
          {
            id: "a1",
            track_type: "audio",
            name: "A1 · Audio",
            order_index: 1,
            is_muted: false,
            is_locked: false,
            items: [{ id: "a1-main", label: "Original Audio", start: 0, duration: dur, volume: 100 }],
          },
          { id: "c1", track_type: "caption", name: "C1 · Captions", order_index: 2, is_muted: false, is_locked: false, items: [] },
          { id: "t1", track_type: "text", name: "T1 · Overlays", order_index: 3, is_muted: false, is_locked: false, items: [] },
        ],
        captions: [],
      };
    }
  },
  saveEditorState: async (
    projectId: string,
    payload: {
      aspect_ratio: string;
      style_slug: string;
      duration_seconds: number;
      tracks: EditorState["tracks"];
      captions: EditorState["captions"];
      state_snapshot?: Record<string, unknown>;
    }
  ): Promise<EditorState> => {
    try {
      return await request<EditorState>(`/api/editor/${projectId}/state`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
    } catch {
      const next: EditorState = {
        editing_project_id: `local-ed-${projectId}`,
        project_id: projectId,
        name: "Studio Edit",
        aspect_ratio: payload.aspect_ratio,
        fps: 30,
        duration_seconds: payload.duration_seconds,
        style_slug: payload.style_slug,
        state_snapshot: payload.state_snapshot || {},
        tracks: payload.tracks,
        captions: payload.captions,
      };
      if (typeof window !== "undefined") {
        localStorage.setItem(`${LOCAL_EDITOR_KEY}_${projectId}`, JSON.stringify(next));
      }
      return next;
    }
  },
  runAIDirector: (
    projectId: string,
    payload: { instruction: string; current_style_slug: string; current_caption_preset: string }
  ) =>
    request<{ summary: string; actions: Record<string, unknown> }>(
      `/api/editor/${projectId}/ai-director`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),
  autoReframe: (projectId: string) =>
    request<{ cropKeyframes: Array<{ time: number; x: number; y: number; width: number; height: number }> }>(
      `/api/ai/projects/${projectId}/auto-reframe`,
      { method: "POST" }
    ),
  oneClickEdit: (projectId: string, intensity: "clean" | "balanced" | "high-energy") =>
    request<{
      intensity: string;
      cropKeyframes: Array<{ time: number; x: number; y: number; width: number; height: number }>;
      captions: Array<{ id: string; text: string; start: number; end: number; words: [] }>;
      zooms: Array<{ id: string; type: "punch-in" | "slow-push" | "pull-out" | "snap-zoom" | "face-follow"; start: number; end: number; scale: number; x: number; y: number }>;
      look: string;
      lookStrength: number;
    }>(`/api/ai/projects/${projectId}/one-click-edit`, {
      method: "POST",
      body: JSON.stringify({ intensity }),
    }),
  styleMatch: async (file: File) => {
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(`${getApiBase()}/api/ai/style-match`, {
      method: "POST",
      body: form,
    });
    if (!res.ok) throw new Error(`Style match failed (${res.status})`);
    return (await res.json()) as {
      preset: {
        caption_preset: string;
        look: string;
        look_strength: number;
        zoom_cadence_seconds: number;
        transition_type: string;
        words_per_line: number;
      };
    };
  },

  // Exports & Render Queue
  queueRender: (payload: {
    project_id: string;
    aspect_ratio: string;
    fps?: number;
    start_seconds?: number;
    end_seconds?: number;
  }) =>
    request<RenderJob>("/api/exports/render", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  listRenderJobs: async () => {
    try {
      return await request<RenderJob[]>("/api/exports/jobs");
    } catch {
      return [];
    }
  },
  cancelRenderJob: (jobId: string) =>
    request<{ id: string; status: string }>(`/api/exports/jobs/${jobId}/cancel`, {
      method: "POST",
    }),
  listExports: async () => {
    try {
      return await request<ExportItem[]>("/api/exports");
    } catch {
      return [];
    }
  },
};

export function uploadVideoWithProgress(
  params: {
    projectId: string;
    file: File;
    durationSeconds?: number;
    width?: number;
    height?: number;
    onProgress: (percent: number) => void;
  },
  signal?: AbortSignal
): Promise<MediaAsset> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${getApiBase()}/api/media/upload`);

    if (signal) {
      if (signal.aborted) {
        reject(new DOMException("Upload cancelled", "AbortError"));
        return;
      }
      signal.addEventListener("abort", () => {
        xhr.abort();
        reject(new DOMException("Upload cancelled", "AbortError"));
      });
    }

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable) {
        params.onProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText) as MediaAsset);
        } catch {
          reject(new Error("Invalid server response after upload."));
        }
      } else {
        let message = `Upload failed (${xhr.status})`;
        try {
          const parsed = JSON.parse(xhr.responseText);
          if (parsed?.detail) message = parsed.detail;
        } catch {
          // ignore
        }
        reject(new Error(message));
      }
    };

    xhr.onerror = () => {
      // Fallback to local browser object URL so local preview & editing work even without backend
      params.onProgress(100);
      const now = new Date().toISOString();
      const blobUrl = URL.createObjectURL(params.file);
      const asset: MediaAsset = {
        id: `local-media-${Date.now()}`,
        project_id: params.projectId,
        original_filename: params.file.name,
        mime_type: params.file.type || "video/mp4",
        file_size_bytes: params.file.size,
        duration_seconds: params.durationSeconds ?? null,
        width: params.width ?? null,
        height: params.height ?? null,
        fps: null,
        has_audio: true,
        asset_role: "source",
        thumbnail_url: null,
        file_url: blobUrl,
        created_at: now,
        updated_at: now,
      };
      const updated = readLocalProjects().map((p) =>
        p.id === params.projectId
          ? {
              ...p,
              status: "uploaded" as const,
              duration_seconds: params.durationSeconds ?? p.duration_seconds,
              media_assets: [asset, ...p.media_assets],
              updated_at: now,
            }
          : p
      );
      writeLocalProjects(updated);
      resolve(asset);
    };

    const form = new FormData();
    form.append("project_id", params.projectId);
    form.append("asset_role", "source");
    if (params.durationSeconds !== undefined) {
      form.append("duration_seconds", String(params.durationSeconds));
    }
    if (params.width !== undefined) {
      form.append("width", String(params.width));
    }
    if (params.height !== undefined) {
      form.append("height", String(params.height));
    }
    form.append("file", params.file);
    xhr.send(form);
  });
}
