"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  Clapperboard,
  Download,
  Film,
  Loader2,
  Scissors,
  UploadCloud,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { HeroFilmstrip } from "@/components/HeroFilmstrip";
import { ProjectCard } from "@/components/ProjectCard";
import { UploadModal } from "@/components/UploadModal";
import UserCursor from "@/components/originkit/UserCursor";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { api, mediaUrl } from "@/lib/api";
import { formatBytes, formatRelativeDate } from "@/lib/format";
import { ExportItem, Project, RenderJob } from "@/lib/types";

function DashboardWorkspace() {
  const searchParams = useSearchParams();
  const prefersReduced = useReducedMotion();
  const [projects, setProjects] = useState<Project[]>([]);
  const [exportsList, setExportsList] = useState<ExportItem[]>([]);
  const [renderJobs, setRenderJobs] = useState<RenderJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(searchParams.get("upload") === "1");

  const loadDashboard = useCallback(async () => {
    try {
      setError(null);
      const [projList, expList, jobsList] = await Promise.all([
        api.listProjects(),
        api.listExports(),
        api.listRenderJobs(),
      ]);
      setProjects(projList);
      setExportsList(expList);
      setRenderJobs(jobsList);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to connect to BARMO backend API."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleDelete = async (id: string) => {
    try {
      await api.deleteProject(id);
      setProjects((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete project.");
    }
  };

  const activeJobs = renderJobs.filter(
    (j) => j.status === "queued" || j.status === "rendering"
  );

  const HeroContent = (
    <section className="panel-surface film-grain rounded-panel p-6 lg:p-8">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-[32px] font-bold leading-[1.08] tracking-[-0.025em] text-ink sm:text-[44px]">
            One long video. Many short clips.
          </h1>
          <p className="mt-2 max-w-xl text-sm text-muted">
            Import source footage, transcribe speech, isolate standalone moments, and cut for every format.
          </p>
        </div>
        <Button
          variant="primary"
          size="lg"
          onClick={() => setUploadOpen(true)}
          className="shrink-0"
        >
          <UploadCloud className="h-4 w-4" />
          Upload video
        </Button>
      </div>
      <HeroFilmstrip />
    </section>
  );

  return (
    <AppShell onNewProject={() => setUploadOpen(true)}>
      <div className="space-y-8">
        {prefersReduced ? (
          HeroContent
        ) : (
          <UserCursor name="Cutting Room" color="#C6FF3E" textColor="#000000" size={24}>
            {HeroContent}
          </UserCursor>
        )}

        {error && (
          <div className="flex items-center justify-between gap-3 rounded-panel border border-red-900/70 bg-red-950/30 px-4 py-3 text-xs text-red-200">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-red-400" />
              <span>{error}</span>
            </div>
            <Button variant="secondary" size="sm" onClick={loadDashboard}>
              Retry
            </Button>
          </div>
        )}

        {activeJobs.length > 0 && (
          <section className="panel-surface rounded-panel p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
                Processing jobs ({activeJobs.length})
              </h2>
              <Link href="/exports" className="text-xs text-muted hover:text-ink">
                Open queue
              </Link>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {activeJobs.map((job) => (
                <div
                  key={job.id}
                  className="flex items-center justify-between rounded-control border border-line bg-canvas px-3 py-2 text-xs"
                >
                  <span className="font-mono text-ink">
                    {job.aspect_ratio} · {job.resolution}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-amber-400">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    {job.status} ({Math.round(job.progress)}%)
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold tracking-tight text-ink">
              Recent projects
            </h2>
            <Link
              href="/projects"
              className="inline-flex items-center gap-1 text-xs text-muted hover:text-ink"
            >
              All projects <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-60" />
              ))}
            </div>
          ) : projects.length === 0 ? (
            <EmptyState
              icon={Film}
              title="No projects yet"
              description="Upload an MP4, MOV, WebM, or MKV video to start transcribing and cutting."
              actionLabel="Upload first video"
              onAction={() => setUploadOpen(true)}
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {projects.slice(0, 6).map((project) => (
                <ProjectCard key={project.id} project={project} onDelete={handleDelete} />
              ))}
            </div>
          )}
        </section>

        <div className="timecode-divider" aria-hidden="true" />

        <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="panel-surface rounded-panel p-4 lg:col-span-7">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink">Recent exports</h2>
              <Link href="/exports" className="text-xs text-muted hover:text-ink">
                View all
              </Link>
            </div>
            <div className="mt-3 space-y-2">
              {exportsList.length === 0 ? (
                <p className="py-4 text-xs text-muted">No completed MP4 exports yet.</p>
              ) : (
                exportsList.slice(0, 4).map((exp) => (
                  <div
                    key={exp.id}
                    className="flex items-center justify-between rounded-control border border-line bg-canvas px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-ink">{exp.filename}</div>
                      <div className="font-mono text-[11px] text-muted">
                        {exp.aspect_ratio} · {formatBytes(exp.file_size_bytes)} ·{" "}
                        {formatRelativeDate(exp.created_at)}
                      </div>
                    </div>
                    <a
                      href={mediaUrl(exp.download_url) || "#"}
                      download={exp.filename}
                      aria-label={`Download ${exp.filename}`}
                      className="rounded-control p-1.5 text-muted hover:bg-white/[0.06] hover:text-lime"
                    >
                      <Download className="h-4 w-4" />
                    </a>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
            <Link
              href="/clipper"
              className="panel-surface flex items-center justify-between rounded-panel p-4 transition-colors hover:border-white/20"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-control border border-line bg-canvas">
                  <Scissors className="h-4 w-4 text-lime" />
                </div>
                <div>
                  <div className="text-sm font-medium text-ink">Clipper</div>
                  <div className="text-xs text-muted">Transcribe and review ranked moments</div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-muted" />
            </Link>

            <Link
              href="/editor"
              className="panel-surface flex items-center justify-between rounded-panel p-4 transition-colors hover:border-white/20"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-control border border-line bg-canvas">
                  <Clapperboard className="h-4 w-4 text-lime" />
                </div>
                <div>
                  <div className="text-sm font-medium text-ink">Editor</div>
                  <div className="text-xs text-muted">Cut on the multitrack timeline</div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-muted" />
            </Link>
          </div>
        </section>
      </div>

      <UploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onCreated={(created) => setProjects((prev) => [created, ...prev])}
      />
    </AppShell>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <DashboardWorkspace />
    </Suspense>
  );
}
