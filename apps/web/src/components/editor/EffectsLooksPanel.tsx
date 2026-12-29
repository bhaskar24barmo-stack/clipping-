"use client";

import React, { useState } from "react";
import { Eye, Film, Palette, Sliders, Sparkles, Volume2, Wand2 } from "lucide-react";
import type { EditPlan } from "@/lib/edit-plan";
import { Button } from "@/components/ui/Button";

const CAMERA_LOOKS: Array<{ id: EditPlan["color"]["look"]; label: string }> = [
  { id: "natural", label: "Natural" },
  { id: "warm-cinematic", label: "Warm Cinematic" },
  { id: "teal-orange", label: "Teal-Orange" },
  { id: "bw", label: "Black & White" },
  { id: "vintage-film", label: "Vintage Film" },
  { id: "vhs", label: "VHS" },
  { id: "vivid", label: "Vivid" },
  { id: "soft-portrait", label: "Soft Portrait" },
];

const EFFECT_TYPES: Array<{ id: EditPlan["effects"][number]["type"]; label: string }> = [
  { id: "shake", label: "Shake" },
  { id: "flash", label: "Flash" },
  { id: "blur", label: "Blur" },
  { id: "glitch", label: "Glitch" },
  { id: "film-grain", label: "Film Grain" },
  { id: "vignette", label: "Vignette" },
  { id: "speed-ramp", label: "Speed Ramp" },
  { id: "freeze-frame", label: "Freeze Frame" },
];

const TRANSITION_TYPES: Array<{ id: EditPlan["transitions"][number]["type"]; label: string }> = [
  { id: "cut", label: "Cut" },
  { id: "crossfade", label: "Crossfade" },
  { id: "whip", label: "Whip" },
  { id: "zoom", label: "Zoom" },
  { id: "slide", label: "Slide" },
];

const LAYOUT_MODES: Array<{ id: EditPlan["layout"]["mode"]; label: string }> = [
  { id: "standard", label: "Standard" },
  { id: "split-screen", label: "Split Screen" },
  { id: "blurred-bg", label: "Blurred Bg" },
  { id: "progress-bar", label: "Progress Bar" },
  { id: "headline", label: "Headline" },
];

interface EffectsLooksPanelProps {
  plan: EditPlan;
  playhead: number;
  beforeAfter: boolean;
  onToggleBeforeAfter: () => void;
  onUpdatePlan: (updater: (prev: EditPlan) => EditPlan) => void;
  onOneClickEdit?: (intensity: "clean" | "balanced" | "high-energy") => void;
  onStyleMatchFile?: (file: File) => void;
  aiBusy?: boolean;
}

