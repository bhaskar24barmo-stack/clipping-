"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  FileText,
  Film,
  Loader2,
  Play,
  Scissors,
  Search,
  Undo2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { Tabs } from "@/components/ui/Tabs";
import { api, mediaUrl } from "@/lib/api";
import { extractYouTubeId, formatDuration } from "@/lib/format";
import { ClipCandidate, Project, Transcript } from "@/lib/types";

function ClipperWorkspace() {
  const searchParams = useSearchParams();
  const initialProjectId = searchParams.get("projectId") || "";

  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedId, setSelectedId] = useState<string>(initialProjectId);
  const [transcript, setTranscript] = useState<Transcript | null>(null);
  const [candidates, setCandidates] = useState<ClipCandidate[]>([]);
  const [broll, setBroll] = useState<Array<Record<string, unknown>>>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [expandedScores, setExpandedScores] = useState<Record<string, boolean>>({});
  const [lastRejectedId, setLastRejectedId] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [mobileTab, setMobileTab] = useState<"clips" | "transcript">("clips");

  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    api
      .listProjects()
      .then((list) => {
        setProjects(list);
        if (!selectedId && list.length > 0) setSelectedId(list[0].id);
      })
      .catch(() => {});
  }, [selectedId]);

  const loadProjectIntelligence = useCallback(async (projectId: string) => {
    if (!projectId) return;
    setError(null);
    try {
      const [tr, cands] = await Promise.all([
        api.getTranscript(projectId),
        api.listCandidates(projectId),
      ]);
      setTranscript(tr);
      setCandidates(cands);
      setActiveIndex(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load intelligence data.");
    }
  }, []);

  useEffect(() => {
    if (selectedId) loadProjectIntelligence(selectedId);
  }, [selectedId, loadProjectIntelligence]);

  const seekTo = (sec: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = sec;
      videoRef.current.play().catch(() => {});
    }
  };

  const handleTranscribe = async () => {
    if (!selectedId) return;
    setBusy("transcribe");
    setError(null);
    try {
      const tr = await api.transcribeProject(selectedId);
      setTranscript(tr);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transcription failed.");
    } finally {
      setBusy(null);
    }
  };

  const handleDiscover = async () => {
    if (!selectedId) return;
    setBusy("discover");
    setError(null);
    try {
      const cands = await api.discoverClips(selectedId);
      setCandidates(cands);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Clip discovery failed.");
    } finally {
      setBusy(null);
    }
  };

  const handleBroll = async () => {
    if (!selectedId) return;
    setBusy("broll");
    setError(null);
    try {
      const res = await api.suggestBroll(selectedId);
      setBroll(res.suggestions || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "B-roll suggestion failed.");
    } finally {
      setBusy(null);
    }
  };

  const handleDecision = useCallback(
    async (id: string, status: "approved" | "rejected" | "suggested") => {
      await api.decideCandidate(id, status, selectedId);
      setCandidates((prev) => prev.map((c) => (c.id === id ? { ...c, status } : c)));
      if (status === "rejected") setLastRejectedId(id);
      else if (lastRejectedId === id) setLastRejectedId(null);
    },
    [lastRejectedId, selectedId]
  );

  const handleCreateClipAtPlayhead = () => {
    if (!selectedId) return;
    const start = Math.max(0, Number(currentTime.toFixed(1)));
    const maxDur = currentProject?.duration_seconds || start + 30;
    const end = Math.min(maxDur, start + 30);
    const created: ClipCandidate = {
      id: `clip-${Date.now()}`,
      project_id: selectedId,
      title: `Clip ${candidates.length + 1} (${formatDuration(start)}–${formatDuration(end)})`,
      rationale: "Created manually at playhead in Cutting Room.",
      start_seconds: start,
      end_seconds: end > start + 1 ? end : start + 15,
      intelligence_score: 0,
      score_breakdown: {},
      status: "approved",
    };
    const next = api.saveLocalCandidate(selectedId, created);
    setCandidates(next);
  };

  // Keyboard: J/K between clips, A approve, R reject
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === "INPUT" ||
        document.activeElement?.tagName === "TEXTAREA" ||
        candidates.length === 0
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === "j") {
        setActiveIndex((i) => Math.min(candidates.length - 1, i + 1));
      } else if (key === "k") {
        setActiveIndex((i) => Math.max(0, i - 1));
      } else if (key === "a") {
        const cur = candidates[activeIndex];
        if (cur) handleDecision(cur.id, "approved");
      } else if (key === "r") {
        const cur = candidates[activeIndex];
        if (cur) handleDecision(cur.id, "rejected");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [candidates, activeIndex, handleDecision]);

  const currentProject = projects.find((p) => p.id === selectedId);
  const primaryAsset = currentProject?.media_assets[0];
  const videoSrc =
    primaryAsset && primaryAsset.mime_type !== "video/external"
      ? mediaUrl(primaryAsset.file_url)
      : null;
  const ytId = extractYouTubeId(currentProject?.source_url);
  const duration = currentProject?.duration_seconds || 1;

  const filteredSegments = (transcript?.segments || []).filter((s) =>
    s.text.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  return (
    <AppShell>
      <div className="space-y-5">
        <PageHeader
          title="Clipper"
          subtitle="Transcribe source footage, inspect ranked moments, and approve clips for the editor."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                aria-label="Select project"
                className="h-9 rounded-control border border-line bg-panel px-3 text-xs text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-lime"
              >
                {projects.length === 0 && <option value="">No projects</option>}
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <Button
                variant="secondary"
                onClick={handleTranscribe}
                disabled={!selectedId || busy !== null}
              >
                {busy === "transcribe" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileText className="h-3.5 w-3.5" />
                )}
                Transcribe
              </Button>
              <Button
                variant="primary"
                onClick={handleDiscover}
                disabled={!selectedId || !transcript || busy !== null}
              >
                {busy === "discover" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Scissors className="h-3.5 w-3.5" />
                )}
                Find clips
              </Button>
              <Button
                variant="secondary"
                onClick={handleCreateClipAtPlayhead}
                disabled={!selectedId}
              >
                <Scissors className="h-3.5 w-3.5" />
                Cut 30s at playhead
              </Button>
              <Button
                variant="secondary"
                onClick={handleBroll}
                disabled={!selectedId || !transcript || busy !== null}
              >
                <Film className="h-3.5 w-3.5" />
                B-roll
              </Button>
            </div>
          }
        />

        {error && (
          <div className="flex items-center gap-2 rounded-panel border border-red-900/70 bg-red-950/30 px-4 py-3 text-xs text-red-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {/* Zone 1: Player + Suggested Moment Timeline Strip */}
        <div className="panel-surface rounded-panel p-4">
          {videoSrc ? (
            <video
              ref={videoRef}
              src={videoSrc}
              controls
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              className="aspect-video max-h-[340px] w-full rounded-control bg-black"
            />
          ) : ytId ? (
            <iframe
              src={`https://www.youtube.com/embed/${ytId}`}
              title={currentProject?.name || "YouTube preview"}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="aspect-video max-h-[340px] w-full rounded-control border-0 bg-black"
            />
          ) : (
            <div className="flex aspect-video max-h-[240px] w-full flex-col items-center justify-center rounded-control border border-dashed border-line bg-canvas text-muted">
              <Film className="h-7 w-7" />
              <span className="mt-2 text-xs">Select a project with an uploaded video to preview</span>
            </div>
          )}

          {candidates.length > 0 && (
            <div className="mt-3">
              <div className="mb-1 flex items-center justify-between text-[11px] text-muted">
                <span>Suggested moments strip</span>
                <span className="font-mono">Keys: J/K navigate · A approve · R reject</span>
              </div>
              <div className="relative h-5 w-full rounded-control border border-line bg-canvas">
                {candidates.map((c, idx) => {
                  const leftPct = Math.min(98, (c.start_seconds / duration) * 100);
                  const widthPct = Math.max(2, ((c.end_seconds - c.start_seconds) / duration) * 100);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      title={c.title}
                      onClick={() => {
                        setActiveIndex(idx);
                        seekTo(c.start_seconds);
                      }}
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                      className={`absolute bottom-0.5 top-0.5 rounded-[2px] transition-colors ${
                        idx === activeIndex ? "bg-lime" : "bg-white/25 hover:bg-white/45"
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Mobile Tab Switch */}
        <div className="lg:hidden">
          <Tabs
            items={[
              { id: "clips", label: `Clips (${candidates.length})` },
              { id: "transcript", label: "Transcript" },
            ]}
            value={mobileTab}
            onChange={setMobileTab}
          />
        </div>

        {/* Zones 2 & 3: Searchable Transcript + Ranked Clip Cards */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div
            className={`panel-surface rounded-panel p-4 lg:col-span-5 ${
              mobileTab === "transcript" ? "block" : "hidden lg:block"
            }`}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
                Transcript
              </h2>
              {transcript && (
                <span className="font-mono text-[11px] text-muted">
                  {transcript.language} · {transcript.segments.length} lines
                </span>
              )}
            </div>
            <div className="relative mb-3">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search transcript..."
                className="pl-8"
              />
            </div>

            {!transcript ? (
              <p className="py-10 text-center text-xs text-muted">
                Run Transcribe to generate timestamped speech segments.
              </p>
            ) : (
              <div className="max-h-[460px] space-y-1.5 overflow-y-auto pr-1">
                {filteredSegments.map((seg, i) => {
                  const isActive = currentTime >= seg.start && currentTime <= seg.end;
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => seekTo(seg.start)}
                      className={`w-full rounded-control border p-2.5 text-left text-xs transition-colors ${
                        isActive
                          ? "border-lime/50 bg-lime/10 text-ink"
                          : "border-line bg-canvas text-muted hover:border-white/20 hover:text-ink"
                      }`}
                    >
                      <span className="font-mono text-[10px] text-lime">
                        {formatDuration(seg.start)}
                      </span>
                      <p className="mt-0.5 text-ink">{seg.text}</p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div
            className={`space-y-3 lg:col-span-7 ${
              mobileTab === "clips" ? "block" : "hidden lg:block"
            }`}
          >
            {lastRejectedId && (
              <div className="flex items-center justify-between rounded-control border border-line bg-raised px-3 py-2 text-xs">
                <span className="text-muted">Clip rejected.</span>
                <button
                  type="button"
                  onClick={() => handleDecision(lastRejectedId, "suggested")}
                  className="inline-flex items-center gap-1 font-medium text-lime"
                >
                  <Undo2 className="h-3.5 w-3.5" /> Undo
                </button>
              </div>
            )}

            {candidates.some((c) => c.status === "approved") && (
              <div className="panel-surface rounded-panel border-lime/40 p-3">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-medium text-lime">
                    Approved tray ({candidates.filter((c) => c.status === "approved").length})
                  </span>
                  <Link
                    href={`/editor?projectId=${selectedId}`}
                    className="font-medium text-ink underline underline-offset-4 hover:text-lime"
                  >
                    Open in Editor
                  </Link>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {candidates
                    .filter((c) => c.status === "approved")
                    .map((c) => (
                      <span
                        key={c.id}
                        className="inline-flex items-center gap-1.5 rounded-clip border border-lime/30 bg-lime/10 px-2 py-1 text-[11px] text-ink"
                      >
                        <Check className="h-3 w-3 text-lime" />
                        <span className="max-w-[160px] truncate">{c.title}</span>
                      </span>
                    ))}
                </div>
              </div>
            )}

            {candidates.length === 0 ? (
              <EmptyState
                icon={Scissors}
                title="No clip candidates yet"
                description="Transcribe the video first, then click Find clips to discover standalone moments."
              />
            ) : (
              candidates.map((c, idx) => {
                if (c.status === "rejected") return null;
                const expanded = !!expandedScores[c.id];
                return (
                  <div
                    key={c.id}
                    onClick={() => setActiveIndex(idx)}
                    className={`panel-surface rounded-panel p-4 transition-colors ${
                      idx === activeIndex ? "border-lime/60" : ""
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-semibold text-ink">{c.title}</h3>
                        <p className="mt-0.5 font-mono text-[11px] text-muted">
                          {formatDuration(c.start_seconds)} – {formatDuration(c.end_seconds)} (
                          {Math.round(c.end_seconds - c.start_seconds)}s) · Score{" "}
                          <span className="text-lime">{Math.round(c.intelligence_score)}</span>
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[10px]">
                          <span className="text-muted">Trim:</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCandidates((prev) =>
                                prev.map((x) =>
                                  x.id === c.id
                                    ? { ...x, start_seconds: Math.max(0, x.start_seconds - 1) }
                                    : x
                                )
                              );
                            }}
                            className="rounded border border-line bg-canvas px-1.5 py-0.5 font-mono text-muted hover:text-ink"
                          >
                            Start -1s
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCandidates((prev) =>
                                prev.map((x) =>
                                  x.id === c.id
                                    ? { ...x, end_seconds: x.end_seconds + 1 }
                                    : x
                                )
                              );
                            }}
                            className="rounded border border-line bg-canvas px-1.5 py-0.5 font-mono text-muted hover:text-ink"
                          >
                            End +1s
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={(e) => {
                            e.stopPropagation();
                            seekTo(c.start_seconds);
                          }}
                        >
                          <Play className="h-3.5 w-3.5" /> Preview
                        </Button>
                        <Button
                          size="sm"
                          variant={c.status === "approved" ? "primary" : "secondary"}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDecision(c.id, "approved");
                          }}
                        >
                          <Check className="h-3.5 w-3.5" />
                          {c.status === "approved" ? "Approved" : "Approve"}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label="Reject clip"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDecision(c.id, "rejected");
                          }}
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                        {c.status === "approved" && (
                          <Link href={`/editor?projectId=${c.project_id}`}>
                            <Button size="sm" variant="primary">
                              Edit
                            </Button>
                          </Link>
                        )}
                      </div>
                    </div>

                    <p className="mt-2 text-xs text-muted">{c.rationale}</p>

                    {c.score_breakdown && Object.keys(c.score_breakdown).length > 0 && (
                      <div className="mt-3 border-t border-line pt-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpandedScores((prev) => ({ ...prev, [c.id]: !prev[c.id] }));
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-muted hover:text-ink"
                        >
                          Score breakdown
                          {expanded ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </button>
                        {expanded && (
                          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                            {Object.entries(c.score_breakdown).map(([k, v]) => (
                              <div key={k} className="text-[11px]">
                                <span className="capitalize text-muted">
                                  {k.replace(/_/g, " ")}:{" "}
                                </span>
                                <span className="font-mono text-ink">{v}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {broll.length > 0 && (
              <div className="panel-surface rounded-panel p-4">
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
                  B-roll suggestions
                </h3>
                <div className="space-y-2">
                  {broll.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-control border border-line bg-canvas p-2.5 text-xs"
                    >
                      <div className="font-medium text-ink">
                        {String(item.topic || "Visual cue")}
                      </div>
                      <div className="mt-0.5 text-muted">{String(item.search_prompt || "")}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}

export default function ClipperPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <ClipperWorkspace />
    </Suspense>
  );
}
