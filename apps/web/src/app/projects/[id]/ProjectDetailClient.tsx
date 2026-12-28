"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Film, Trash2, UploadCloud } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { api, mediaUrl, uploadVideoWithProgress } from "@/lib/api";
import { extractBrowserVideoMetadata, extractYouTubeId, formatBytes, formatDuration } from "@/lib/format";
import { Project } from "@/lib/types";

const STAGES = ["Upload", "Transcribe", "Find clips", "Approve", "Edit", "Export"];

export function ProjectDetailClient() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const data = await api.getProject(params.id);
      setProject(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Project not found.");
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleUploadMore = async (file: File) => {
    if (!project) return;
    setError(null);
    setUploading(true);
    setProgress(0);
    try {
      const meta = await extractBrowserVideoMetadata(file);
      const asset = await uploadVideoWithProgress({
        projectId: project.id,
        file,
        durationSeconds: meta.durationSeconds,
        width: meta.width,
        height: meta.height,
        onProgress: setProgress,
      });
      if (meta.thumbnailDataUrl) {
        await api.uploadThumbnail(asset.id, {
          data_url: meta.thumbnailDataUrl,
          duration_seconds: meta.durationSeconds,
          width: meta.width,
          height: meta.height,
        });
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async () => {
    if (!project) return;
    await api.deleteProject(project.id);
    router.push("/projects");
  };

  const primaryAsset = project?.media_assets[0];
  const videoSrc =
    primaryAsset && primaryAsset.mime_type !== "video/external"
      ? mediaUrl(primaryAsset.file_url)
      : null;
  const ytId = extractYouTubeId(project?.source_url);

  const getNextStep = (p: Project) => {
    if (p.media_assets.length === 0) {
      return { label: "Upload video", action: () => fileRef.current?.click(), href: null };
    }
    if (p.clips_count === 0) {
      return { label: "Transcribe & find clips", action: null, href: `/clipper?projectId=${p.id}` };
    }
    if (p.exports_count === 0) {
      return { label: "Edit clip", action: null, href: `/editor?projectId=${p.id}` };
    }
    return { label: "Export clip", action: null, href: `/exports?projectId=${p.id}` };
  };

  const stageIndex = project
    ? project.exports_count > 0
      ? 5
      : project.clips_count > 0
      ? 4
      : project.media_assets.length > 0
      ? 1
      : 0
    : 0;

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/projects"
            className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Projects
          </Link>
          {project && (
            <Button variant="danger" size="sm" onClick={handleDelete}>
              <Trash2 className="h-3.5 w-3.5" />
              Delete project
            </Button>
          )}
        </div>

        {loading ? (
          <Skeleton className="h-80" />
        ) : error && !project ? (
          <div className="rounded-panel border border-red-900/70 bg-red-950/30 p-4 text-xs text-red-200">
            {error}
          </div>
        ) : project ? (
          <>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="panel-surface rounded-panel p-4 lg:col-span-8">
                {videoSrc ? (
                  <video
                    src={videoSrc}
                    controls
                    className="aspect-video w-full rounded-control bg-black"
                  />
                ) : ytId ? (
                  <iframe
                    src={`https://www.youtube.com/embed/${ytId}`}
                    title={project.name}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="aspect-video w-full rounded-control bg-black"
                  />
                ) : (
                  <div className="flex aspect-video flex-col items-center justify-center rounded-control border border-dashed border-line bg-canvas text-muted">
                    <Film className="h-8 w-8" />
                    <p className="mt-2 text-xs">
                      {project.source_url
                        ? `External source: ${project.source_url}`
                        : "No local video uploaded yet."}
                    </p>
                  </div>
                )}
              </div>

              <div className="panel-surface flex flex-col justify-between rounded-panel p-5 lg:col-span-4">
                <div className="space-y-4">
                  <div>
                    <StatusBadge status={project.status} />
                    <h1 className="font-display mt-2.5 text-2xl font-semibold tracking-tight text-ink">
                      {project.name}
                    </h1>
                  </div>

                  <dl className="grid grid-cols-2 gap-3 border-t border-line pt-4 text-xs">
                    <div>
                      <dt className="text-muted">Duration</dt>
                      <dd className="mt-0.5 font-mono text-ink">
                        {formatDuration(project.duration_seconds)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted">Aspect ratio</dt>
                      <dd className="mt-0.5 font-mono text-ink">{project.aspect_ratio}</dd>
                    </div>
                    <div>
                      <dt className="text-muted">Style preset</dt>
                      <dd className="mt-0.5 text-ink">{project.active_style_slug}</dd>
                    </div>
                    <div>
                      <dt className="text-muted">Clips</dt>
                      <dd className="mt-0.5 font-mono text-ink">{project.clips_count}</dd>
                    </div>
                  </dl>
                </div>

                <div className="mt-6 space-y-2 border-t border-line pt-4">
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".mp4,.mov,.webm,.mkv,.m4v,video/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadMore(f);
                    }}
                  />
                  {(() => {
                    const next = getNextStep(project);
                    return next.href ? (
                      <Link href={next.href} className="block">
                        <Button variant="primary" size="lg" className="w-full">
                          {next.label}
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      </Link>
                    ) : (
                      <Button
                        variant="primary"
                        size="lg"
                        onClick={next.action || undefined}
                        disabled={uploading}
                        className="w-full"
                      >
                        <UploadCloud className="h-4 w-4" />
                        {uploading ? `Uploading ${progress}%` : next.label}
                      </Button>
                    );
                  })()}
                </div>
              </div>
            </div>

            <div className="panel-surface rounded-panel p-4">
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {STAGES.map((label, idx) => {
                  const done = idx <= stageIndex;
                  return (
                    <div
                      key={label}
                      className={`flex items-center gap-1.5 rounded-control border px-2.5 py-2 text-xs ${
                        done
                          ? "border-lime/30 bg-lime/10 text-ink"
                          : "border-line bg-canvas text-muted"
                      }`}
                    >
                      <CheckCircle2
                        className={`h-3.5 w-3.5 shrink-0 ${done ? "text-lime" : "text-zinc-600"}`}
                      />
                      <span className="truncate font-medium">{label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="panel-surface rounded-panel p-4">
              <h2 className="text-sm font-semibold text-ink">Source media</h2>
              {project.media_assets.length === 0 ? (
                <p className="mt-2 text-xs text-muted">No media files attached.</p>
              ) : (
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {project.media_assets.map((asset) => (
                    <div
                      key={asset.id}
                      className="rounded-control border border-line bg-canvas p-3 text-xs"
                    >
                      <div className="truncate font-medium text-ink">
                        {asset.original_filename}
                      </div>
                      <div className="mt-1 font-mono text-[11px] text-muted">
                        {formatBytes(asset.file_size_bytes)} ·{" "}
                        {formatDuration(asset.duration_seconds)}
                        {asset.width && asset.height ? ` · ${asset.width}x${asset.height}` : ""}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
