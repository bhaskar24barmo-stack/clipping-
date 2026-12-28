"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { api } from "@/lib/api";
import { SystemStatus } from "@/lib/types";

export default function SettingsPage() {
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .systemStatus()
      .then(setStatus)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const rows = status
    ? [
        {
          label: "FFmpeg",
          ok: status.capabilities.ffmpeg_available,
          enables: "Audio extraction for transcription and MP4 rendering",
          fix: "Install FFmpeg and add its bin directory to system PATH",
        },
        {
          label: "FFprobe",
          ok: status.capabilities.ffprobe_available,
          enables: "Server-side video stream metadata probing",
          fix: "Included with FFmpeg; ensure ffprobe is on system PATH",
        },
        {
          label: "Faster-Whisper (Open Source)",
          ok: Boolean(status.capabilities.faster_whisper_available),
          enables: "Free local speech-to-text with word timestamps",
          fix: "Run `pip install faster-whisper` inside services/api/.venv",
        },
        {
          label: "OpenRouter",
          ok: status.capabilities.openrouter_configured,
          enables: "Clip discovery, Assistant, and AI Director (free & open models)",
          fix: "Set OPENROUTER_API_KEY in services/api/.env",
        },
        {
          label: "NVIDIA API Catalog",
          ok: status.capabilities.nvidia_configured,
          enables: "Open-source Llama/Nemotron inference endpoint",
          fix: "Set NVIDIA_API_KEY in services/api/.env",
        },
        {
          label: "Local LLM (Ollama / vLLM)",
          ok: Boolean(status.capabilities.local_llm_configured),
          enables: "100% offline open-source LLM inference",
          fix: "Optional; set LOCAL_LLM_BASE_URL=http://localhost:11434/v1",
        },
        {
          label: "Gemini",
          ok: Boolean(status.capabilities.gemini_configured),
          enables: "Multimodal audio transcription and LLM fallback",
          fix: "Set GEMINI_API_KEY in services/api/.env",
        },
        {
          label: "Supabase",
          ok: status.capabilities.supabase_configured,
          enables: "Managed PostgreSQL and cloud object storage",
          fix: "Optional; set SUPABASE_URL and keys in services/api/.env",
        },
      ]
    : [];

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          title="Settings"
          subtitle="Backend capability checks. Secret keys are stored on the server and never exposed."
        />

        {loading ? (
          <Skeleton className="h-72" />
        ) : !status ? (
          <div className="panel-surface flex items-center gap-2 rounded-panel p-5 text-xs text-red-300">
            <AlertCircle className="h-4 w-4 text-red-400" />
            Backend API is unreachable on port 8000.
          </div>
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
