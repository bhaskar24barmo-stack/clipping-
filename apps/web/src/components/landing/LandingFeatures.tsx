"use client";

import { useState } from "react";

const CAPTION_MODES = ["Pop", "Slide", "Fade", "Bounce"] as const;
const RATIOS = ["9:16", "1:1", "16:9"] as const;

export function LandingFeatures() {
  const [captionMode, setCaptionMode] = useState<(typeof CAPTION_MODES)[number]>("Pop");
  const [captionKey, setCaptionKey] = useState(0);
  const [ratio, setRatio] = useState<(typeof RATIOS)[number]>("9:16");
  const [clipLeft, setClipLeft] = useState(18);
  const [dragging, setDragging] = useState(false);

  return (
    <section id="features" className="mx-auto max-w-[1280px] px-4 py-16 lg:px-8">
      <div className="mb-10">
        <div className="timecode-divider mb-4" aria-hidden="true" />
        <h2 className="font-display text-[28px] font-semibold tracking-[-0.02em] text-ink sm:text-[36px]">
          Built like a cutting room
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* 1. Clip score breakdown */}
        <div className="panel-surface rounded-panel p-6 lg:col-span-7">
          <h3 className="font-display text-lg font-semibold text-ink">
            Explainable clip scoring
          </h3>
          <p className="mt-1 text-xs text-muted">
            Every candidate clip includes structured rationale—never opaque virality promises.
          </p>
          <div className="mt-5 space-y-3">
            {[
              ["Opening strength", 88],
              ["Context completeness", 92],
              ["Message clarity", 84],
            ].map(([label, val]) => (
              <div key={String(label)} className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted">{label}</span>
                  <span className="font-mono text-ink">{val}/100</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-canvas">
                  <div className="h-full rounded-full bg-lime" style={{ width: `${val}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 2. Animated caption styles */}
        <div className="panel-surface rounded-panel p-6 lg:col-span-5">
          <h3 className="font-display text-lg font-semibold text-ink">
            Animated caption styles
          </h3>
          <p className="mt-1 text-xs text-muted">Click a preset to preview its motion.</p>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {CAPTION_MODES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setCaptionMode(m);
                  setCaptionKey((k) => k + 1);
                }}
                className={`rounded-control border px-2.5 py-1 text-xs transition-colors ${
                  captionMode === m
                    ? "border-lime bg-lime/10 text-lime"
                    : "border-line bg-canvas text-muted hover:text-ink"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <div className="mt-5 flex h-24 items-center justify-center rounded-control border border-line bg-black">
            <span
              key={captionKey}
              className={`rounded bg-raised px-3 py-1.5 text-sm font-semibold text-ink ${
                captionMode === "Slide"
                  ? "anim-slide"
                  : captionMode === "Fade"
                  ? "anim-fade"
                  : captionMode === "Bounce"
                  ? "anim-bounce"
                  : "anim-pop"
              }`}
            >
              Synced to transcript timestamps
            </span>
          </div>
        </div>

        {/* 3. Aspect ratio morphing */}
        <div className="panel-surface rounded-panel p-6 lg:col-span-5">
          <h3 className="font-display text-lg font-semibold text-ink">
            Multi-format framing
          </h3>
          <p className="mt-1 text-xs text-muted">Switch target output dimensions anytime.</p>
          <div className="mt-4 flex gap-1.5">
            {RATIOS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRatio(r)}
                className={`rounded-control border px-2.5 py-1 font-mono text-xs ${
                  ratio === r
                    ? "border-lime bg-lime/10 text-lime"
                    : "border-line bg-canvas text-muted hover:text-ink"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          <div className="mt-5 flex h-36 items-center justify-center rounded-control border border-line bg-canvas p-3">
            <div
              className={`flex items-center justify-center rounded-clip border border-lime/60 bg-black font-mono text-xs text-lime transition-all duration-200 ${
                ratio === "9:16"
                  ? "h-28 w-16"
                  : ratio === "1:1"
                  ? "h-24 w-24"
                  : "h-20 w-36"
              }`}
            >
              {ratio}
            </div>
          </div>
        </div>

        {/* 4. Draggable timeline */}
        <div className="panel-surface rounded-panel p-6 lg:col-span-7">
          <h3 className="font-display text-lg font-semibold text-ink">
            Multitrack timeline
          </h3>
          <p className="mt-1 text-xs text-muted">Drag the clip block along V1.</p>
          <div
            onMouseMove={(e) => {
              if (!dragging) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const pct = ((e.clientX - rect.left) / rect.width) * 100;
              setClipLeft(Math.max(0, Math.min(62, Math.round(pct))));
            }}
            onMouseUp={() => setDragging(false)}
            onMouseLeave={() => setDragging(false)}
            className="mt-5 space-y-2 rounded-control border border-line bg-canvas p-4 select-none"
          >
            <div className="relative h-8 rounded-clip bg-panel">
              <div
                onMouseDown={() => setDragging(true)}
                style={{ left: `${clipLeft}%`, width: "38%" }}
                className="absolute bottom-1 top-1 flex cursor-grab items-center rounded-clip border border-lime bg-raised px-2.5 font-mono text-[11px] text-ink active:cursor-grabbing"
              >
                V1 · Main Clip ({clipLeft}%)
              </div>
            </div>
            <div className="relative h-7 rounded-clip bg-panel">
              <div
                style={{ left: "12%", width: "44%" }}
                className="absolute bottom-1 top-1 flex items-center rounded-clip border border-white/15 bg-canvas px-2.5 font-mono text-[10px] text-muted"
              >
                C1 · Captions
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
