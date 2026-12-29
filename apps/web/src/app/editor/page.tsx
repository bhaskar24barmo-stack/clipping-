"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Download,
  Film,
  Grid,
  HelpCircle,
  Lock,
  Maximize2,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  Plus,
  Redo2,
  Save,
  Scissors,
  Send,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { CaptionsPanel } from "@/components/editor/CaptionsPanel";
import { CutsZoomsPanel } from "@/components/editor/CutsZoomsPanel";
import { EffectsLooksPanel } from "@/components/editor/EffectsLooksPanel";
import { RemotionClipPreview } from "@/components/editor/RemotionClipPreview";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/ToastProvider";
import { api, mediaUrl } from "@/lib/api";
import {
  CAPTION_PRESETS as REMOTION_CAPTION_PRESETS,
  type CaptionStyleConfig,
} from "@/lib/caption-presets";
import {
  EditPlanSchema,
  type CaptionSegment as PlanCaptionSegment,
  type EditPlan,
} from "@/lib/edit-plan";
import { getCurrentUser, queueExportJob, saveEditPlan } from "@/lib/supabase-studio";
import { extractYouTubeId, formatDuration } from "@/lib/format";
import {
  CaptionSegment,
  EditingTrack,
  Project,
  StylePreset,
  TrackItem,
} from "@/lib/types";

const LEFT_TABS = [
  { id: "Media", label: "Media" },
  { id: "Captions", label: "Captions" },
  { id: "Cuts", label: "Cuts" },
  { id: "Effects", label: "Effects" },
  { id: "Text", label: "Text" },
  { id: "Styles", label: "Styles" },
  { id: "Brand", label: "Brand" },
] as const;

const CAPTION_PRESETS = [
  "pop",
  "fade",
  "slide",
  "bounce",
  "typewriter",
  "highlight",
  "scale-emphasis",
];

const CLIP_TEMPLATES = [
  { id: "podcast-hook", name: "Podcast Hook", style: "cinematic", caption: "pop", zoom: 1.08 },
  { id: "founder-story", name: "Founder Story", style: "documentary", caption: "fade", zoom: 1.04 },
  { id: "key-takeaway", name: "Key Takeaway", style: "educational", caption: "highlight", zoom: 1.1 },
  { id: "kinetic-social", name: "Kinetic Social", style: "social-creator", caption: "bounce", zoom: 1.14 },
];

