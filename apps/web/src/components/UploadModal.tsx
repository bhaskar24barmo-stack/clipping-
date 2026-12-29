"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Film, Link2, RotateCcw, Sparkles, UploadCloud } from "lucide-react";
import { api, uploadVideoWithProgress } from "@/lib/api";
import { FREE_TIER_MAX_BYTES } from "@/lib/supabase";
import { getCurrentUser, uploadProjectSourceTus } from "@/lib/supabase-studio";
import { extractBrowserVideoMetadata, formatBytes, formatDuration } from "@/lib/format";
import { Project } from "@/lib/types";
import { Button } from "./ui/Button";
import { Input } from "./ui/Input";
import { Modal } from "./ui/Modal";
import { Tabs } from "./ui/Tabs";

const ACCEPTED_EXTENSIONS = [".mp4", ".mov", ".webm", ".mkv", ".m4v"];
const MAX_SIZE_BYTES = FREE_TIER_MAX_BYTES;
const PROGRESS_FRAMES = 16;

interface UploadModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (project: Project) => void;
}

export function UploadModal({ open, onClose, onCreated }: UploadModalProps) {
  const router = useRouter();
  const [tab, setTab] = useState<"file" | "external">("file");
  const [autoClip, setAutoClip] = useState(true);
  const [name, setName] = useState("");
  const [aspectRatio, setAspectRatio] = useState("9:16");
  const [styleSlug, setStyleSlug] = useState("cinematic");
  const [file, setFile] = useState<File | null>(null);
  const [meta, setMeta] = useState<{
    durationSeconds?: number;
    width?: number;
    height?: number;
    thumbnailDataUrl?: string;
    extractionFailed?: boolean;
  }>({});
  const [externalUrl, setExternalUrl] = useState("");
  const [authorized, setAuthorized] = useState(false);

  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const resetForm = () => {
    setName("");
    setFile(null);
    setMeta({});
    setExternalUrl("");
    setAuthorized(false);
    setProgress(0);
    setError(null);
    setUploading(false);
  };

  const handleClose = () => {
    if (uploading && abortRef.current) {
      abortRef.current.abort();
    }
    resetForm();
    onClose();
  };

  const handleFileSelect = async (selected: File) => {
    setError(null);
    const lower = selected.name.toLowerCase();
    const validExt = ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext));
    if (!validExt) {
      setError(`Unsupported format. Accepted: ${ACCEPTED_EXTENSIONS.join(", ")}.`);
      return;
    }
    if (selected.size > MAX_SIZE_BYTES) {
      setError("File exceeds the 50 MB Supabase Free upload limit.");
      return;
    }
    setFile(selected);
    if (!name.trim()) {
      setName(selected.name.replace(/\.[^/.]+$/, ""));
    }
    const extracted = await extractBrowserVideoMetadata(selected);
    setMeta({
      ...extracted,
      extractionFailed: !extracted.durationSeconds && !extracted.thumbnailDataUrl,
    });
  };

  const runUpload = async () => {
    setError(null);
    if (!name.trim()) {
      setError("Enter a project name.");
      return;
    }

    if (tab === "external") {
      if (!externalUrl.trim()) {
        setError("Enter an authorized video URL.");
        return;
      }
      if (!authorized) {
        setError("Confirm you are authorized to use this external source.");
        return;
      }
      try {
        setUploading(true);
        const project = await api.createProject({
          name: name.trim(),
          aspect_ratio: aspectRatio,
          active_style_slug: styleSlug,
        });
        await api.registerExternalSource({
          project_id: project.id,
          source_url: externalUrl.trim(),
          title: name.trim(),
          authorized_confirmation: true,
        });
        const refreshed = await api.getProject(project.id);
        onCreated(refreshed);
        if (autoClip) {
          try {
            await api.autoPipeline(project.id);
            handleClose();
            router.push(`/editor?projectId=${project.id}`);
            return;
          } catch {
            handleClose();
            router.push(`/clipper?projectId=${project.id}`);
            return;
          }
        }
        handleClose();
        router.push(`/clipper?projectId=${project.id}`);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to register external source.");
        setUploading(false);
      }
      return;
    }

    try {
      setUploading(true);
      setProgress(0);
      const project = await api.createProject({
        name: name.trim(),
        aspect_ratio: aspectRatio,
        active_style_slug: styleSlug,
      });

      if (file) {
        const sbUser = await getCurrentUser();
        if (sbUser) {
          const tusHandle = await uploadProjectSourceTus({
            projectId: project.id,
            file,
            durationSeconds: meta.durationSeconds,
            width: meta.width,
            height: meta.height,
            onProgress: (pct) => setProgress(pct),
          });
          abortRef.current = {
            abort: tusHandle.abort,
            signal: new AbortController().signal,
          } as unknown as AbortController;
          await tusHandle.promise;
        } else {
          const controller = new AbortController();
          abortRef.current = controller;

          const asset = await uploadVideoWithProgress(
            {
              projectId: project.id,
              file,
              durationSeconds: meta.durationSeconds,
              width: meta.width,
              height: meta.height,
              onProgress: setProgress,
            },
            controller.signal
          );

          if (meta.thumbnailDataUrl) {
            await api.uploadThumbnail(asset.id, {
              data_url: meta.thumbnailDataUrl,
              duration_seconds: meta.durationSeconds,
              width: meta.width,
              height: meta.height,
            });
          }
        }
      }

      const refreshed = await api.getProject(project.id);
      onCreated(refreshed);
      if (autoClip && file) {
        try {
          await api.autoPipeline(project.id);
          handleClose();
          router.push(`/editor?projectId=${project.id}`);
          return;
        } catch {
          handleClose();
          router.push(`/clipper?projectId=${project.id}`);
          return;
        }
      }
      handleClose();
      if (file) router.push(`/clipper?projectId=${project.id}`);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setError("Upload cancelled.");
      } else {
        setError(err instanceof Error ? err.message : "Upload failed.");
      }
      setUploading(false);
    }
  };

  const filledFrames = Math.round((progress / 100) * PROGRESS_FRAMES);

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="New cutting-room project"
      subtitle="Import a local video or register an authorized link."
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runUpload();
        }}
        className="space-y-4 p-5"
      >
        <Tabs
          items={[
            { id: "file", label: "File" },
            { id: "external", label: "Authorized link" },
          ]}
          value={tab}
          onChange={setTab}
        />

        <div>
          <label className="mb-1.5 block text-xs font-medium text-muted">Project name</label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Founder podcast episode 14"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted">Target ratio</label>
            <select
              value={aspectRatio}
              onChange={(e) => setAspectRatio(e.target.value)}
              className="h-9 w-full rounded-control border border-line bg-canvas px-2.5 text-xs text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-lime"
            >
              <option value="9:16">9:16 Vertical</option>
              <option value="16:9">16:9 Landscape</option>
              <option value="1:1">1:1 Square</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted">Style preset</label>
            <select
              value={styleSlug}
              onChange={(e) => setStyleSlug(e.target.value)}
              className="h-9 w-full rounded-control border border-line bg-canvas px-2.5 text-xs text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-lime"
            >
              <option value="cinematic">Cinematic</option>
              <option value="motion-graphics">Motion Graphics</option>
              <option value="minimal-professional">Minimal Professional</option>
              <option value="social-creator">Social Creator</option>
              <option value="premium-brand">Premium Brand</option>
              <option value="documentary">Documentary</option>
              <option value="educational">Educational</option>
            </select>
          </div>
        </div>

        {tab === "file" ? (
          <div>
            <input
              ref={inputRef}
              type="file"
              accept=".mp4,.mov,.webm,.mkv,.m4v,video/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFileSelect(f);
              }}
            />
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) handleFileSelect(f);
              }}
              onClick={() => !uploading && inputRef.current?.click()}
              className={`cursor-pointer rounded-panel border border-dashed p-6 text-center transition-colors duration-[120ms] ${
                dragging
                  ? "border-lime bg-lime/5"
                  : "border-white/15 bg-canvas hover:border-white/30"
              }`}
            >
              {file ? (
                <div className="flex items-center gap-4 text-left">
                  {meta.thumbnailDataUrl ? (
                    <img
                      src={meta.thumbnailDataUrl}
                      alt="Extracted frame"
                      className="h-16 w-28 rounded-clip border border-line object-cover"
                    />
                  ) : (
                    <div className="flex h-16 w-28 flex-col items-center justify-center rounded-clip border border-line bg-panel text-[10px] text-muted">
                      <Film className="mb-1 h-4 w-4" />
                      {meta.extractionFailed ? "Preview on upload" : "Video"}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-ink">{file.name}</p>
                    <p className="mt-1 font-mono text-[11px] text-muted">
                      {formatBytes(file.size)}
                      {meta.durationSeconds ? ` · ${formatDuration(meta.durationSeconds)}` : ""}
                      {meta.width && meta.height ? ` · ${meta.width}x${meta.height}` : ""}
                    </p>
                  </div>
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-lime" />
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2 py-2">
                  <UploadCloud className="h-7 w-7 text-muted" />
                  <p className="text-xs font-medium text-ink">
                    Drop video here or click to browse
                  </p>
                  <p className="font-mono text-[11px] text-muted">
                    MP4 · MOV · WebM · MKV (up to 2 GB)
                  </p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3 rounded-panel border border-line bg-canvas p-4">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-muted">
                <Link2 className="h-3.5 w-3.5" />
                Authorized video URL
              </label>
              <Input
                type="url"
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>
            <label className="flex items-start gap-2 text-xs text-muted">
              <input
                type="checkbox"
                checked={authorized}
                onChange={(e) => setAuthorized(e.target.checked)}
                className="mt-0.5 rounded border-line bg-panel accent-lime"
              />
              <span>
                I confirm I own or have explicit permission to process this source.
              </span>
            </label>
          </div>
        )}

        {/* Filmstrip frame-by-frame upload progress */}
        {uploading && tab === "file" && file && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-muted">
              <span>Uploading reel to cutting room...</span>
              <span className="font-mono text-ink">{progress}%</span>
            </div>
            <div className="grid grid-cols-16 gap-1 rounded-control border border-line bg-canvas p-1">
              {Array.from({ length: PROGRESS_FRAMES }).map((_, i) => (
                <span
                  key={i}
                  className={`h-2 rounded-[2px] transition-colors ${
                    i < filledFrames ? "bg-lime" : "bg-panel"
                  }`}
                />
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-center justify-between gap-2 rounded-control border border-red-900/70 bg-red-950/40 px-3 py-2 text-xs text-red-300">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
            {!uploading && file && (
              <button
                type="button"
                onClick={runUpload}
                className="inline-flex items-center gap-1 font-medium text-ink underline"
              >
                <RotateCcw className="h-3 w-3" /> Retry
              </button>
            )}
          </div>
        )}

        <label className="flex items-center gap-2 rounded-control border border-line bg-canvas px-3 py-2 text-xs text-ink">
          <input
            type="checkbox"
            checked={autoClip}
            onChange={(e) => setAutoClip(e.target.checked)}
            className="rounded border-line accent-lime"
          />
          <Sparkles className="h-3.5 w-3.5 text-lime" />
          <span>Auto-analyze, find best clip, apply captions & open Editor</span>
        </label>

        <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
          {uploading && (
            <Button variant="danger" size="sm" onClick={() => abortRef.current?.abort()}>
              Cancel upload
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={handleClose}>
            Close
          </Button>
          <Button type="submit" variant="primary" size="sm" disabled={uploading}>
            {uploading ? "Uploading..." : file ? "Create & upload" : "Create project"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
