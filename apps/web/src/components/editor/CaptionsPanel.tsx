"use client";

import React, { useEffect, useState } from "react";
import { Download, Plus, Save, Sparkles } from "lucide-react";
import {
  CAPTION_PRESETS,
  COMMERCIAL_FONTS,
  ensureWordTimings,
  generateSrt,
  generateVtt,
  type CaptionStyleConfig,
} from "@/lib/caption-presets";
import type { CaptionSegment } from "@/lib/edit-plan";
import { getSupabaseClient } from "@/lib/supabase";
import { getCurrentUser } from "@/lib/supabase-studio";
import { Button } from "@/components/ui/Button";

interface CaptionsPanelProps {
  captions: CaptionSegment[];
  captionStyle: CaptionStyleConfig;
  onChangeStyle: (next: CaptionStyleConfig) => void;
  onChangeCaptions: (next: CaptionSegment[]) => void;
  onAddCaptionAtPlayhead: () => void;
  onAutoGenerateCaptions: () => void;
}

interface SavedPreset {
  slug: string;
  name: string;
  style: CaptionStyleConfig;
}

export const CaptionsPanel: React.FC<CaptionsPanelProps> = ({
  captions,
  captionStyle,
  onChangeStyle,
  onChangeCaptions,
  onAddCaptionAtPlayhead,
  onAutoGenerateCaptions,
}) => {
  const [customPresets, setCustomPresets] = useState<SavedPreset[]>([]);
  const [presetName, setPresetName] = useState("");
  const [savingPreset, setSavingPreset] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("barmo_custom_caption_presets_v1");
      if (raw) setCustomPresets(JSON.parse(raw));
    } catch {
      // ignore
    }
    const sb = getSupabaseClient();
    if (!sb) return;
    sb.from("caption_presets")
      .select("slug,name,config_json")
      .eq("is_system", false)
      .then(({ data }) => {
        if (data && data.length > 0) {
          setCustomPresets(
            data.map((d) => ({
              slug: d.slug,
              name: d.name,
              style: d.config_json as CaptionStyleConfig,
            }))
          );
        }
      });
  }, []);

  const handleSavePreset = async () => {
    const trimmed = presetName.trim();
    if (!trimmed) return;
    setSavingPreset(true);
    const slug = `${trimmed.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now()}`;
    const entry: SavedPreset = { slug, name: trimmed, style: captionStyle };
    const next = [...customPresets, entry];
    setCustomPresets(next);
    try {
      localStorage.setItem("barmo_custom_caption_presets_v1", JSON.stringify(next));
      const user = await getCurrentUser();
      const sb = getSupabaseClient();
      if (user && sb) {
        await sb.from("caption_presets").insert({
          owner_id: user.id,
          name: trimmed,
          slug,
          config_json: captionStyle,
          is_system: false,
        });
      }
      setPresetName("");
    } finally {
      setSavingPreset(false);
    }
  };

  const downloadFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const updateSegmentText = (id: string, text: string) => {
    onChangeCaptions(
      captions.map((c) => {
        if (c.id !== id) return c;
        const updated = { ...c, text, words: [] };
        return { ...updated, words: ensureWordTimings(updated) };
      })
    );
  };

  const toggleWordHighlight = (segId: string, wordIdx: number) => {
    onChangeCaptions(
      captions.map((c) => {
        if (c.id !== segId) return c;
        const words = ensureWordTimings(c).map((w, i) =>
          i === wordIdx ? { ...w, highlight: !w.highlight } : w
        );
        return { ...c, words };
      })
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="primary" onClick={onAutoGenerateCaptions}>
          <Sparkles className="h-3.5 w-3.5" />
          Auto-generate
        </Button>
        <Button size="sm" variant="secondary" onClick={onAddCaptionAtPlayhead}>
          <Plus className="h-3.5 w-3.5" />
          Add at playhead
        </Button>
      </div>

      {/* Download SRT / VTT */}
      <div className="grid grid-cols-2 gap-2">
        <Button
          size="sm"
          variant="secondary"
          disabled={captions.length === 0}
          onClick={() =>
            downloadFile(generateSrt(captions), "barmo-captions.srt", "text/plain")
          }
        >
          <Download className="h-3.5 w-3.5" />
          .SRT
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={captions.length === 0}
          onClick={() =>
            downloadFile(generateVtt(captions), "barmo-captions.vtt", "text/vtt")
          }
        >
          <Download className="h-3.5 w-3.5" />
          .VTT
        </Button>
      </div>

      {/* 12 Animated Presets */}
      <div>
        <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-muted">
          12 Caption Presets
        </div>
        <div className="grid grid-cols-2 gap-2">
          {CAPTION_PRESETS.map((p) => {
            const active = captionStyle.preset === p.slug;
            return (
              <button
                key={p.slug}
                type="button"
                onClick={() => onChangeStyle({ ...p.style })}
                className={`group rounded-control border p-2 text-left transition-all duration-150 ${
                  active
                    ? "border-lime bg-lime/10"
                    : "border-line bg-canvas hover:border-white/25"
                }`}
              >
                <div className="mb-1.5 flex h-9 items-center justify-center rounded bg-black px-1.5 overflow-hidden">
                  <span
                    className="truncate text-[11px] font-bold transition-transform duration-200 group-hover:scale-105"
                    style={{ color: p.style.color }}
                  >
                    {p.sampleWords[0]}{" "}
                    <span style={{ color: p.style.highlightColor }}>
                      {p.sampleWords[1]}
                    </span>
                  </span>
                </div>
                <div className="truncate text-[11px] font-medium text-ink">
                  {p.name}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Presets */}
      {customPresets.length > 0 && (
        <div>
          <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-muted">
            Custom Presets
          </div>
          <div className="flex flex-wrap gap-1.5">
            {customPresets.map((cp) => (
              <button
                key={cp.slug}
                type="button"
                onClick={() => onChangeStyle(cp.style)}
                className="rounded-control border border-line bg-canvas px-2 py-1 text-[11px] text-ink hover:border-lime"
              >
                {cp.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Style Customization */}
      <div className="space-y-2.5 rounded-control border border-line bg-canvas p-3">
        <div className="text-[11px] font-medium uppercase tracking-wider text-muted">
          Typography & Safe Zone
        </div>

        <label className="block text-[11px] text-muted">
          Font (Devanagari & English)
          <select
            value={captionStyle.fontFamily}
            onChange={(e) =>
              onChangeStyle({ ...captionStyle, fontFamily: e.target.value })
            }
            className="mt-1 w-full rounded-control border border-line bg-panel px-2 py-1.5 text-xs text-ink"
          >
            {COMMERCIAL_FONTS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label className="block text-[11px] text-muted">
            Size ({captionStyle.fontSize}px)
            <input
              type="range"
              min={20}
              max={84}
              value={captionStyle.fontSize}
              onChange={(e) =>
                onChangeStyle({
                  ...captionStyle,
                  fontSize: Number(e.target.value),
                })
              }
              className="mt-1 w-full accent-lime"
            />
          </label>
          <label className="block text-[11px] text-muted">
            Words / line ({captionStyle.wordsPerLine})
            <input
              type="range"
              min={1}
              max={8}
              value={captionStyle.wordsPerLine}
              onChange={(e) =>
                onChangeStyle({
                  ...captionStyle,
                  wordsPerLine: Number(e.target.value),
                })
              }
              className="mt-1 w-full accent-lime"
            />
          </label>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <label className="block text-[11px] text-muted">
            Text
            <input
              type="color"
              value={captionStyle.color}
              onChange={(e) =>
                onChangeStyle({ ...captionStyle, color: e.target.value })
              }
              className="mt-1 h-7 w-full rounded border border-line bg-panel"
            />
          </label>
          <label className="block text-[11px] text-muted">
            Highlight
            <input
              type="color"
              value={captionStyle.highlightColor}
              onChange={(e) =>
                onChangeStyle({
                  ...captionStyle,
                  highlightColor: e.target.value,
                })
              }
              className="mt-1 h-7 w-full rounded border border-line bg-panel"
            />
          </label>
          <label className="block text-[11px] text-muted">
            Position
            <select
              value={captionStyle.position}
              onChange={(e) =>
                onChangeStyle({
                  ...captionStyle,
                  position: e.target.value as "bottom" | "center" | "top",
                })
              }
              className="mt-1 h-7 w-full rounded border border-line bg-panel px-1 text-[11px] text-ink"
            >
              <option value="bottom">Bottom</option>
              <option value="center">Center</option>
              <option value="top">Top</option>
            </select>
          </label>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <input
            type="text"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder="Custom preset name..."
            className="min-w-0 flex-1 rounded-control border border-line bg-panel px-2 py-1 text-xs text-ink"
          />
          <Button
            size="sm"
            variant="secondary"
            disabled={!presetName.trim() || savingPreset}
            onClick={handleSavePreset}
          >
            <Save className="h-3 w-3" />
            Save
          </Button>
        </div>
      </div>

      {/* Inline Word & Sentence Editor */}
      <div className="space-y-2">
        <div className="text-[11px] font-medium uppercase tracking-wider text-muted">
          Captions & Keyword Highlights ({captions.length})
        </div>
        {captions.length === 0 ? (
          <p className="text-xs text-muted">
            No captions yet. Click Auto-generate or Add at playhead.
          </p>
        ) : (
          <div className="space-y-2">
            {captions.map((c) => {
              const words = ensureWordTimings(c);
              return (
                <div
                  key={c.id}
                  className="rounded-control border border-line bg-canvas p-2.5 space-y-2"
                >
                  <input
                    type="text"
                    value={c.text}
                    onChange={(e) => updateSegmentText(c.id, e.target.value)}
                    className="w-full rounded border border-line bg-panel px-2 py-1 text-xs text-ink"
                  />
                  <div className="flex flex-wrap gap-1">
                    {words.map((w, idx) => (
                      <button
                        key={`${c.id}-w-${idx}`}
                        type="button"
                        onClick={() => toggleWordHighlight(c.id, idx)}
                        title="Click to toggle keyword highlight"
                        className={`rounded px-1.5 py-0.5 text-[11px] transition-colors ${
                          w.highlight
                            ? "bg-lime text-black font-semibold"
                            : "bg-panel text-muted hover:text-ink"
                        }`}
                      >
                        {w.word}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
