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

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

export function mediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  return `${API_BASE}${path}`;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
    cache: "no-store",
  });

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
  listStyles: () => request<StylePreset[]>("/api/system/styles"),
  listBrands: () => request<BrandProfile[]>("/api/brands"),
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

  listProjects: () => request<Project[]>("/api/projects"),
  getProject: (id: string) => request<Project>(`/api/projects/${id}`),
  createProject: (payload: {
    name: string;
    description?: string;
    aspect_ratio?: string;
    active_style_slug?: string;
  }) =>
    request<Project>("/api/projects", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  deleteProject: (id: string) => request<void>(`/api/projects/${id}`, { method: "DELETE" }),

  listMedia: () => request<MediaAsset[]>("/api/media"),
  deleteMedia: (id: string) => request<void>(`/api/media/${id}`, { method: "DELETE" }),
  registerExternalSource: (payload: {
    project_id: string;
    source_url: string;
    title?: string;
    authorized_confirmation: boolean;
  }) =>
    request<MediaAsset>("/api/media/external", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  uploadThumbnail: (
    mediaId: string,
    payload: {
      data_url: string;
      duration_seconds?: number;
      width?: number;
      height?: number;
    }
  ) =>
    request<MediaAsset>(`/api/media/${mediaId}/thumbnail`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // AI Clipper & Transcription
  getTranscript: (projectId: string) =>
    request<Transcript | null>(`/api/ai/projects/${projectId}/transcript`),
  transcribeProject: (projectId: string, language?: string) =>
    request<Transcript>(`/api/ai/projects/${projectId}/transcribe`, {
      method: "POST",
      body: JSON.stringify({ language }),
    }),
  listCandidates: (projectId: string) =>
    request<ClipCandidate[]>(`/api/ai/projects/${projectId}/candidates`),
  discoverClips: (projectId: string) =>
    request<ClipCandidate[]>(`/api/ai/projects/${projectId}/discover-clips`, {
      method: "POST",
    }),
  decideCandidate: (candidateId: string, status: "approved" | "rejected" | "suggested") =>
    request<{ id: string; status: string }>(`/api/ai/candidates/${candidateId}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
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
  getEditorState: (projectId: string) => request<EditorState>(`/api/editor/${projectId}`),
  saveEditorState: (
    projectId: string,
    payload: {
      aspect_ratio: string;
      style_slug: string;
      duration_seconds: number;
      tracks: EditorState["tracks"];
      captions: EditorState["captions"];
      state_snapshot?: Record<string, unknown>;
    }
  ) =>
    request<EditorState>(`/api/editor/${projectId}/state`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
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
  listRenderJobs: () => request<RenderJob[]>("/api/exports/jobs"),
  cancelRenderJob: (jobId: string) =>
    request<{ id: string; status: string }>(`/api/exports/jobs/${jobId}/cancel`, {
      method: "POST",
    }),
  listExports: () => request<ExportItem[]>("/api/exports"),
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
    xhr.open("POST", `${API_BASE}/api/media/upload`);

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

    xhr.onerror = () => reject(new Error("Network error during upload. Is the FastAPI server running?"));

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