function EditorWorkspace() {
  const searchParams = useSearchParams();
  const initialProjectId = searchParams.get("projectId") || "";
  const { pushToast } = useToast();

  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>(initialProjectId);
  const [styles, setStyles] = useState<StylePreset[]>([]);

  const [leftTab, setLeftTab] = useState<(typeof LEFT_TABS)[number]["id"]>("Media");
  const [rightTab, setRightTab] = useState<"properties" | "director">("properties");
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [timelineHeight, setTimelineHeight] = useState(280);
  const [safeGuides, setSafeGuides] = useState(false);
  const [zoomFx, setZoomFx] = useState<number>(1);
  const [vignetteFx, setVignetteFx] = useState(false);
  const [grainFx, setGrainFx] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const [aspectRatio, setAspectRatio] = useState("9:16");
  const [styleSlug, setStyleSlug] = useState("cinematic");
  const [duration, setDuration] = useState(30);
  const [tracks, setTracks] = useState<EditingTrack[]>([]);
  const [captions, setCaptions] = useState<CaptionSegment[]>([]);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const [dirty, setDirty] = useState(false);

  const [history, setHistory] = useState<{ tracks: EditingTrack[]; captions: CaptionSegment[] }[]>([]);
  const [future, setFuture] = useState<{ tracks: EditingTrack[]; captions: CaptionSegment[] }[]>([]);

  const [selectedItem, setSelectedItem] = useState<{ trackId: string; itemId: string } | null>(null);
  const [playhead, setPlayhead] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [zoom, setZoom] = useState(24);
  const [waveformPeaks, setWaveformPeaks] = useState<number[]>([]);

  // AI Director
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiProposal, setAiProposal] = useState<{
    summary: string;
    actions: Record<string, unknown>;
  } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    mode: "move" | "trim-start" | "trim-end";
    trackId: string;
    itemId: string;
    startX: number;
    origStart: number;
    origDuration: number;
  } | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    Promise.all([api.listProjects(), api.listStyles()])
      .then(([projList, styleList]) => {
        setProjects(projList);
        setStyles(styleList);
        if (!selectedProjectId && projList.length > 0) {
          setSelectedProjectId(projList[0].id);
        }
      })
      .catch(() => {});
  }, [selectedProjectId]);

  const loadEditor = useCallback(async (projectId: string) => {
    if (!projectId) return;
    try {
      const state = await api.getEditorState(projectId);
      setAspectRatio(state.aspect_ratio);
      setStyleSlug(state.style_slug);
      setDuration(Math.max(10, state.duration_seconds || 30));
      setTracks(state.tracks);
      setCaptions(state.captions);
      const snap = state.state_snapshot || {};
      if (typeof snap.zoomFx === "number") setZoomFx(snap.zoomFx);
      if (typeof snap.vignetteFx === "boolean") setVignetteFx(snap.vignetteFx);
      if (typeof snap.grainFx === "boolean") setGrainFx(snap.grainFx);
      setHistory([]);
      setFuture([]);
      setPlayhead(0);
      setDirty(false);
      setSaveState("idle");
    } catch {
      setSaveState("failed");
    }
  }, []);

  useEffect(() => {
    if (selectedProjectId) loadEditor(selectedProjectId);
  }, [selectedProjectId, loadEditor]);

  const currentProject = projects.find((p) => p.id === selectedProjectId);
  const videoAsset = currentProject?.media_assets[0];
  const videoUrl =
    videoAsset && videoAsset.mime_type !== "video/external"
      ? mediaUrl(videoAsset.file_url)
      : null;
  const ytId = extractYouTubeId(currentProject?.source_url);

  // Decode real audio waveform peaks from loaded media (zero fake waveforms)
  useEffect(() => {
    if (!videoUrl) {
      setWaveformPeaks([]);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(videoUrl);
        const buf = await res.arrayBuffer();
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const audio = await ctx.decodeAudioData(buf);
        if (cancelled) return;
        const data = audio.getChannelData(0);
        const buckets = 96;
        const step = Math.max(1, Math.floor(data.length / buckets));
        const peaks: number[] = [];
        for (let i = 0; i < buckets; i++) {
          let max = 0;
          const start = i * step;
          for (let j = 0; j < step && start + j < data.length; j += 16) {
            const v = Math.abs(data[start + j]);
            if (v > max) max = v;
          }
          peaks.push(Math.max(0.08, Math.min(1, max)));
        }
        setWaveformPeaks(peaks);
        ctx.close().catch(() => {});
      } catch {
        if (!cancelled) setWaveformPeaks([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [videoUrl]);

  const seekTo = useCallback(
    (time: number) => {
      const clamped = Number(Math.max(0, Math.min(duration, time)).toFixed(2));
      setPlayhead(clamped);
      if (videoRef.current && Math.abs(videoRef.current.currentTime - clamped) > 0.12) {
        videoRef.current.currentTime = clamped;
      }
    },
    [duration]
  );

  useEffect(() => {
    if (!playing) return;
    if (videoRef.current && videoRef.current.readyState >= 1) return;
    const timer = setInterval(() => {
      setPlayhead((prev) => {
        const next = prev + 0.1;
        if (next >= duration) {
          setPlaying(false);
          return 0;
        }
        return Number(next.toFixed(2));
      });
    }, 100);
    return () => clearInterval(timer);
  }, [playing, duration]);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (playing && vid.paused) vid.play().catch(() => {});
    else if (!playing && !vid.paused) vid.pause();
  }, [playing]);

  const pushHistory = useCallback(
    (nextTracks: EditingTrack[], nextCaptions: CaptionSegment[]) => {
      setHistory((h) => [...h.slice(-25), { tracks, captions }]);
      setFuture([]);
      setTracks(nextTracks);
      setCaptions(nextCaptions);
      setDirty(true);
    },
    [tracks, captions]
  );

  const handleUndo = useCallback(() => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setFuture((f) => [{ tracks, captions }, ...f]);
    setHistory((h) => h.slice(0, -1));
    setTracks(prev.tracks);
    setCaptions(prev.captions);
    setDirty(true);
  }, [history, tracks, captions]);

  const handleRedo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[0];
    setHistory((h) => [...h, { tracks, captions }]);
    setFuture((f) => f.slice(1));
    setTracks(next.tracks);
    setCaptions(next.captions);
    setDirty(true);
  }, [future, tracks, captions]);

  const [captionStyle, setCaptionStyle] = useState<CaptionStyleConfig>(
    REMOTION_CAPTION_PRESETS[0].style
  );
  const [wordHighlights, setWordHighlights] = useState<Record<string, PlanCaptionSegment["words"]>>({});
  const [planOverrides, setPlanOverrides] = useState<Partial<EditPlan>>({});
  const [beforeAfter, setBeforeAfter] = useState(false);
  const [reframing, setReframing] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [mobileSheet, setMobileSheet] = useState<"Captions" | "Cuts" | "Effects" | "Text" | "Styles" | null>(null);

  const currentEditPlan = useMemo<EditPlan>(() => {
    const videoTrack = tracks.find((t) => t.track_type === "video");
    const textTrack = tracks.find((t) => t.track_type === "text");
    const cuts = (videoTrack?.items || []).map((item, idx) => ({
      id: item.id || `cut-${idx}`,
      start: Math.max(0, item.start),
      end: Math.max(item.start + 0.1, item.start + item.duration),
      sourceStart: Math.max(0, item.start),
      sourceEnd: Math.max(item.start + 0.1, item.start + item.duration),
    }));
    const textOverlays = (textTrack?.items || []).map((item, idx) => ({
      id: item.id || `txt-${idx}`,
      text: item.label || "Text",
      start: Math.max(0, item.start),
      end: Math.max(item.start + 0.1, item.start + item.duration),
      x: 0.5,
      y: 0.15,
      fontSize: item.fontSize || 38,
      color: item.color || "#F4F4F5",
      fontFamily: "Bricolage Grotesque, Noto Sans Devanagari, sans-serif",
    }));
    const mappedCaptions = captions.map((c) => ({
      id: c.id,
      text: c.text,
      start: Math.max(0, c.start_seconds),
      end: Math.max(c.start_seconds + 0.1, c.end_seconds),
      words: wordHighlights[c.id] || [],
    }));
    return EditPlanSchema.parse({
      version: 1,
      projectId: selectedProjectId || "preview",
      aspectRatio: (aspectRatio === "1:1" || aspectRatio === "16:9" ? aspectRatio : "9:16"),
      fps: 30,
      durationSeconds: Math.max(1, duration),
      cuts:
        planOverrides.cuts && planOverrides.cuts.length > 0
          ? planOverrides.cuts
          : cuts.length > 0
          ? cuts
          : [{ id: "cut-0", start: 0, end: Math.max(1, duration), sourceStart: 0, sourceEnd: Math.max(1, duration) }],
      captions: planOverrides.captions ?? mappedCaptions,
      captionStyle,
      cropKeyframes: planOverrides.cropKeyframes ?? [],
      zooms:
        planOverrides.zooms ??
        (zoomFx > 1
          ? [
              {
                id: "zoom-fx",
                type: "slow-push",
                start: 0,
                end: Math.max(1, duration),
                scale: zoomFx,
                x: 0.5,
                y: 0.45,
              },
            ]
          : []),
      effects: planOverrides.effects ?? [
        ...(vignetteFx ? [{ id: "fx-vig", type: "vignette" as const, start: 0, end: Math.max(1, duration), intensity: 0.6 }] : []),
        ...(grainFx ? [{ id: "fx-grain", type: "film-grain" as const, start: 0, end: Math.max(1, duration), intensity: 0.4 }] : []),
      ],
      color: planOverrides.color,
      transitions: planOverrides.transitions ?? [],
      textOverlays,
      audio: planOverrides.audio,
      layout: planOverrides.layout,
    });
  }, [selectedProjectId, aspectRatio, duration, tracks, captions, captionStyle, wordHighlights, planOverrides, zoomFx, vignetteFx, grainFx]);

  const handleSave = useCallback(async () => {
    if (!selectedProjectId) return;
    setSaveState("saving");
    try {
      await api.saveEditorState(selectedProjectId, {
        aspect_ratio: aspectRatio,
        style_slug: styleSlug,
        duration_seconds: duration,
        tracks,
        captions,
        state_snapshot: { zoomFx, vignetteFx, grainFx },
      });
      const sbUser = await getCurrentUser().catch(() => null);
      if (sbUser) {
        await saveEditPlan({
          projectId: selectedProjectId,
          plan: currentEditPlan,
        }).catch(() => {});
      }
      setDirty(false);
      setSaveState("saved");
    } catch {
      setSaveState("failed");
    }
  }, [selectedProjectId, aspectRatio, styleSlug, duration, tracks, captions, zoomFx, vignetteFx, grainFx, currentEditPlan]);

  useEffect(() => {
    if (!dirty || !selectedProjectId) return;
    const t = setTimeout(() => {
      handleSave();
    }, 1600);
    return () => clearTimeout(t);
  }, [dirty, selectedProjectId, handleSave]);

  const handleSplitSelected = useCallback(() => {
    // Split selected item, or if none selected, the first unlocked clip under the playhead
    let target = selectedItem;
    if (!target) {
      for (const t of tracks) {
        if (t.is_locked) continue;
        const hit = t.items.find(
          (i) => playhead > i.start + 0.15 && playhead < i.start + i.duration - 0.15
        );
        if (hit) {
          target = { trackId: t.id, itemId: hit.id };
          break;
        }
      }
    }
    if (!target) return;

    const nextTracks = tracks.map((t) => {
      if (t.id !== target!.trackId || t.is_locked) return t;
      const newItems: TrackItem[] = [];
      for (const item of t.items) {
        if (
          item.id === target!.itemId &&
          playhead > item.start + 0.15 &&
          playhead < item.start + item.duration - 0.15
        ) {
          const leftDur = Number((playhead - item.start).toFixed(2));
          const rightDur = Number((item.duration - leftDur).toFixed(2));
          newItems.push({ ...item, duration: leftDur });
          newItems.push({
            ...item,
            id: `${item.id}-split-${Date.now()}`,
            start: playhead,
            duration: rightDur,
          });
        } else {
          newItems.push(item);
        }
      }
      return { ...t, items: newItems };
    });
    pushHistory(nextTracks, captions);
  }, [selectedItem, tracks, playhead, captions, pushHistory]);

  const handleDeleteSelected = useCallback(() => {
    if (!selectedItem) return;
    const nextTracks = tracks.map((t) =>
      t.id === selectedItem.trackId && !t.is_locked
        ? { ...t, items: t.items.filter((i) => i.id !== selectedItem.itemId) }
        : t
    );
    pushHistory(nextTracks, captions);
    setSelectedItem(null);
  }, [selectedItem, tracks, captions, pushHistory]);

  // rAF-driven drag & trim with snapping to playhead / 0.5s grid
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        const deltaSec = (e.clientX - drag.startX) / zoom;
        const snap = (val: number) => {
          if (Math.abs(val - playhead) < 0.25) return playhead;
          return Math.round(val * 2) / 2;
        };
        setTracks((prev) =>
          prev.map((t) => {
            if (t.id !== drag.trackId) return t;
            return {
              ...t,
              items: t.items.map((item) => {
                if (item.id !== drag.itemId) return item;
                if (drag.mode === "move") {
                  return { ...item, start: Math.max(0, snap(drag.origStart + deltaSec)) };
                }
                if (drag.mode === "trim-start") {
                  const maxStart = drag.origStart + drag.origDuration - 0.5;
                  const newStart = Math.max(0, Math.min(maxStart, snap(drag.origStart + deltaSec)));
                  const newDur = Number((drag.origStart + drag.origDuration - newStart).toFixed(2));
                  return { ...item, start: newStart, duration: Math.max(0.5, newDur) };
                }
                return { ...item, duration: Math.max(0.5, snap(drag.origDuration + deltaSec)) };
              }),
            };
          })
        );
      });
    };
    const onUp = () => {
      if (!dragRef.current) return;
      dragRef.current = null;
      setDirty(true);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [zoom, playhead]);

  // Keyboard shortcuts (never fire while typing)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "?") {
        e.preventDefault();
        setShortcutsOpen((o) => !o);
      } else if (e.code === "Space") {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        handleDeleteSelected();
      } else if (e.key.toLowerCase() === "s" && !e.ctrlKey && !e.metaKey) {
        handleSplitSelected();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleUndo, handleRedo, handleDeleteSelected, handleSplitSelected]);

  const handleExport = async () => {
    if (!selectedProjectId) return;
    try {
      await handleSave();
      const sbUser = await getCurrentUser().catch(() => null);
      if (sbUser) {
        const saved = await saveEditPlan({
          projectId: selectedProjectId,
          plan: currentEditPlan,
          label: "Pre-export snapshot",
        });
        await queueExportJob({
          projectId: selectedProjectId,
          editPlanId: saved.id,
        });
        pushToast({
          title: `Remotion MP4 render queued (${aspectRatio})`,
          tone: "info",
          href: "/exports",
          actionLabel: "Open Exports",
        });
        return;
      }
      const job = await api.queueRender({
        project_id: selectedProjectId,
        aspect_ratio: aspectRatio,
        fps: 30,
      });
      pushToast({
        title: `Render queued (${job.aspect_ratio})`,
        tone: "info",
        href: "/exports",
        actionLabel: "Open Exports",
      });
    } catch (err) {
      pushToast({
        title: err instanceof Error ? err.message : "Failed to queue render.",
        tone: "error",
      });
    }
  };

  const handleAddTextOverlay = () => {
    const nextTracks = tracks.map((t) =>
      t.track_type === "text"
        ? {
            ...t,
            items: [
              ...t.items,
              {
                id: `txt-${Date.now()}`,
                label: "Text overlay",
                start: playhead,
                duration: 4,
                opacity: 1,
                scale: 1,
                color: "#ffffff",
                fontSize: 22,
              },
            ],
          }
        : t
    );
    pushHistory(nextTracks, captions);
  };

  const handleAutoCaptions = async () => {
    if (!selectedProjectId) return;
    setSaveState("saving");
    try {
      let tr = await api.getTranscript(selectedProjectId);
      if (!tr) {
        tr = await api.transcribeProject(selectedProjectId);
      }
      if (!tr || !tr.segments || tr.segments.length === 0) {
        pushToast({
          title: "No speech segments found in transcript.",
          tone: "error",
        });
        setSaveState("idle");
        return;
      }
      const generated: CaptionSegment[] = tr.segments
        .filter((s) => s.text.trim().length > 0)
        .slice(0, 80)
        .map((s, idx) => ({
          id: `auto-cap-${Date.now()}-${idx}`,
          start_seconds: Number(s.start.toFixed(2)),
          end_seconds: Number(Math.max(s.start + 0.5, s.end).toFixed(2)),
          text: s.text.trim(),
          words: [],
          animation_preset: "pop",
          style_config: { color: "#ffffff", fontSize: 22 },
        }));
      pushHistory(tracks, generated);
      pushToast({
        title: `Generated ${generated.length} synced captions.`,
        tone: "success",
      });
    } catch (err) {
      pushToast({
        title: err instanceof Error ? err.message : "Auto-captions failed.",
        tone: "error",
      });
      setSaveState("failed");
    }
  };

  const handleAddCaption = () => {
    const nextCap: CaptionSegment = {
      id: `cap-${Date.now()}`,
      start_seconds: playhead,
      end_seconds: Number((playhead + 3).toFixed(2)),
      text: "New caption line",
      words: [],
      animation_preset: "pop",
      style_config: { color: "#ffffff", fontSize: 22 },
    };
    pushHistory(tracks, [...captions, nextCap]);
  };

  const handleAskDirector = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProjectId || !aiPrompt.trim()) return;
    setAiLoading(true);
    try {
      const res = await api.runAIDirector(selectedProjectId, {
        instruction: aiPrompt.trim(),
        current_style_slug: styleSlug,
        current_caption_preset: captions[0]?.animation_preset || "pop",
      });
      setAiProposal(res);
    } catch (err) {
      pushToast({
        title: err instanceof Error ? err.message : "AI Director failed.",
        tone: "error",
      });
    } finally {
      setAiLoading(false);
    }
  };

  const applyAiProposal = () => {
    if (!aiProposal) return;
    const actions = aiProposal.actions || {};
    if (typeof actions.style_slug === "string") setStyleSlug(actions.style_slug);
    const nextCaptions = captions.map((c) => ({
      ...c,
      animation_preset:
        typeof actions.caption_animation === "string"
          ? actions.caption_animation
          : c.animation_preset,
      style_config: {
        ...c.style_config,
        ...(typeof actions.caption_color === "string" ? { color: actions.caption_color } : {}),
        ...(typeof actions.caption_font_size === "number"
          ? { fontSize: actions.caption_font_size }
          : {}),
      },
    }));
    pushHistory(tracks, nextCaptions);
    setAiProposal(null);
    setAiPrompt("");
  };

  const activeCaption = captions.find(
    (c) => playhead >= c.start_seconds && playhead <= c.end_seconds
  );

  const selectedTrackItem = selectedItem
    ? tracks
        .find((t) => t.id === selectedItem.trackId)
        ?.items.find((i) => i.id === selectedItem.itemId) || null
    : null;

  const updateSelectedItemProp = (patch: Partial<TrackItem>) => {
    if (!selectedItem) return;
    setTracks((prev) =>
      prev.map((t) =>
        t.id === selectedItem.trackId
          ? {
              ...t,
              items: t.items.map((i) =>
                i.id === selectedItem.itemId ? { ...i, ...patch } : i
              ),
            }
          : t
      )
    );
    setDirty(true);
  };

  const audioTrackMuted = tracks.some((t) => t.track_type === "audio" && t.is_muted);
  const ticks = Array.from({ length: Math.ceil(duration / 5) + 1 }, (_, i) => i * 5);

  return (
    <AppShell fullBleed>
      <div className="flex h-[calc(100vh-5.5rem)] flex-col gap-3">
        {/* Top Editor Toolbar */}
        <div className="panel-surface flex flex-wrap items-center justify-between gap-2 rounded-panel px-3 py-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLeftOpen((o) => !o)}
              aria-label="Toggle left panel"
              className="hidden rounded-control p-1.5 text-muted hover:bg-white/[0.06] hover:text-ink lg:inline-flex"
            >
              {leftOpen ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeftOpen className="h-4 w-4" />}
            </button>
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              aria-label="Select project"
              className="h-8 rounded-control border border-line bg-canvas px-2.5 text-xs text-ink focus:outline-none"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <div className="inline-flex rounded-control border border-line bg-canvas p-0.5">
              {(["9:16", "16:9", "1:1"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setAspectRatio(r);
                    setDirty(true);
                  }}
                  className={`rounded-[4px] px-2 py-1 font-mono text-[11px] ${
                    aspectRatio === r ? "bg-raised text-lime" : "text-muted hover:text-ink"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setSafeGuides((g) => !g)}
              className={`hidden items-center gap-1 rounded-control border px-2 py-1 text-[11px] sm:inline-flex ${
                safeGuides
                  ? "border-lime/50 bg-lime/10 text-lime"
                  : "border-line bg-canvas text-muted hover:text-ink"
              }`}
            >
              <Grid className="h-3 w-3" /> Safe area
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="mr-2 font-mono text-[11px] text-muted">
              {saveState === "saving"
                ? "Saving..."
                : saveState === "saved"
                ? "Saved"
                : saveState === "failed"
                ? "Save failed"
                : dirty
                ? "Unsaved"
                : ""}
            </span>
            <Button size="sm" variant="ghost" onClick={handleUndo} disabled={history.length === 0} title="Undo (Ctrl+Z)">
              <Undo2 className="h-3.5 w-3.5" />
            </Button>
            <Button size="sm" variant="ghost" onClick={handleRedo} disabled={future.length === 0} title="Redo (Ctrl+Y)">
              <Redo2 className="h-3.5 w-3.5" />
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setShortcutsOpen(true)} title="Shortcuts (?)">
              <HelpCircle className="h-3.5 w-3.5" />
            </Button>
            <Button size="sm" variant="secondary" onClick={handleSave} disabled={!selectedProjectId}>
              <Save className="h-3.5 w-3.5" /> Save
            </Button>
            <Button size="sm" variant="primary" onClick={handleExport} disabled={!selectedProjectId}>
              <Download className="h-3.5 w-3.5" /> Export
            </Button>
            <button
              type="button"
              onClick={() => setRightOpen((o) => !o)}
              aria-label="Toggle right panel"
              className="hidden rounded-control p-1.5 text-muted hover:bg-white/[0.06] hover:text-ink lg:inline-flex"
            >
              {rightOpen ? <PanelRightClose className="h-4 w-4" /> : <PanelRightOpen className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Main Studio Grid */}
        <div className="flex min-h-0 flex-1 gap-3">
          {/* LEFT PANEL (280px) */}
          {leftOpen && (
            <aside className="panel-surface hidden w-[280px] shrink-0 flex-col overflow-hidden rounded-panel lg:flex">
              <div className="flex overflow-x-auto border-b border-line px-1">
                {LEFT_TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setLeftTab(t.id)}
                    className={`shrink-0 px-2.5 py-2.5 text-[11px] font-medium ${
                      leftTab === t.id
                        ? "border-b-2 border-lime text-ink"
                        : "text-muted hover:text-ink"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="flex-1 space-y-3 overflow-y-auto p-3 text-xs">
                {leftTab === "Media" && (
                  <div className="space-y-2">
                    {currentProject?.media_assets.map((m) => (
                      <div key={m.id} className="rounded-control border border-line bg-canvas p-2.5">
                        <div className="truncate font-medium text-ink">{m.original_filename}</div>
                        <div className="mt-0.5 font-mono text-[10px] text-muted">
                          {formatDuration(m.duration_seconds)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {leftTab === "Captions" && (
                  <CaptionsPanel
                    captions={currentEditPlan.captions}
                    captionStyle={captionStyle}
                    onChangeStyle={(next) => {
                      setCaptionStyle(next);
                      setDirty(true);
                    }}
                    onChangeCaptions={(nextSegs) => {
                      const nextHighlights: Record<string, PlanCaptionSegment["words"]> = {};
                      setCaptions((prev) =>
                        nextSegs.map((seg, idx) => {
                          nextHighlights[seg.id] = seg.words;
                          const existing = prev.find((p) => p.id === seg.id);
                          return (
                            existing
                              ? { ...existing, text: seg.text, start_seconds: seg.start, end_seconds: seg.end }
                              : {
                                  id: seg.id,
                                  text: seg.text,
                                  start_seconds: seg.start,
                                  end_seconds: seg.end,
                                  words: seg.words as unknown as Record<string, unknown>[],
                                  animation_preset: captionStyle.preset,
                                  style_config: captionStyle as unknown as Record<string, unknown>,
                                  order_index: idx,
                                }
                          );
                        })
                      );
                      setWordHighlights(nextHighlights);
                      setDirty(true);
                    }}
                    onAddCaptionAtPlayhead={handleAddCaption}
                    onAutoGenerateCaptions={handleAutoCaptions}
                  />
                )}
                {leftTab === "Cuts" && (
                  <CutsZoomsPanel
                    plan={currentEditPlan}
                    playhead={playhead}
                    reframing={reframing}
                    onUpdatePlan={(updater) => {
                      const next = updater(currentEditPlan);
                      setPlanOverrides((prev) => ({
                        ...prev,
                        cuts: next.cuts,
                        captions: next.captions,
                        cropKeyframes: next.cropKeyframes,
                        zooms: next.zooms,
                      }));
                      setDirty(true);
                    }}
                    onAutoReframe={async () => {
                      if (!selectedProjectId) return;
                      setReframing(true);
                      try {
                        const res = await api.autoReframe(selectedProjectId);
                        setPlanOverrides((prev) => ({ ...prev, cropKeyframes: res.cropKeyframes }));
                        setDirty(true);
                        pushToast({ title: `Tracked ${res.cropKeyframes.length} face keyframes`, tone: "success" });
                      } catch (err) {
                        pushToast({ title: err instanceof Error ? err.message : "Auto-reframe failed", tone: "error" });
                      } finally {
                        setReframing(false);
                      }
                    }}
                  />
                )}
                {leftTab === "Effects" && (
                  <EffectsLooksPanel
                    plan={currentEditPlan}
                    playhead={playhead}
                    beforeAfter={beforeAfter}
                    onToggleBeforeAfter={() => setBeforeAfter((b) => !b)}
                    aiBusy={aiBusy}
                    onUpdatePlan={(updater) => {
                      const next = updater(currentEditPlan);
                      setPlanOverrides((prev) => ({
                        ...prev,
                        effects: next.effects,
                        color: next.color,
                        transitions: next.transitions,
                        audio: next.audio,
                        layout: next.layout,
                      }));
                      setDirty(true);
                    }}
                    onOneClickEdit={async (intensity) => {
                      if (!selectedProjectId) return;
                      setAiBusy(true);
                      try {
                        const res = await api.oneClickEdit(selectedProjectId, intensity);
                        setPlanOverrides((prev) => ({
                          ...prev,
                          cropKeyframes: res.cropKeyframes,
                          zooms: res.zooms,
                          color: {
                            ...currentEditPlan.color,
                            look: res.look as EditPlan["color"]["look"],
                            strength: res.lookStrength,
                          },
                        }));
                        setDirty(true);
                        pushToast({ title: `Applied ${intensity} AI edit`, tone: "success" });
                      } catch (err) {
                        pushToast({ title: err instanceof Error ? err.message : "One-click AI edit failed", tone: "error" });
                      } finally {
                        setAiBusy(false);
                      }
                    }}
                    onStyleMatchFile={async (file) => {
                      setAiBusy(true);
                      try {
                        const { preset } = await api.styleMatch(file);
                        const matched = REMOTION_CAPTION_PRESETS.find((p) => p.slug === preset.caption_preset);
                        if (matched) setCaptionStyle({ ...matched.style, wordsPerLine: preset.words_per_line });
                        setPlanOverrides((prev) => ({
                          ...prev,
                          color: {
                            ...currentEditPlan.color,
                            look: preset.look as EditPlan["color"]["look"],
                            strength: preset.look_strength,
                          },
                        }));
                        setDirty(true);
                        pushToast({ title: "Style matched from reference video", tone: "success" });
                      } catch (err) {
                        pushToast({ title: err instanceof Error ? err.message : "Style match failed", tone: "error" });
                      } finally {
                        setAiBusy(false);
                      }
                    }}
                  />
                )}
                {leftTab === "Text" && (
                  <Button variant="secondary" size="sm" onClick={handleAddTextOverlay} className="w-full">
                    <Type className="h-3.5 w-3.5" /> Add text overlay
                  </Button>
                )}
                {leftTab === "Styles" && (
                  <div className="space-y-3">
                    <div>
                      <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
                        Clip Templates
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {CLIP_TEMPLATES.map((tpl) => (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => {
                              setStyleSlug(tpl.style);
                              setZoomFx(tpl.zoom);
                              const nextCaps = captions.map((c) => ({
                                ...c,
                                animation_preset: tpl.caption,
                              }));
                              pushHistory(tracks, nextCaps);
                            }}
                            className="rounded-control border border-line bg-canvas p-2 text-left transition-colors hover:border-lime/60"
                          >
                            <div className="text-[11px] font-medium text-ink">{tpl.name}</div>
                            <div className="font-mono text-[10px] text-lime">{tpl.zoom}x · {tpl.caption}</div>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-2 border-t border-line pt-2">
                      {styles.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setStyleSlug(s.slug);
                            setDirty(true);
                          }}
                          className={`w-full rounded-control border p-2.5 text-left ${
                            styleSlug === s.slug ? "border-lime bg-raised" : "border-line bg-canvas"
                          }`}
                        >
                          <div className="font-medium text-ink">{s.name}</div>
                          <div className="mt-1 inline-block rounded bg-black/80 px-2 py-0.5 text-[10px] text-lime">
                            Sample caption preview
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {leftTab === "Brand" && (
                  <div className="space-y-2">
                    <p className="text-[11px] text-muted">Caption brand accent color:</p>
                    <div className="flex flex-wrap gap-2">
                      {["#FFFFFF", "#C6FF3E", "#F59E0B", "#38BDF8"].map((col) => (
                        <button
                          key={col}
                          type="button"
                          onClick={() => {
                            const nextCaps = captions.map((c) => ({
                              ...c,
                              style_config: { ...c.style_config, color: col },
                            }));
                            pushHistory(tracks, nextCaps);
                          }}
                          className="h-6 w-6 rounded-full border border-white/20"
                          style={{ backgroundColor: col }}
                          aria-label={`Set caption color ${col}`}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </aside>
          )}

          {/* CENTER: PREVIEW */}
          <div
            ref={previewContainerRef}
            className="flex min-w-0 flex-1 flex-col items-center justify-between rounded-panel border border-line bg-black p-4"
          >
            <div className="flex w-full flex-1 items-center justify-center overflow-hidden">
              {videoUrl ? (
                <RemotionClipPreview
                  plan={currentEditPlan}
                  videoSrc={videoUrl}
                  safeArea={safeGuides}
                  beforeAfter={beforeAfter}
                />
              ) : (
                <div
                  className={`relative flex items-center justify-center overflow-hidden rounded-clip border border-line bg-canvas ${
                    aspectRatio === "9:16"
                      ? "aspect-[9/16] h-full max-h-[380px]"
                      : aspectRatio === "1:1"
                      ? "aspect-square h-full max-h-[380px]"
                      : "aspect-video w-full max-w-[560px]"
                  }`}
                >
                  {ytId ? (
                    <iframe
                      src={`https://www.youtube.com/embed/${ytId}`}
                      title={currentProject?.name || "YouTube preview"}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="h-full w-full border-0 bg-black"
                    />
                  ) : (
                    <div className="flex flex-col items-center text-muted">
                      <Film className="h-8 w-8" />
                      <span className="mt-2 text-xs">No local video preview</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="mt-3 flex w-full items-center justify-between border-t border-line pt-2.5 text-xs">
              <div className="flex items-center gap-2">
                <Button size="sm" variant="primary" onClick={() => setPlaying((p) => !p)}>
                  {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                </Button>
                <span className="font-mono text-muted">
                  {formatDuration(playhead)} / {formatDuration(duration)}
                </span>
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => previewContainerRef.current?.requestFullscreen?.()}
                aria-label="Fullscreen preview"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          {/* RIGHT PANEL (320px): PROPERTIES + AI DIRECTOR */}
          {rightOpen && (
            <aside className="panel-surface hidden w-[320px] shrink-0 flex-col overflow-hidden rounded-panel lg:flex">
              <div className="border-b border-line p-2">
                <Tabs
                  items={[
                    { id: "properties", label: "Properties" },
                    { id: "director", label: "AI Director" },
                  ]}
                  value={rightTab}
                  onChange={setRightTab}
                  className="w-full"
                />
              </div>

              <div className="flex-1 overflow-y-auto p-3 text-xs">
                {rightTab === "properties" ? (
                  <div className="space-y-4">
                    <div className="space-y-2 rounded-control border border-line bg-canvas p-2.5">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                        Zoom & Visual Effects
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {[
                          ["1.0x Off", 1],
                          ["1.08x Punch", 1.08],
                          ["1.14x Tight", 1.14],
                          ["1.20x Macro", 1.2],
                        ].map(([label, val]) => (
                          <button
                            key={String(label)}
                            type="button"
                            onClick={() => setZoomFx(Number(val))}
                            className={`rounded-[4px] border px-2 py-1 font-mono text-[10px] ${
                              zoomFx === val
                                ? "border-lime bg-lime/10 text-lime"
                                : "border-line bg-panel text-muted hover:text-ink"
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      <div className="flex gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => setVignetteFx((v) => !v)}
                          className={`flex-1 rounded-[4px] border py-1 text-[10px] ${
                            vignetteFx ? "border-lime text-lime" : "border-line text-muted"
                          }`}
                        >
                          Vignette
                        </button>
                        <button
                          type="button"
                          onClick={() => setGrainFx((g) => !g)}
                          className={`flex-1 rounded-[4px] border py-1 text-[10px] ${
                            grainFx ? "border-lime text-lime" : "border-line text-muted"
                          }`}
                        >
                          Film Grain
                        </button>
                      </div>
                    </div>
                  {!selectedTrackItem ? (
                    <p className="text-muted">Select an item on the timeline to inspect.</p>
                  ) : (
                    <div className="space-y-3">
                      <div className="rounded-control border border-line bg-canvas px-2.5 py-1.5 font-mono text-[11px] text-muted">
                        Start {selectedTrackItem.start}s · Dur {selectedTrackItem.duration}s
                      </div>

                      <div>
                        <div className="mb-1 flex items-center justify-between">
                          <span className="text-muted">Scale</span>
                          <input
                            type="number"
                            step="0.05"
                            min="0.5"
                            max="2"
                            value={selectedTrackItem.scale ?? 1}
                            onChange={(e) => updateSelectedItemProp({ scale: Number(e.target.value) })}
                            className="w-16 rounded border border-line bg-canvas px-1.5 py-0.5 text-right font-mono text-[11px] text-ink"
                          />
                        </div>
                        <input
                          type="range"
                          min="0.5"
                          max="2"
                          step="0.05"
                          value={selectedTrackItem.scale ?? 1}
                          onChange={(e) => updateSelectedItemProp({ scale: Number(e.target.value) })}
                          className="w-full accent-lime"
                        />
                      </div>

                      <div>
                        <div className="mb-1 flex items-center justify-between">
                          <span className="text-muted">Opacity</span>
                          <input
                            type="number"
                            step="0.05"
                            min="0"
                            max="1"
                            value={selectedTrackItem.opacity ?? 1}
                            onChange={(e) => updateSelectedItemProp({ opacity: Number(e.target.value) })}
                            className="w-16 rounded border border-line bg-canvas px-1.5 py-0.5 text-right font-mono text-[11px] text-ink"
                          />
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.05"
                          value={selectedTrackItem.opacity ?? 1}
                          onChange={(e) => updateSelectedItemProp({ opacity: Number(e.target.value) })}
                          className="w-full accent-lime"
                        />
                      </div>

                      <div>
                        <div className="mb-1 flex items-center justify-between">
                          <span className="text-muted">Rotation</span>
                          <input
                            type="number"
                            step="1"
                            min="-45"
                            max="45"
                            value={selectedTrackItem.rotation ?? 0}
                            onChange={(e) => updateSelectedItemProp({ rotation: Number(e.target.value) })}
                            className="w-16 rounded border border-line bg-canvas px-1.5 py-0.5 text-right font-mono text-[11px] text-ink"
                          />
                        </div>
                        <input
                          type="range"
                          min="-45"
                          max="45"
                          step="1"
                          value={selectedTrackItem.rotation ?? 0}
                          onChange={(e) => updateSelectedItemProp({ rotation: Number(e.target.value) })}
                          className="w-full accent-lime"
                        />
                      </div>
                    </div>
                  )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <form onSubmit={handleAskDirector} className="space-y-2">
                      <textarea
                        rows={3}
                        value={aiPrompt}
                        onChange={(e) => setAiPrompt(e.target.value)}
                        placeholder="e.g., Make the captions more cinematic"
                        className="w-full rounded-control border border-line bg-canvas p-2 text-xs text-ink placeholder:text-zinc-500 focus:outline-none"
                      />
                      <Button
                        type="submit"
                        variant="primary"
                        size="sm"
                        disabled={aiLoading || !aiPrompt.trim()}
                        className="w-full"
                      >
                        <Send className="h-3 w-3" />
                        {aiLoading ? "Thinking..." : "Propose edit"}
                      </Button>
                    </form>

                    {aiProposal && (
                      <div className="space-y-2 rounded-control border border-line bg-canvas p-2.5">
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-lime">
                          <Sparkles className="h-3 w-3" /> Proposed change
                        </div>
                        <p className="text-[11px] text-ink">{aiProposal.summary}</p>
                        <div className="flex gap-1.5">
                          <Button size="sm" variant="primary" onClick={applyAiProposal} className="flex-1">
                            Apply
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setAiProposal(null)} className="flex-1">
                            Reject
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </aside>
          )}
        </div>

        {/* RESIZABLE TIMELINE (default 280px) */}
        <div
          style={{ height: `${timelineHeight}px` }}
          className="panel-surface flex flex-col rounded-panel p-3"
        >
          {/* Resize handle */}
          <div
            onMouseDown={(e) => {
              const startY = e.clientY;
              const orig = timelineHeight;
              const onMove = (ev: MouseEvent) => {
                setTimelineHeight(Math.max(180, Math.min(440, orig + (startY - ev.clientY))));
              };
              const onUp = () => {
                window.removeEventListener("mousemove", onMove);
                window.removeEventListener("mouseup", onUp);
              };
              window.addEventListener("mousemove", onMove);
              window.addEventListener("mouseup", onUp);
            }}
            className="mx-auto mb-2 h-1 w-12 cursor-ns-resize rounded-full bg-white/20 hover:bg-lime"
            title="Drag to resize timeline"
          />

          <div className="mb-2 flex items-center justify-between border-b border-line pb-2 text-xs">
            <div className="flex items-center gap-2">
              <Button size="sm" variant="secondary" onClick={handleSplitSelected}>
                <Scissors className="h-3 w-3" /> Split (S)
              </Button>
              <Button size="sm" variant="danger" onClick={handleDeleteSelected} disabled={!selectedItem}>
                <Trash2 className="h-3 w-3" /> Delete
              </Button>
            </div>
            <div className="flex items-center gap-1.5">
              <Button size="sm" variant="ghost" onClick={() => setZoom((z) => Math.max(10, z - 4))} aria-label="Zoom out">
                <ZoomOut className="h-3.5 w-3.5" />
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setZoom((z) => Math.min(56, z + 4))} aria-label="Zoom in">
                <ZoomIn className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          <div className="relative flex-1 overflow-auto">
            <div
              className="relative min-w-full space-y-1.5"
              style={{ width: `${Math.max(640, 144 + duration * zoom)}px` }}
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const offsetX = Math.max(0, e.clientX - rect.left - 144);
                seekTo(offsetX / zoom);
              }}
            >
              {/* Tick Ruler */}
              <div className="ml-36 flex h-5 items-end border-b border-line">
                {ticks.map((t) => (
                  <div
                    key={t}
                    style={{ width: `${5 * zoom}px` }}
                    className="shrink-0 border-l border-white/15 pl-1 font-mono text-[10px] text-muted"
                  >
                    {t}s
                  </div>
                ))}
              </div>

              {/* Lime Playhead */}
              <div
                className="pointer-events-none absolute bottom-0 top-0 z-20 w-0.5 bg-lime"
                style={{ left: `${144 + playhead * zoom}px` }}
              />

              {tracks.map((track) => (
                <div key={track.id} className="flex h-9 items-center">
                  <div className="sticky left-0 z-10 flex w-36 shrink-0 items-center justify-between bg-panel pr-2 text-[11px] font-medium text-muted">
                    <span className="truncate">{track.name}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setTracks((prev) =>
                            prev.map((t) => (t.id === track.id ? { ...t, is_muted: !t.is_muted } : t))
                          );
                          setDirty(true);
                        }}
                        aria-label="Mute track"
                      >
                        {track.is_muted ? <VolumeX className="h-3 w-3 text-red-400" /> : <Volume2 className="h-3 w-3" />}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setTracks((prev) =>
                            prev.map((t) => (t.id === track.id ? { ...t, is_locked: !t.is_locked } : t))
                          );
                          setDirty(true);
                        }}
                        aria-label="Lock track"
                      >
                        {track.is_locked ? <Lock className="h-3 w-3 text-amber-400" /> : <Unlock className="h-3 w-3" />}
                      </button>
                    </div>
                  </div>
                  <div className="relative h-8 flex-1 rounded-clip bg-canvas">
                    {track.items.map((item) => {
                      const isSelected =
                        selectedItem?.trackId === track.id && selectedItem?.itemId === item.id;
                      return (
                        <div
                          key={item.id}
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            setSelectedItem({ trackId: track.id, itemId: item.id });
                            if (!track.is_locked) {
                              dragRef.current = {
                                mode: "move",
                                trackId: track.id,
                                itemId: item.id,
                                startX: e.clientX,
                                origStart: item.start,
                                origDuration: item.duration,
                              };
                            }
                          }}
                          style={{
                            left: `${item.start * zoom}px`,
                            width: `${Math.max(28, item.duration * zoom)}px`,
                          }}
                          className={`group absolute top-0.5 flex h-7 cursor-grab items-center justify-between overflow-hidden rounded-clip border px-2 text-[10px] font-medium select-none ${
                            isSelected ? "border-lime bg-raised text-ink" : "border-white/15 bg-panel text-muted"
                          }`}
                        >
                          {track.track_type === "audio" && waveformPeaks.length > 0 && (
                            <div className="pointer-events-none absolute inset-0 flex items-center gap-[2px] px-1 opacity-30">
                              {waveformPeaks.map((pk, idx) => (
                                <span
                                  key={idx}
                                  style={{ height: `${Math.round(pk * 100)}%` }}
                                  className="w-0.5 flex-1 rounded-full bg-lime"
                                />
                              ))}
                            </div>
                          )}
                          <span
                            onMouseDown={(e) => {
                              e.stopPropagation();
                              if (!track.is_locked) {
                                dragRef.current = {
                                  mode: "trim-start",
                                  trackId: track.id,
                                  itemId: item.id,
                                  startX: e.clientX,
                                  origStart: item.start,
                                  origDuration: item.duration,
                                };
                              }
                            }}
                            className="relative z-10 mr-1 h-full w-1.5 cursor-ew-resize rounded-l bg-lime/60 opacity-0 group-hover:opacity-100"
                          />
                          <span className="relative z-10 flex-1 truncate">{item.label}</span>
                          <span
                            onMouseDown={(e) => {
                              e.stopPropagation();
                              if (!track.is_locked) {
                                dragRef.current = {
                                  mode: "trim-end",
                                  trackId: track.id,
                                  itemId: item.id,
                                  startX: e.clientX,
                                  origStart: item.start,
                                  origDuration: item.duration,
                                };
                              }
                            }}
                            className="relative z-10 h-full w-1.5 cursor-ew-resize rounded-r bg-lime/60 opacity-0 group-hover:opacity-100"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* CapCut-style Mobile Bottom Tool Dock */}
        <div className="flex items-center justify-between gap-1.5 overflow-x-auto rounded-panel border border-line bg-panel px-2 py-2 lg:hidden">
          {(["Captions", "Cuts", "Effects", "Text", "Styles"] as const).map((tool) => (
            <button
              key={tool}
              type="button"
              onClick={() => setMobileSheet((prev) => (prev === tool ? null : tool))}
              className={`shrink-0 rounded-control px-3 py-2 text-xs font-medium transition-colors ${
                mobileSheet === tool
                  ? "bg-lime text-black"
                  : "bg-canvas text-ink hover:bg-raised"
              }`}
            >
              {tool}
            </button>
          ))}
          <button
            type="button"
            onClick={handleSplitSelected}
            className="shrink-0 rounded-control bg-canvas px-3 py-2 text-xs font-medium text-ink"
          >
            Split
          </button>
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0}
            className="shrink-0 rounded-control bg-canvas px-3 py-2 text-xs font-medium text-muted disabled:opacity-40"
          >
            Undo
          </button>
        </div>

        {/* Mobile Slide-Up Editing Sheet */}
        {mobileSheet && (
          <div className="fixed inset-x-0 bottom-16 z-40 max-h-[58vh] overflow-y-auto rounded-t-2xl border-t border-line bg-panel p-4 shadow-2xl lg:hidden">
            <div className="mb-3 flex items-center justify-between border-b border-line pb-2">
              <span className="font-display text-sm font-semibold text-ink">
                {mobileSheet}
              </span>
              <button
                type="button"
                onClick={() => setMobileSheet(null)}
                className="rounded-control bg-canvas px-2.5 py-1 text-xs text-muted hover:text-ink"
              >
                Done
              </button>
            </div>
            {mobileSheet === "Captions" && (
              <CaptionsPanel
                captions={currentEditPlan.captions}
                captionStyle={captionStyle}
                onChangeStyle={(next) => {
                  setCaptionStyle(next);
                  setDirty(true);
                }}
                onChangeCaptions={(nextSegs) => {
                  const nextHighlights: Record<string, PlanCaptionSegment["words"]> = {};
                  setCaptions((prev) =>
                    nextSegs.map((seg, idx) => {
                      nextHighlights[seg.id] = seg.words;
                      const existing = prev.find((p) => p.id === seg.id);
                      return existing
                        ? { ...existing, text: seg.text, start_seconds: seg.start, end_seconds: seg.end }
                        : {
                            id: seg.id,
                            text: seg.text,
                            start_seconds: seg.start,
                            end_seconds: seg.end,
                            words: seg.words as unknown as Record<string, unknown>[],
                            animation_preset: captionStyle.preset,
                            style_config: captionStyle as unknown as Record<string, unknown>,
                            order_index: idx,
                          };
                    })
                  );
                  setWordHighlights(nextHighlights);
                  setDirty(true);
                }}
                onAddCaptionAtPlayhead={handleAddCaption}
                onAutoGenerateCaptions={handleAutoCaptions}
              />
            )}
            {mobileSheet === "Cuts" && (
              <CutsZoomsPanel
                plan={currentEditPlan}
                playhead={playhead}
                reframing={reframing}
                onUpdatePlan={(updater) => {
                  const next = updater(currentEditPlan);
                  setPlanOverrides((prev) => ({
                    ...prev,
                    cuts: next.cuts,
                    captions: next.captions,
                    cropKeyframes: next.cropKeyframes,
                    zooms: next.zooms,
                  }));
                  setDirty(true);
                }}
              />
            )}
            {mobileSheet === "Effects" && (
              <EffectsLooksPanel
                plan={currentEditPlan}
                playhead={playhead}
                beforeAfter={beforeAfter}
                onToggleBeforeAfter={() => setBeforeAfter((b) => !b)}
                aiBusy={aiBusy}
                onUpdatePlan={(updater) => {
                  const next = updater(currentEditPlan);
                  setPlanOverrides((prev) => ({
                    ...prev,
                    effects: next.effects,
                    color: next.color,
                    transitions: next.transitions,
                    audio: next.audio,
                    layout: next.layout,
                  }));
                  setDirty(true);
                }}
              />
            )}
            {mobileSheet === "Text" && (
              <Button variant="secondary" size="sm" onClick={handleAddTextOverlay} className="w-full">
                <Type className="h-3.5 w-3.5" /> Add text overlay
              </Button>
            )}
            {mobileSheet === "Styles" && (
              <div className="grid grid-cols-2 gap-2">
                {CLIP_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      setStyleSlug(tpl.style);
                      setZoomFx(tpl.zoom);
                      setDirty(true);
                    }}
                    className="rounded-control border border-line bg-canvas p-2.5 text-left"
                  >
                    <div className="text-xs font-medium text-ink">{tpl.name}</div>
                    <div className="font-mono text-[10px] text-lime">{tpl.zoom}x · {tpl.caption}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <Modal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} title="Keyboard shortcuts">
        <div className="space-y-2 p-5 text-xs">
          {[
            ["Space", "Play / Pause"],
            ["S", "Split selected clip at playhead"],
            ["Del / Backspace", "Delete selected clip"],
            ["Ctrl / Cmd + Z", "Undo"],
            ["Ctrl / Cmd + Y", "Redo"],
            ["?", "Toggle this sheet"],
          ].map(([key, desc]) => (
            <div key={key} className="flex items-center justify-between border-b border-line pb-2">
              <span className="text-muted">{desc}</span>
              <kbd className="rounded border border-line bg-canvas px-2 py-0.5 font-mono text-[11px] text-ink">
                {key}
              </kbd>
            </div>
          ))}
        </div>
      </Modal>
    </AppShell>
  );
}

export default function EditorPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <EditorWorkspace />
    </Suspense>
  );
}
