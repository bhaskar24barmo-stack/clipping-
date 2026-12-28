"use client";

import Link from "next/link";
import { useState } from "react";
import { Film, MoreVertical, Scissors, Trash2 } from "lucide-react";
import { mediaUrl } from "@/lib/api";
import { formatDuration, formatRelativeDate } from "@/lib/format";
import { Project } from "@/lib/types";
import { StatusBadge } from "./StatusBadge";

interface ProjectCardProps {
  project: Project;
  onDelete?: (id: string) => void;
}

export function ProjectCard({ project, onDelete }: ProjectCardProps) {
  const thumb = mediaUrl(project.thumbnail_url);
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <article className="panel-surface group relative flex h-full flex-col overflow-hidden rounded-panel transition-colors duration-[120ms] hover:border-white/20">
      <Link
        href={`/projects/${project.id}`}
        className="relative aspect-video w-full overflow-hidden border-b border-line bg-canvas"
      >
        {thumb ? (
          <img
            src={thumb}
            alt={project.name}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-muted">
            <Film className="h-6 w-6 stroke-[1.5]" />
            <span className="text-[11px]">No preview frame</span>
          </div>
        )}
        <div className="absolute left-2.5 top-2.5">
          <StatusBadge status={project.status} />
        </div>
        {project.duration_seconds ? (
          <div className="absolute bottom-2 right-2 rounded-[4px] bg-black/85 px-1.5 py-0.5 font-mono text-[11px] text-ink">
            {formatDuration(project.duration_seconds)}
          </div>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link
              href={`/projects/${project.id}`}
              className="line-clamp-1 text-sm font-medium text-ink hover:text-lime"
            >
              {project.name}
            </Link>
            <p className="mt-0.5 font-mono text-[11px] text-muted">
              {project.aspect_ratio} · {project.active_style_slug}
            </p>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label={`Actions for ${project.name}`}
              className="rounded-control p-1 text-muted hover:bg-white/[0.06] hover:text-ink"
            >
              <MoreVertical className="h-4 w-4" />
            </button>
            {menuOpen && (
              <div
                onMouseLeave={() => setMenuOpen(false)}
                className="absolute right-0 z-20 mt-1 w-36 rounded-control border border-line bg-raised p-1 text-xs shadow-xl"
              >
                <Link
                  href={`/clipper?projectId=${project.id}`}
                  className="block rounded-[4px] px-2.5 py-1.5 text-ink hover:bg-white/[0.06]"
                >
                  Open in Clipper
                </Link>
                <Link
                  href={`/editor?projectId=${project.id}`}
                  className="block rounded-[4px] px-2.5 py-1.5 text-ink hover:bg-white/[0.06]"
                >
                  Open in Editor
                </Link>
                {onDelete && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onDelete(project.id);
                    }}
                    className="flex w-full items-center gap-1.5 rounded-[4px] px-2.5 py-1.5 text-left text-red-400 hover:bg-red-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-line pt-2.5 text-[11px] text-muted">
          <span className="inline-flex items-center gap-1 font-mono">
            <Scissors className="h-3 w-3" />
            {project.clips_count} {project.clips_count === 1 ? "clip" : "clips"}
          </span>
          <span className="font-mono">{formatRelativeDate(project.updated_at)}</span>
        </div>
      </div>
    </article>
  );
}
