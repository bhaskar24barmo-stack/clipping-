"use client";

import { useCallback, useEffect, useState } from "react";
import { Film, Plus, Search } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ProjectCard } from "@/components/ProjectCard";
import { UploadModal } from "@/components/UploadModal";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { api } from "@/lib/api";
import { Project } from "@/lib/types";

const STAGE_FILTERS = [
  "all",
  "draft",
  "uploaded",
  "analyzing",
  "ready",
  "rendering",
  "completed",
  "failed",
] as const;

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState<(typeof STAGE_FILTERS)[number]>("all");
  const [sortBy, setSortBy] = useState<"updated" | "name" | "duration">("updated");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);

  const loadProjects = useCallback(async () => {
    try {
      setError(null);
      const list = await api.listProjects();
      setProjects(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load projects.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const handleDelete = async (id: string) => {
    await api.deleteProject(id);
    setProjects((prev) => prev.filter((p) => p.id !== id));
  };

  const filtered = projects
    .filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase()))
    .filter((p) => (stage === "all" ? true : p.status === stage))
    .sort((a, b) => {
      if (sortBy === "name") return a.name.localeCompare(b.name);
      if (sortBy === "duration") return (b.duration_seconds || 0) - (a.duration_seconds || 0);
      return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    });

  return (
    <AppShell onNewProject={() => setUploadOpen(true)}>
      <div className="space-y-6">
        <PageHeader
          title="Projects"
          subtitle="Manage uploaded reels, transcription progress, and cut clips."
          action={
            <Button variant="primary" onClick={() => setUploadOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Upload video
            </Button>
          }
        />

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-muted" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search projects..."
              className="pl-8"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={stage}
              onChange={(e) => setStage(e.target.value as (typeof STAGE_FILTERS)[number])}
              aria-label="Filter by stage"
              className="h-9 rounded-control border border-line bg-panel px-2.5 text-xs text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-lime"
            >
              {STAGE_FILTERS.map((s) => (
                <option key={s} value={s}>
                  Stage: {s}
                </option>
              ))}
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "updated" | "name" | "duration")}
              aria-label="Sort projects"
              className="h-9 rounded-control border border-line bg-panel px-2.5 text-xs text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-lime"
            >
              <option value="updated">Sort: Last updated</option>
              <option value="name">Sort: Name</option>
              <option value="duration">Sort: Duration</option>
            </select>
          </div>
        </div>

        {error && (
          <div className="flex items-center justify-between rounded-panel border border-red-900/70 bg-red-950/30 p-3 text-xs text-red-200">
            <span>{error}</span>
            <Button size="sm" onClick={loadProjects}>
              Retry
            </Button>
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-60" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Film}
            title={query || stage !== "all" ? "No matching projects" : "No projects yet"}
            description="Upload a long-form video to begin cutting."
            actionLabel="Upload video"
            onAction={() => setUploadOpen(true)}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((project) => (
              <ProjectCard key={project.id} project={project} onDelete={handleDelete} />
            ))}
          </div>
        )}
      </div>

      <UploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onCreated={(created) => setProjects((prev) => [created, ...prev])}
      />
    </AppShell>
  );
}
