"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Link2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { api, getApiBase } from "@/lib/api";
import { isSupabaseConfigured } from "@/lib/supabase";
import { SystemStatus } from "@/lib/types";

export default function SettingsPage() {
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [backendUrl, setBackendUrl] = useState("");
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const checkStatus = useCallback(() => {
    setLoading(true);
    api
      .systemStatus()
      .then(setStatus)
      .catch(() => setStatus(null))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    setBackendUrl(getApiBase());
    checkStatus();
  }, [checkStatus]);

  const handleSaveBackend = (e: React.FormEvent) => {
    e.preventDefault();
    if (typeof window !== "undefined") {
      localStorage.setItem("barmo_api_url_override", backendUrl.trim());
    }
    setSavedNotice("Updated backend URL. Re-checking...");
    checkStatus();
    setTimeout(() => setSavedNotice(null), 2500);
  };

  const supabaseOk = Boolean(status?.capabilities.supabase_configured || isSupabaseConfigured());

  const rows = [
    {
      label: "Supabase",
      ok: supabaseOk,
      enables: "Cloud PostgreSQL persistence for projects, media & timelines",
      fix: "Add NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in Cloudflare Build variables",
    },
    {
      label: "FFmpeg",
      ok: Boolean(status?.capabilities.ffmpeg_available),
      enables: "Audio extraction for transcription and MP4 rendering",
      fix: "Install FFmpeg on your FastAPI host and add to PATH",
    },
    {
      label: "Faster-Whisper (Open Source)",
      ok: Boolean(status?.capabilities.faster_whisper_available),
      enables: "Free local speech-to-text with word timestamps",
      fix: "Run `pip install faster-whisper` inside services/api/.venv",
    },
    {
      label: "OpenRouter",
      ok: Boolean(status?.capabilities.openrouter_configured),
      enables: "Clip discovery, Assistant, and AI Director",
      fix: "Set OPENROUTER_API_KEY in services/api/.env",
    },
    {
      label: "NVIDIA API Catalog",
      ok: Boolean(status?.capabilities.nvidia_configured),
      enables: "Open-source Llama/Nemotron inference endpoint",
      fix: "Set NVIDIA_API_KEY in services/api/.env",
    },
    {
      label: "Gemini",
      ok: Boolean(status?.capabilities.gemini_configured),
      enables: "Multimodal audio transcription and LLM fallback",
      fix: "Set GEMINI_API_KEY in services/api/.env",
    },
  ];

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          title="Settings"
          subtitle="Connect your processing backend (FastAPI + FFmpeg) and inspect studio capabilities."
        />

        <form onSubmit={handleSaveBackend} className="panel-surface space-y-3 rounded-panel p-5">
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-1.5 text-xs font-medium text-ink">
              <Link2 className="h-3.5 w-3.5 text-lime" />
              FastAPI Processing Backend URL
            </label>
            {savedNotice && <span className="font-mono text-[11px] text-lime">{savedNotice}</span>}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              value={backendUrl}
              onChange={(e) => setBackendUrl(e.target.value)}
              placeholder="https://your-fastapi-host.example.com or http://localhost:8000"
            />
            <Button type="submit" variant="primary" className="shrink-0">
              Connect
            </Button>
          </div>
          <p className="text-[11px] text-muted">
            {status
              ? "FastAPI processing backend is connected and ready."
              : "No FastAPI backend reachable at this URL yet — projects save via Supabase/Local Mode, while AI transcription & MP4 rendering require a running services/api host."}
          </p>
        </form>

        {loading ? (
          <Skeleton className="h-72" />
        ) : (
          <div className="panel-surface divide-y divide-line rounded-panel">
            {rows.map((r) => (
              <div
                key={r.label}
                className="flex flex-col justify-between gap-2 px-5 py-4 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="text-sm font-medium text-ink">{r.label}</div>
                  <div className="text-xs text-muted">{r.enables}</div>
                  {!r.ok && (
                    <div className="mt-1 font-mono text-[11px] text-amber-300">
                      Fix: {r.fix}
                    </div>
                  )}
                </div>
                {r.ok ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-lime">
                    <CheckCircle2 className="h-4 w-4" /> Ready
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400">
                    <AlertCircle className="h-4 w-4" /> Missing
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
