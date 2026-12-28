"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bot,
  Clapperboard,
  FolderKanban,
  History,
  LayoutDashboard,
  Library,
  Scissors,
  Search,
  Settings,
  UploadCloud,
} from "lucide-react";
import { api } from "@/lib/api";
import { Project } from "@/lib/types";

const ROUTES = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/clipper", label: "Clipper", icon: Scissors },
  { href: "/assistant", label: "Assistant", icon: Bot },
  { href: "/editor", label: "Editor", icon: Clapperboard },
  { href: "/media", label: "Media Library", icon: Library },
  { href: "/exports", label: "Exports", icon: History },
  { href: "/settings", label: "Settings", icon: Settings },
];

interface CommandMenuProps {
  open: boolean;
  onClose: () => void;
  onUpload?: () => void;
}

export function CommandMenu({ open, onClose, onUpload }: CommandMenuProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [projects, setProjects] = useState<Project[]>([]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    api.listProjects().then(setProjects).catch(() => {});
  }, [open]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const filteredRoutes = ROUTES.filter((r) => r.label.toLowerCase().includes(q));
  const filteredProjects = projects
    .filter((p) => p.name.toLowerCase().includes(q))
    .slice(0, 5);

  const go = (href: string) => {
    onClose();
    router.push(href);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 px-4 pt-20 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command menu"
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-modal border border-line bg-raised shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-line px-3.5 py-2.5">
          <Search className="h-4 w-4 text-muted" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
            }}
            placeholder="Jump to screen, project, or action..."
            className="w-full bg-transparent text-xs text-ink placeholder:text-zinc-500 focus:outline-none"
          />
          <kbd className="rounded border border-line bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-muted">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 space-y-3 overflow-y-auto p-2.5 text-xs">
          {onUpload && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onUpload();
              }}
              className="flex w-full items-center gap-2.5 rounded-control px-2.5 py-2 text-left text-lime transition-colors hover:bg-white/[0.06]"
            >
              <UploadCloud className="h-4 w-4" />
              <span className="font-medium">Upload video / New project</span>
            </button>
          )}

          {filteredRoutes.length > 0 && (
            <div>
              <div className="px-2.5 pb-1 text-[10px] font-medium uppercase tracking-wider text-muted">
                Screens
              </div>
              {filteredRoutes.map((r) => {
                const Icon = r.icon;
                return (
                  <button
                    key={r.href}
                    type="button"
                    onClick={() => go(r.href)}
                    className="flex w-full items-center gap-2.5 rounded-control px-2.5 py-2 text-left text-ink transition-colors hover:bg-white/[0.06]"
                  >
                    <Icon className="h-4 w-4 text-muted" />
                    <span>{r.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {filteredProjects.length > 0 && (
            <div>
              <div className="px-2.5 pb-1 text-[10px] font-medium uppercase tracking-wider text-muted">
                Projects
              </div>
              {filteredProjects.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => go(`/projects/${p.id}`)}
                  className="flex w-full items-center justify-between rounded-control px-2.5 py-2 text-left text-ink transition-colors hover:bg-white/[0.06]"
                >
                  <span className="truncate">{p.name}</span>
                  <span className="font-mono text-[10px] text-muted">{p.status}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
