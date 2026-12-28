"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Library, Search, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { api, mediaUrl } from "@/lib/api";
import { formatBytes, formatDuration } from "@/lib/format";
import { MediaAsset } from "@/lib/types";

export default function MediaLibraryPage() {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .listMedia()
      .then(setAssets)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const toggleSelect = (id: string) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBulkDelete = async () => {
    for (const id of selected) {
      await api.deleteMedia(id);
    }
    setAssets((prev) => prev.filter((a) => !selected.includes(a.id)));
    setSelected([]);
    setConfirmOpen(false);
  };

  const filtered = assets.filter((a) =>
    a.original_filename.toLowerCase().includes(query.trim().toLowerCase())
  );
  const selectedAssets = assets.filter((a) => selected.includes(a.id));

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          title="Media Library"
          subtitle="All uploaded video reels and external source references."
          action={
            selected.length > 0 ? (
              <Button variant="danger" onClick={() => setConfirmOpen(true)}>
                <Trash2 className="h-3.5 w-3.5" />
                Delete ({selected.length})
              </Button>
            ) : undefined
          }
        />

        <div className="relative max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-muted" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search media files..."
            className="pl-8"
          />
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-52" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Library}
            title="Media library is empty"
            description="Upload a video inside any project to see its media assets here."
            actionLabel="Go to Projects"
            actionHref="/projects"
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((asset) => {
              const thumb = mediaUrl(asset.thumbnail_url);
              const checked = selected.includes(asset.id);
              return (
                <div
                  key={asset.id}
                  className={`panel-surface overflow-hidden rounded-panel ${
                    checked ? "border-lime" : ""
                  }`}
                >
                  <div className="relative aspect-video bg-canvas">
                    <Link href={`/projects/${asset.project_id}`} className="block h-full w-full">
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={asset.original_filename}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center font-mono text-xs text-muted">
                          {asset.mime_type}
                        </div>
                      )}
                    </Link>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSelect(asset.id)}
                      aria-label={`Select ${asset.original_filename}`}
                      className="absolute left-2.5 top-2.5 h-4 w-4 accent-lime"
                    />
                  </div>
                  <div className="p-3">
                    <div className="truncate text-xs font-medium text-ink">
                      {asset.original_filename}
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-muted">
                      {formatBytes(asset.file_size_bytes)} · {formatDuration(asset.duration_seconds)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirm media deletion"
        subtitle="The following files will be permanently removed:"
      >
        <div className="space-y-4 p-5 text-xs">
          <ul className="max-h-40 space-y-1 overflow-y-auto rounded-control border border-line bg-canvas p-3 font-mono text-muted">
            {selectedAssets.map((a) => (
              <li key={a.id} className="truncate">
                • {a.original_filename}
              </li>
            ))}
          </ul>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleBulkDelete}>
              Delete files
            </Button>
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}
