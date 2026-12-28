"use client";

import Link from "next/link";
import { LucideIcon } from "lucide-react";
import { Button } from "./Button";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  actionHref?: string;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  actionHref,
}: EmptyStateProps) {
  return (
    <div className="panel-surface flex flex-col items-center justify-center rounded-panel px-6 py-12 text-center">
      <div className="flex h-10 w-10 items-center justify-center rounded-control border border-line bg-canvas text-muted">
        <Icon className="h-5 w-5 stroke-[1.75]" />
      </div>
      <h3 className="mt-3 text-sm font-medium text-ink">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-muted">{description}</p>
      {actionLabel && onAction && (
        <Button variant="primary" size="sm" onClick={onAction} className="mt-4">
          {actionLabel}
        </Button>
      )}
      {actionLabel && actionHref && !onAction && (
        <Link href={actionHref} className="mt-4">
          <Button variant="primary" size="sm">
            {actionLabel}
          </Button>
        </Link>
      )}
    </div>
  );
}
