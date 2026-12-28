"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertCircle, Bot, CheckCircle2, Loader2, Send } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { api } from "@/lib/api";
import { Project } from "@/lib/types";

interface ChatMessage {
  role: "user" | "assistant";
  text: string;
  action?: Record<string, unknown>;
  executedActions?: string[];
  applied?: boolean;
}

const PROMPT_CHIPS = [
  "Analyze this video and summarize key topics.",
  "Convert this clip into vertical 9:16 format.",
  "Generate captions from the transcript.",
  "Apply a clean minimal-professional style.",
];

export default function AssistantPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      text: "Select a project above. I can inspect transcripts, convert aspect ratios, apply editing styles, and generate timestamped captions.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .listProjects()
      .then((list) => {
        setProjects(list);
        if (list.length > 0) setSelectedProjectId(list[0].id);
      })
      .catch(() => {});
  }, []);

  const sendMessage = async (text: string) => {
    if (!selectedProjectId || !text.trim() || loading) return;
    setError(null);
    const userMsg: ChatMessage = { role: "user", text: text.trim() };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await api.projectAssistant(selectedProjectId, userMsg.text);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: res.reply,
          action: res.action,
          executedActions: res.executed_actions,
          applied: res.executed_actions.length > 0,
        },
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Assistant request failed.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const activeProject = projects.find((p) => p.id === selectedProjectId);

  return (
    <AppShell>
      <div className="mx-auto flex h-[calc(100vh-8.5rem)] max-w-[720px] flex-col gap-4">
        <PageHeader
          title="Assistant"
          subtitle="Project-aware cutting-room intelligence."
          action={
            <div className="flex items-center gap-2">
              <select
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                aria-label="Select project"
                className="h-9 rounded-control border border-line bg-panel px-2.5 text-xs text-ink focus:outline-none"
              >
                {projects.length === 0 && <option value="">No projects</option>}
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.aspect_ratio})
                  </option>
                ))}
              </select>
              {activeProject && (
                <Link href={`/editor?projectId=${activeProject.id}`}>
                  <Button variant="secondary" size="sm">
                    Open Editor
                  </Button>
                </Link>
              )}
            </div>
          }
        />

        {error && (
          <div className="flex items-center gap-2 rounded-control border border-red-900/70 bg-red-950/30 px-3 py-2 text-xs text-red-200">
            <AlertCircle className="h-4 w-4 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        <div className="panel-surface flex-1 space-y-3 overflow-y-auto rounded-panel p-4">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-panel px-3.5 py-2.5 text-xs leading-relaxed ${
                  m.role === "user"
                    ? "bg-lime font-medium text-black"
                    : "border border-line bg-canvas text-ink"
                }`}
              >
                {m.role === "assistant" && (
                  <div className="mb-1 flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-muted">
                    <Bot className="h-3 w-3 text-lime" /> Assistant
                  </div>
                )}
                <p className="whitespace-pre-wrap">{m.text}</p>
                {m.executedActions && m.executedActions.length > 0 && (
                  <div className="mt-2 space-y-1 border-t border-line pt-2">
                    {m.executedActions.map((act, i) => (
                      <div key={i} className="flex items-center gap-1.5 text-[11px] text-lime">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        <span>{act}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-xs text-muted">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-lime" />
              Inspecting project context...
            </div>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {PROMPT_CHIPS.map((cmd) => (
              <button
                key={cmd}
                type="button"
                disabled={!selectedProjectId || loading}
                onClick={() => sendMessage(cmd)}
                className="rounded-control border border-line bg-panel px-2.5 py-1 text-[11px] text-muted transition-colors hover:border-white/20 hover:text-ink disabled:opacity-40"
              >
                {cmd}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex gap-2"
          >
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={!selectedProjectId || loading}
              placeholder={
                selectedProjectId
                  ? "Ask Assistant to analyze, caption, or restyle..."
                  : "Create a project first"
              }
            />
            <Button type="submit" variant="primary" disabled={!selectedProjectId || !input.trim() || loading}>
              <Send className="h-3.5 w-3.5" />
              Send
            </Button>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
