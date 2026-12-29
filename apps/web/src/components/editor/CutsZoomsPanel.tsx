"use client";

import React, { useState } from "react";
import { Crosshair, Eraser, Scissors, Sparkles, ZoomIn } from "lucide-react";
import type { EditPlan } from "@/lib/edit-plan";
import { Button } from "@/components/ui/Button";

const FILLER_WORDS = new Set([
  "um",
  "uh",
  "uhh",
  "umm",
  "like",
  "basically",
  "actually",
  "literally",
  "matlab",
]);

interface CutsZoomsPanelProps {
  plan: EditPlan;
  playhead: number;
  onUpdatePlan: (updater: (prev: EditPlan) => EditPlan) => void;
  onAutoReframe?: () => void;
  reframing?: boolean;
}

export const CutsZoomsPanel: React.FC<CutsZoomsPanelProps> = ({
  plan,
  playhead,
  onUpdatePlan,
  onAutoReframe,
  reframing = false,
}) => {
  const [zoomType, setZoomType] = useState<EditPlan["zooms"][number]["type"]>("punch-in");
  const manualCrop = plan.cropKeyframes[0] || { time: 0, x: 0.5, y: 0.45, width: 0.56, height: 1 };

  const removeSilenceAndFillers = () => {
    onUpdatePlan((prev) => {
      const nextCaptions = prev.captions.map((c) => {
        const cleaned = c.text
          .split(/\s+/)
          .filter((w) => !FILLER_WORDS.has(w.toLowerCase().replace(/[^a-z]/g, "")))
          .join(" ");
        return {
          ...c,
          text: cleaned || c.text,
          words: (c.words || []).filter(
            (w) => !FILLER_WORDS.has(w.word.toLowerCase().replace(/[^a-z]/g, ""))
          ),
        };
      });

      // Build tight cuts around non-silent caption ranges when captions exist
      let nextCuts = prev.cuts;
      if (prev.captions.length > 0) {
        let cursor = 0;
        nextCuts = prev.captions.map((c, idx) => {
          const dur = Math.max(0.25, c.end - c.start);
          const cut = {
            id: `tight-${idx}-${Date.now()}`,
            start: Number(cursor.toFixed(2)),
            end: Number((cursor + dur).toFixed(2)),
            sourceStart: c.start,
            sourceEnd: c.end,
          };
          cursor += dur;
          return cut;
        });
      }
      return { ...prev, captions: nextCaptions, cuts: nextCuts };
    });
  };

  const deleteCaptionCut = (segId: string) => {
    onUpdatePlan((prev) => {
      const target = prev.captions.find((c) => c.id === segId);
      if (!target) return prev;
      const nextCaptions = prev.captions.filter((c) => c.id !== segId);
      const nextCuts = prev.cuts.filter(
        (cut) => !(cut.sourceStart >= target.start && cut.sourceEnd <= target.end)
      );
      return { ...prev, captions: nextCaptions, cuts: nextCuts };
    });
  };

  const addZoomAtPlayhead = () => {
    onUpdatePlan((prev) => ({
      ...prev,
      zooms: [
        ...prev.zooms,
        {
          id: `zoom-${Date.now()}`,
          type: zoomType,
          start: Number(playhead.toFixed(2)),
          end: Number(Math.min(prev.durationSeconds, playhead + 2.5).toFixed(2)),
          scale: zoomType === "snap-zoom" ? 1.25 : 1.15,
          x: manualCrop.x,
          y: manualCrop.y,
        },
      ],
    }));
  };

  return (
    <div className="space-y-4">
      {/* Silence & Filler Removal */}
      <div className="rounded-control border border-line bg-canvas p-3 space-y-2">
        <div className="text-[11px] font-medium uppercase tracking-wider text-muted">
          Silence & Filler Removal
        </div>
        <Button
          size="sm"
          variant="primary"
          className="w-full"
          onClick={removeSilenceAndFillers}
        >
          <Eraser className="h-3.5 w-3.5" />
          Remove dead air & fillers
        </Button>
      </div>

      {/* Auto-Reframe & Manual Override */}
      <div className="rounded-control border border-line bg-canvas p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium uppercase tracking-wider text-muted">
            Auto-Reframe (MediaPipe)
          </span>
          <span className="font-mono text-[10px] text-lime">
            {plan.cropKeyframes.length} kf
          </span>
        </div>
        {onAutoReframe && (
          <Button
            size="sm"
            variant="secondary"
            className="w-full"
            disabled={reframing}
            onClick={onAutoReframe}
          >
            <Crosshair className="h-3.5 w-3.5" />
            {reframing ? "Tracking faces..." : "Auto-track active speaker"}
          </Button>
        )}
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[11px] text-muted">
            Crop X ({Math.round(manualCrop.x * 100)}%)
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(manualCrop.x * 100)}
              onChange={(e) => {
                const x = Number(e.target.value) / 100;
                onUpdatePlan((prev) => ({
                  ...prev,
                  cropKeyframes: [{ ...manualCrop, x }],
                }));
              }}
              className="mt-1 w-full accent-lime"
            />
          </label>
          <label className="text-[11px] text-muted">
            Crop Y ({Math.round(manualCrop.y * 100)}%)
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(manualCrop.y * 100)}
              onChange={(e) => {
                const y = Number(e.target.value) / 100;
                onUpdatePlan((prev) => ({
                  ...prev,
                  cropKeyframes: [{ ...manualCrop, y }],
                }));
              }}
              className="mt-1 w-full accent-lime"
            />
          </label>
        </div>
      </div>

      {/* 5 Zoom Types */}
      <div className="rounded-control border border-line bg-canvas p-3 space-y-2.5">
        <div className="text-[11px] font-medium uppercase tracking-wider text-muted">
          Dynamic Zooms ({plan.zooms.length})
        </div>
        <select
          value={zoomType}
          onChange={(e) => setZoomType(e.target.value as any)}
          className="w-full rounded-control border border-line bg-panel px-2 py-1.5 text-xs text-ink"
        >
          <option value="punch-in">Punch-In</option>
          <option value="slow-push">Slow Push</option>
          <option value="pull-out">Pull-Out</option>
          <option value="snap-zoom">Snap Zoom</option>
          <option value="face-follow">Face-Follow</option>
        </select>
        <Button size="sm" variant="secondary" className="w-full" onClick={addZoomAtPlayhead}>
          <ZoomIn className="h-3.5 w-3.5" />
          Add zoom at {playhead.toFixed(1)}s
        </Button>
      </div>

      {/* Transcript-Based Deletion */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-medium uppercase tracking-wider text-muted">
          Transcript Cut List
        </div>
        {plan.captions.map((c) => (
          <div
            key={c.id}
            className="flex items-center justify-between gap-2 rounded-control border border-line bg-canvas px-2.5 py-1.5 text-xs"
          >
            <span className="truncate text-ink">{c.text}</span>
            <button
              type="button"
              onClick={() => deleteCaptionCut(c.id)}
              className="shrink-0 text-[11px] text-red-400 hover:text-red-300"
              title="Delete phrase & cut segment"
            >
              <Scissors className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
