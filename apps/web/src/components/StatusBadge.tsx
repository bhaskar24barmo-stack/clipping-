"use client";

import { AlertCircle, CheckCircle2, Clock, Loader2, UploadCloud } from "lucide-react";
import { ProjectStatus } from "@/lib/types";

const STATUS_MAP: Record<
  ProjectStatus,
  { label: string; classes: string; icon: typeof Clock; spin?: boolean }
> = {
  draft: {
    label: "Draft",
    classes: "border-line bg-canvas text-muted",
    icon: Clock,
  },
  uploaded: {
    label: "Uploaded",
    classes: "border-white/15 bg-raised text-ink",
    icon: UploadCloud,
  },
  analyzing: {
    label: "Analyzing",
    classes: "border-amber-800/70 bg-amber-950/50 text-amber-300",
    icon: Loader2,
    spin: true,
  },
  ready: {
    label: "Ready",
    classes: "border-lime/40 bg-lime/10 text-lime",
    icon: CheckCircle2,
  },
  rendering: {
    label: "Rendering",
    classes: "border-amber-800/70 bg-amber-950/50 text-amber-300",
    icon: Loader2,
    spin: true,
  },
  completed: {
    label: "Completed",
    classes: "border-lime/40 bg-lime/10 text-lime",
    icon: CheckCircle2,
  },
  failed: {
    label: "Failed",
    classes: "border-red-900/80 bg-red-950/50 text-red-300",
    icon: AlertCircle,
  },
};

export function StatusBadge({ status }: { status: ProjectStatus }) {
  const cfg = STATUS_MAP[status] ?? STATUS_MAP.draft;
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-control border px-2 py-0.5 text-[11px] font-medium ${cfg.classes}`}
    >
      <Icon className={`h-3 w-3 ${cfg.spin ? "animate-spin" : ""}`} />
      <span>{cfg.label}</span>
    </span>
  );
}