export const EffectsLooksPanel: React.FC<EffectsLooksPanelProps> = ({
  plan,
  playhead,
  beforeAfter,
  onToggleBeforeAfter,
  onUpdatePlan,
  onOneClickEdit,
  onStyleMatchFile,
  aiBusy = false,
}) => {
  const [intensity, setIntensity] = useState<"clean" | "balanced" | "high-energy">("clean");

  const applyIntensity = (level: "clean" | "balanced" | "high-energy") => {
    setIntensity(level);
    onUpdatePlan((prev) => {
      const lookStrength = level === "clean" ? 0.35 : level === "balanced" ? 0.65 : 0.9;
      return {
        ...prev,
        color: { ...prev.color, strength: lookStrength },
      };
    });
  };

  return (
    <div className="space-y-4">
      {/* Intensity & One-Click AI Edit */}
      <div className="rounded-control border border-line bg-canvas p-3 space-y-2.5">
        <div className="text-[11px] font-medium uppercase tracking-wider text-muted">
          Intensity & AI One-Click Edit
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {(["clean", "balanced", "high-energy"] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => applyIntensity(lvl)}
              className={`rounded-control border px-2 py-1 text-[11px] capitalize ${
                intensity === lvl
                  ? "border-lime bg-lime/10 text-lime"
                  : "border-line bg-panel text-muted hover:text-ink"
              }`}
            >
              {lvl.replace("-", " ")}
            </button>
          ))}
        </div>
        {onOneClickEdit && (
          <Button
            size="sm"
            variant="primary"
            className="w-full"
            disabled={aiBusy}
            onClick={() => onOneClickEdit(intensity)}
          >
            <Wand2 className="h-3.5 w-3.5" />
            {aiBusy ? "Building AI edit..." : "One-click AI edit"}
          </Button>
        )}
      </div>

      {/* Camera Looks & Before/After */}
      <div className="rounded-control border border-line bg-canvas p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted">
            <Palette className="h-3.5 w-3.5 text-lime" /> Camera Looks
          </span>
          <button
            type="button"
            onClick={onToggleBeforeAfter}
            className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] ${
              beforeAfter
                ? "border-lime bg-lime/10 text-lime"
                : "border-line bg-panel text-muted hover:text-ink"
            }`}
          >
            <Eye className="h-3 w-3" />
            {beforeAfter ? "Original" : "Before/After"}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {CAMERA_LOOKS.map((look) => (
            <button
              key={look.id}
              type="button"
              onClick={() =>
                onUpdatePlan((prev) => ({
                  ...prev,
                  color: { ...prev.color, look: look.id },
                }))
              }
              className={`rounded-control border px-2 py-1.5 text-left text-[11px] ${
                plan.color.look === look.id
                  ? "border-lime bg-lime/10 text-lime"
                  : "border-line bg-panel text-ink hover:border-white/25"
              }`}
            >
              {look.label}
            </button>
          ))}
        </div>

        <label className="block text-[11px] text-muted">
          Look Strength ({Math.round(plan.color.strength * 100)}%)
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(plan.color.strength * 100)}
            onChange={(e) =>
              onUpdatePlan((prev) => ({
                ...prev,
                color: { ...prev.color, strength: Number(e.target.value) / 100 },
              }))
            }
            className="mt-1 w-full accent-lime"
          />
        </label>

        {/* Color Adjustments */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          {(
            [
              ["exposure", "Exposure"],
              ["contrast", "Contrast"],
              ["saturation", "Saturation"],
              ["temperature", "Temp"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="text-[10px] text-muted">
              {label} ({plan.color[key].toFixed(1)})
              <input
                type="range"
                min={-10}
                max={10}
                value={Math.round(plan.color[key] * 10)}
                onChange={(e) =>
                  onUpdatePlan((prev) => ({
                    ...prev,
                    color: { ...prev.color, [key]: Number(e.target.value) / 10 },
                  }))
                }
                className="mt-0.5 w-full accent-lime"
              />
            </label>
          ))}
        </div>
      </div>

      {/* 8 Effects */}
      <div className="rounded-control border border-line bg-canvas p-3 space-y-2">
        <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted">
          <Sparkles className="h-3.5 w-3.5 text-lime" /> Effects ({plan.effects.length})
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {EFFECT_TYPES.map((fx) => (
            <button
              key={fx.id}
              type="button"
              onClick={() =>
                onUpdatePlan((prev) => ({
                  ...prev,
                  effects: [
                    ...prev.effects,
                    {
                      id: `fx-${fx.id}-${Date.now()}`,
                      type: fx.id,
                      start: Number(playhead.toFixed(2)),
                      end: Number(Math.min(prev.durationSeconds, playhead + 2).toFixed(2)),
                      intensity: 0.6,
                    },
                  ],
                }))
              }
              className="rounded-control border border-line bg-panel px-2 py-1 text-left text-[11px] text-ink hover:border-lime"
            >
              + {fx.label}
            </button>
          ))}
        </div>
      </div>

      {/* Transitions & Layouts */}
      <div className="rounded-control border border-line bg-canvas p-3 space-y-2.5">
        <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted">
          <Sliders className="h-3.5 w-3.5 text-lime" /> Transitions & Layout
        </div>
        <div className="flex flex-wrap gap-1.5">
          {TRANSITION_TYPES.map((tr) => (
            <button
              key={tr.id}
              type="button"
              onClick={() =>
                onUpdatePlan((prev) => ({
                  ...prev,
                  transitions: [
                    ...prev.transitions,
                    {
                      id: `tr-${tr.id}-${Date.now()}`,
                      type: tr.id,
                      at: Number(playhead.toFixed(2)),
                      duration: 0.35,
                    },
                  ],
                }))
              }
              className="rounded-control border border-line bg-panel px-2 py-1 text-[11px] text-muted hover:text-ink"
            >
              + {tr.label}
            </button>
          ))}
        </div>
        <select
          value={plan.layout.mode}
          onChange={(e) =>
            onUpdatePlan((prev) => ({
              ...prev,
              layout: {
                ...prev.layout,
                mode: e.target.value as EditPlan["layout"]["mode"],
                showProgressBar: e.target.value === "progress-bar" || prev.layout.showProgressBar,
              },
            }))
          }
          className="w-full rounded-control border border-line bg-panel px-2 py-1.5 text-xs text-ink"
        >
          {LAYOUT_MODES.map((m) => (
            <option key={m.id} value={m.id}>
              Layout: {m.label}
            </option>
          ))}
        </select>
      </div>

      {/* Audio */}
      <div className="rounded-control border border-line bg-canvas p-3 space-y-2">
        <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted">
          <Volume2 className="h-3.5 w-3.5 text-lime" /> Audio & Ducking
        </div>
        <label className="flex items-center justify-between text-xs text-ink">
          <span>Noise reduction</span>
          <input
            type="checkbox"
            checked={plan.audio.noiseReduction}
            onChange={(e) =>
              onUpdatePlan((prev) => ({
                ...prev,
                audio: { ...prev.audio, noiseReduction: e.target.checked },
              }))
            }
            className="accent-lime"
          />
        </label>
        <label className="flex items-center justify-between text-xs text-ink">
          <span>Loudness normalize</span>
          <input
            type="checkbox"
            checked={plan.audio.loudnessNormalize}
            onChange={(e) =>
              onUpdatePlan((prev) => ({
                ...prev,
                audio: { ...prev.audio, loudnessNormalize: e.target.checked },
              }))
            }
            className="accent-lime"
          />
        </label>
        <label className="flex items-center justify-between text-xs text-ink">
          <span>Music ducking</span>
          <input
            type="checkbox"
            checked={plan.audio.musicDucking}
            onChange={(e) =>
              onUpdatePlan((prev) => ({
                ...prev,
                audio: { ...prev.audio, musicDucking: e.target.checked },
              }))
            }
            className="accent-lime"
          />
        </label>
      </div>

      {/* Step 6: Style Matching */}
      {onStyleMatchFile && (
        <div className="rounded-control border border-line bg-canvas p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted">
            <Film className="h-3.5 w-3.5 text-lime" /> Style Matching
          </div>
          <p className="text-[11px] text-muted">
            Upload a reference video to extract its pacing, caption style, zoom cadence & color look (never copies footage/audio).
          </p>
          <input
            type="file"
            accept=".mp4,.mov,.webm"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onStyleMatchFile(f);
            }}
            className="w-full text-[11px] text-muted file:mr-2 file:rounded file:border-0 file:bg-panel file:px-2.5 file:py-1 file:text-xs file:text-ink"
          />
        </div>
      )}
    </div>
  );
};
