"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LayoutGroup, motion, useReducedMotion } from "framer-motion";
import {
  Bot,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Command,
  FolderKanban,
  History,
  LayoutDashboard,
  Library,
  Loader2,
  MoreHorizontal,
  Plus,
  Scissors,
  Settings,
  Sparkles,
  UploadCloud,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { getCurrentUser, signOutUser } from "@/lib/supabase-studio";
import { RenderJob, SystemStatus } from "@/lib/types";
import { CommandMenu } from "./CommandMenu";
import { useToast } from "./ui/ToastProvider";

const CREATE_GROUP = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/clipper", label: "Clipper", icon: Scissors },
  { href: "/assistant", label: "Assistant", icon: Bot },
  { href: "/editor", label: "Editor", icon: Clapperboard },
];

const FILES_GROUP = [
  { href: "/media", label: "Media", icon: Library },
  { href: "/exports", label: "Exports", icon: History },
];

interface AppShellProps {
  children: React.ReactNode;
  onNewProject?: () => void;
  fullBleed?: boolean;
}

export function AppShell({ children, onNewProject, fullBleed = false }: AppShellProps) {
  const pathname = usePathname();
  const prefersReduced = useReducedMotion();
  const { pushToast } = useToast();

  const [collapsed, setCollapsed] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [sysStatus, setSysStatus] = useState<SystemStatus | null>(null);
  const [activeJobs, setActiveJobs] = useState<RenderJob[]>([]);
  const [sbEmail, setSbEmail] = useState<string | null>(null);
  const prevJobStatuses = useRef<Record<string, string>>({});

  useEffect(() => {
    getCurrentUser()
      .then((u) => setSbEmail(u?.email ?? null))
      .catch(() => {});
  }, []);

  // Remember collapsed sidebar state
  useEffect(() => {
    try {
      const saved = localStorage.getItem("barmo_sidebar_collapsed");
      if (saved === "true") setCollapsed(true);
    } catch {
      // ignore
    }
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("barmo_sidebar_collapsed", String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Global Cmd/Ctrl+K shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Poll system status & active jobs
  useEffect(() => {
    api.systemStatus().then(setSysStatus).catch(() => setSysStatus(null));

    const pollJobs = async () => {
      try {
        const jobs = await api.listRenderJobs();
        const running = jobs.filter(
          (j) => j.status === "queued" || j.status === "rendering"
        );
        setActiveJobs(running);

        for (const j of jobs) {
          const prev = prevJobStatuses.current[j.id];
          if (prev && (prev === "queued" || prev === "rendering") && j.status === "completed") {
            pushToast({
              title: `Export ready (${j.aspect_ratio})`,
              tone: "success",
              href: "/exports",
              actionLabel: "Open Exports",
            });
          }
          prevJobStatuses.current[j.id] = j.status;
        }
      } catch {
        // ignore
      }
    };
    pollJobs();
    const interval = setInterval(pollJobs, 5000);
    return () => clearInterval(interval);
  }, [pushToast]);

  const renderLink = (item: (typeof CREATE_GROUP)[number], isMobile = false) => {
    const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setMoreOpen(false)}
        title={collapsed && !isMobile ? item.label : undefined}
        className={`relative flex items-center gap-2.5 rounded-control px-2.5 py-2 text-xs font-medium transition-colors duration-[120ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime ${
          active ? "text-ink" : "text-muted hover:text-ink"
        }`}
      >
        {active && (
          <motion.span
            layoutId={isMobile ? undefined : "active-nav-pill"}
            transition={prefersReduced ? { duration: 0 } : { duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 rounded-control bg-white/[0.08]"
          />
        )}
        <Icon className={`relative z-10 h-4 w-4 shrink-0 ${active ? "text-lime" : "text-muted"}`} />
        {(!collapsed || isMobile) && <span className="relative z-10 truncate">{item.label}</span>}
      </Link>
    );
  };

  const SidebarContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col justify-between border-r border-line bg-rail px-2.5 py-4">
      <div className="space-y-5">
        <div className="flex items-center justify-between px-1.5">
          <Link href="/" className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-lime text-black">
              <Sparkles className="h-4 w-4 stroke-[2.25]" />
            </div>
            {(!collapsed || isMobile) && (
              <div className="min-w-0">
                <div className="font-display truncate text-sm font-bold tracking-tight text-ink">
                  BARMO
                </div>
                <div className="truncate text-[10px] uppercase tracking-[0.14em] text-muted">
                  Cutting Room
                </div>
              </div>
            )}
          </Link>
          {isMobile ? (
            <button
              type="button"
              onClick={() => setMoreOpen(false)}
              aria-label="Close navigation"
              className="rounded-control p-1 text-muted hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="rounded-control p-1 text-muted hover:bg-white/[0.06] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime"
            >
              {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
          )}
        </div>

        <LayoutGroup>
          <div className="space-y-4">
            <div>
              {(!collapsed || isMobile) && (
                <div className="px-2.5 pb-1 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                  Create
                </div>
              )}
              <nav className="space-y-0.5">
                {CREATE_GROUP.map((item) => renderLink(item, isMobile))}
              </nav>
            </div>

            <div>
              {(!collapsed || isMobile) && (
                <div className="px-2.5 pb-1 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                  Files
                </div>
              )}
              <nav className="space-y-0.5">
                {FILES_GROUP.map((item) => renderLink(item, isMobile))}
              </nav>
            </div>
          </div>
        </LayoutGroup>
      </div>

      {/* Bottom: Settings + Engine Status */}
      <div className="space-y-1.5 border-t border-line pt-3">
        {renderLink({ href: "/settings", label: "Settings", icon: Settings }, isMobile)}
        <div className="flex items-center justify-between rounded-control border border-line bg-canvas px-2.5 py-2 text-[11px]">
          {(!collapsed || isMobile) && <span className="text-muted">Engine</span>}
          <span className="inline-flex items-center gap-1.5 font-medium text-ink">
            <span
              className={`h-2 w-2 rounded-full ${sysStatus ? "bg-lime" : "bg-amber-400"}`}
            />
            {(!collapsed || isMobile) && (sysStatus ? "API Online" : "Local Mode")}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      {/* Desktop Collapsible Sidebar (240px / 68px) */}
      <aside
        className={`hidden shrink-0 transition-[width] duration-[220ms] ease-out lg:block ${
          collapsed ? "w-[68px]" : "w-[240px]"
        }`}
      >
        {SidebarContent(false)}
      </aside>

      {/* Mobile "More" Drawer */}
      {moreOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-60">{SidebarContent(true)}</div>
          <div className="flex-1 bg-black/75" onClick={() => setMoreOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-canvas/90 px-4 backdrop-blur-md lg:px-8">
          <button
            type="button"
            onClick={() => setCmdOpen(true)}
            className="inline-flex items-center gap-2 rounded-control border border-line bg-panel px-2.5 py-1.5 text-xs text-muted transition-colors hover:border-white/20 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime"
          >
            <Command className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Search commands or projects</span>
            <kbd className="rounded border border-line bg-canvas px-1 py-0.5 font-mono text-[10px]">
              Ctrl K
            </kbd>
          </button>

          <div className="flex items-center gap-2.5">
            {sbEmail ? (
              <button
                type="button"
                onClick={async () => {
                  await signOutUser();
                  setSbEmail(null);
                }}
                title="Sign out"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-control border border-line bg-panel px-2.5 py-1.5 text-xs text-muted hover:text-ink"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-lime" />
                <span className="max-w-[120px] truncate">{sbEmail}</span>
              </button>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center rounded-control border border-line bg-panel px-2.5 py-1.5 text-xs text-muted hover:border-white/20 hover:text-ink"
              >
                Sign in
              </Link>
            )}
            {activeJobs.length > 0 && (
              <Link
                href="/exports"
                className="inline-flex items-center gap-1.5 rounded-control border border-amber-800/70 bg-amber-950/40 px-2.5 py-1 text-xs font-medium text-amber-300"
              >
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>
                  {activeJobs.length} rendering ({Math.round(activeJobs[0].progress)}%)
                </span>
              </Link>
            )}
            {onNewProject && (
              <button
                type="button"
                onClick={onNewProject}
                className="inline-flex items-center gap-1.5 rounded-control bg-lime px-3.5 py-1.5 text-xs font-semibold text-black transition-all duration-[120ms] hover:brightness-95 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime"
              >
                <Plus className="h-3.5 w-3.5" />
                Upload video
              </button>
            )}
          </div>
        </header>

        <main
          className={
            fullBleed
              ? "flex-1 p-3 pb-24 lg:p-4 lg:pb-4"
              : "mx-auto w-full max-w-[1440px] flex-1 p-4 pb-24 lg:p-8 lg:pb-8"
          }
        >
          {children}
        </main>
      </div>

      {/* Mobile Bottom Bar: Home, Projects, Central Upload, Clipper, More */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t border-line bg-rail/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-md lg:hidden"
      >
        <Link
          href="/dashboard"
          className={`flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-medium ${
            pathname === "/dashboard" ? "text-lime" : "text-muted"
          }`}
        >
          <LayoutDashboard className="h-4 w-4" />
          <span>Home</span>
        </Link>
        <Link
          href="/projects"
          className={`flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-medium ${
            pathname.startsWith("/projects") ? "text-lime" : "text-muted"
          }`}
        >
          <FolderKanban className="h-4 w-4" />
          <span>Projects</span>
        </Link>
        <button
          type="button"
          onClick={() => (onNewProject ? onNewProject() : setCmdOpen(true))}
          aria-label="Upload video"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-lime text-black shadow-lg"
        >
          <UploadCloud className="h-5 w-5" />
        </button>
        <Link
          href="/clipper"
          className={`flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-medium ${
            pathname.startsWith("/clipper") ? "text-lime" : "text-muted"
          }`}
        >
          <Scissors className="h-4 w-4" />
          <span>Clipper</span>
        </Link>
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className="flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-medium text-muted"
        >
          <MoreHorizontal className="h-4 w-4" />
          <span>More</span>
        </button>
      </nav>

      <CommandMenu open={cmdOpen} onClose={() => setCmdOpen(false)} onUpload={onNewProject} />
    </div>
  );
}
