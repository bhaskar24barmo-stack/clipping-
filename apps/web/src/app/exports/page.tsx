"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertCircle, Download, Film, History, Loader2, RotateCcw, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { api, mediaUrl } from "@/lib/api";
import { formatBytes, formatRelativeDate } from "@/lib/format";
import { ExportItem, Project, RenderJob } from "@/lib/types";

const RATIOS = [
  { id: "9:16", label: "9:16", sub: "1080x1920" },
  { id: "16:9", label: "16:9", sub: "1920x1080" },
  { id: "1:1", label: "1:1", sub: "1080x1080" },
];

function ExportsWorkspace() {
  const searchParams = useSearchParams();
  const initialProjectId = searchParams.get("projectId") || "";

  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState(initialProjectId);
  const [aspectRatio, setAspectRatio] = useState("9:16");
  const [fps, setFps] = useState<30 | 60>(30);
  const [jobs, setJobs] = useState<RenderJob[]>([]);
  const [exportsList, setExportsList] = useState<ExportItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [p, j, e] = await Promise.all([
        api.listProjects(),
        api.listRenderJobs(),
        api.listExports(),
      ]);
      setProjects(p);
      setJobs(j);
      setExportsList(e);
      if (p.length > 0 && !selectedProjectId) setSelectedProjectId(p[0].id);
    } catch {
      // ignore polling error
    }
  }, [selectedProjectId]);

  useEffect(() => {
    loadAll();
    const interval = setInterval(loadAll, 3000);
    return () => clearInterval(interval);
  }, [loadAll]);

  const queueRender = async (projectId: string, ratio: string, frameRate: number) => {
    setError(null);
    try {
      await api.queueRender({
        project_id: projectId,
        aspect_ratio: ratio,
        fps: frameRate,
      });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to queue render.");
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          title="Exports"
          subtitle="Queue FFmpeg MP4 renders and download finished deliverables."
        />

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (selectedProjectId) queueRender(selectedProjectId, aspectRatio, fps);
          }}
          className="panel-surface space-y-4 rounded-panel p-5"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted">Project</label>
              <select
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="h-9 w-full rounded-control border border-line bg-canvas px-3 text-xs text-ink"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted">Aspect ratio</label>
              <div className="grid grid-cols-3 gap-2">
                {RATIOS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setAspectRatio(r.id)}
                    className={`rounded-control border px-2 py-1.5 text-center ${
                      aspectRatio === r.id
                        ? "border-lime bg-lime/10 text-lime"
                        : "border-line bg-canvas text-muted hover:text-ink"
                    }`}
                  >
                    <div className="font-mono text-xs font-semibold">{r.label}</div>
                    <div className="font-mono text-[10px] opacity-75">{r.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted">Frame rate</label>
              <div className="grid grid-cols-2 gap-2">
                {([30, 60] as const).map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => setFps(rate)}
                    className={`h-9 rounded-control border font-mono text-xs ${
                      fps === rate
                        ? "border-lime bg-lime/10 text-lime"
                        : "border-line bg-canvas text-muted hover:text-ink"
                    }`}
                  >
                    {rate} fps
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" variant="primary" disabled={!selectedProjectId}>
              <Film className="h-3.5 w-3.5" /> Start render
            </Button>
          </div>
        </form>

        {error && (
          <div className="flex items-center gap-2 rounded-control border border-red-900/70 bg-red-950/30 p-3 text-xs text-red-200">
            <AlertCircle className="h-4 w-4 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {jobs.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
              Render queue ({jobs.length})
            </h2>
            <div className="space-y-2">
              {jobs.map((j) => (
                <div
                  key={j.id}
                  className="panel-surface flex items-center justify-between rounded-panel px-4 py-3 text-xs"
                >
                  <div>
                    <div className="font-mono font-medium text-ink">
                      {j.aspect_ratio} ({j.resolution}) · {j.fps} fps
                    </div>
                    <div className="mt-0.5 text-[11px] text-muted">
                      Status: <span className="font-medium text-ink">{j.status}</span> (
                      {Math.round(j.progress)}%)
                      {j.error_message ? ` — ${j.error_message}` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {(j.status === "queued" || j.status === "rendering") && (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin text-amber-400" />
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => api.cancelRenderJob(j.id)}
                          aria-label="Cancel job"
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    )}
                    {j.status === "failed" && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => queueRender(j.project_id, j.aspect_ratio, j.fps)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Retry
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
            Completed MP4 exports ({exportsList.length})
          </h2>
          {exportsList.length === 0 ? (
            <EmptyState
              icon={History}
              title="No exports yet"
              description="Queue a render above to produce a downloadable MP4."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {exportsList.map((exp) => {
                const url = mediaUrl(exp.download_url) || "#";
                return (
                  <div key={exp.id} className="panel-surface overflow-hidden rounded-panel">
                    <video src={url} controls className="aspect-video w-full bg-black" />
                    <div className="flex items-center justify-between p-4 text-xs">
                      <div className="min-w-0">
                        <div className="truncate font-medium text-ink">{exp.filename}</div>
                        <div className="mt-0.5 font-mono text-[11px] text-muted">
                          {exp.aspect_ratio} · {exp.resolution} · {formatBytes(exp.file_size_bytes)} ·{" "}
                          {formatRelativeDate(exp.created_at)}
                        </div>
                      </div>
                      <a href={url} download={exp.filename}>
                        <Button size="sm" variant="primary">
                          <Download className="h-3.5 w-3.5" /> Download MP4
                        </Button>
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}

export default function ExportsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <ExportsWorkspace />
    </Suspense>
  );
}
