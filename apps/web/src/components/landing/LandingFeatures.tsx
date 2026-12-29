"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { MagneticButton } from "./MagneticButton";

const CAPTION_MODES = ["Pop", "Slide", "Fade", "Bounce"] as const;
const RATIOS = ["9:16", "1:1", "16:9"] as const;

export function LandingFeatures() {
  const [captionMode, setCaptionMode] = useState<(typeof CAPTION_MODES)[number]>("Pop");
  const [captionKey, setCaptionKey] = useState(0);
  const [ratio, setRatio] = useState<(typeof RATIOS)[number]>("9:16");
  const [clipLeft, setClipLeft] = useState(18);
  const [dragging, setDragging] = useState(false);

  return (
    <section id="features" className="mx-auto max-w-[1280px] px-4 py-24 lg:px-8 border-t border-white/[0.08]">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
        <div>
          <h2 className="font-display text-[32px] sm:text-[40px] font-semibold tracking-[-0.02em] text-[#F4F4F5]">
            Built like a cutting room
          </h2>
          <p className="mt-2 text-base text-[#A1A1AA]">
            Precision controls for clip scoring, captions, framing, and multitrack timing.
          </p>
        </div>

        <Link href="/editor">
          <MagneticButton variant="primary">
            Open editor
            <ArrowRight className="h-4 w-4" />
          </MagneticButton>
        </Link>
      </div>

      <div className="grid grid-cols-12 gap-6">
        {/* 1. Clip score breakdown */}
        <div className="col-span-12 lg:col-span-7 rounded-xl border border-white/[0.08] bg-[#141414] p-6 transition-transform duration-200 hover:scale-[1.01]">
          <h3 className="font-display text-base font-semibold text-[#F4F4F5]">
            Explainable clip scoring
          </h3>
          <p className="mt-1.5 text-sm text-[#A1A1AA]">
            Every candidate clip includes structured rationale—never opaque virality promises.
          </p>
          <div className="mt-6 space-y-4">
            {[
              ["Opening strength", 88],
              ["Context completeness", 92],
              ["Message clarity", 84],
            ].map(([label, val]) => (
              <div key={String(label)} className="space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#A1A1AA]">{label}</span>
                  <span className="font-mono text-[#F4F4F5]">{val}/100</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#0A0A0A]">
                  <div className="h-full rounded-full bg-[#C6FF3E]" style={{ width: `${val}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 2. Animated caption styles */}
        <div className="col-span-12 lg:col-span-5 rounded-xl border border-white/[0.08] bg-[#141414] p-6 transition-transform duration-200 hover:scale-[1.01]">
          <h3 className="font-display text-base font-semibold text-[#F4F4F5]">
            Animated caption styles
          </h3>
          <p className="mt-1.5 text-sm text-[#A1A1AA]">Click a preset to preview its motion.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {CAPTION_MODES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setCaptionMode(m);
                  setCaptionKey((k) => k + 1);
                }}
                className={`rounded-md border px-3 py-1.5 text-sm transition-all duration-200 cursor-pointer hover:scale-[1.03] ${
                  captionMode === m
                    ? "border-[#C6FF3E] bg-[#C6FF3E]/10 text-[#C6FF3E]"
                    : "border-white/[0.08] bg-[#0A0A0A] text-[#A1A1AA] hover:text-[#F4F4F5]"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <div className="mt-5 flex h-24 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0A0A0A]">
            <span
              key={captionKey}
              className={`rounded bg-[#1C1C1E] px-3 py-1.5 text-sm font-semibold text-[#F4F4F5] ${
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
        <div className="col-span-12 lg:col-span-5 rounded-xl border border-white/[0.08] bg-[#141414] p-6 transition-transform duration-200 hover:scale-[1.01]">
          <h3 className="font-display text-base font-semibold text-[#F4F4F5]">
            Multi-format framing
          </h3>
          <p className="mt-1.5 text-sm text-[#A1A1AA]">Switch target output dimensions anytime.</p>
          <div className="mt-4 flex gap-2">
            {RATIOS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRatio(r)}
                className={`rounded-md border px-3 py-1.5 font-mono text-sm transition-all duration-200 cursor-pointer hover:scale-[1.03] ${
                  ratio === r
                    ? "border-[#C6FF3E] bg-[#C6FF3E]/10 text-[#C6FF3E]"
                    : "border-white/[0.08] bg-[#0A0A0A] text-[#A1A1AA] hover:text-[#F4F4F5]"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          <div className="mt-5 flex h-36 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0A0A0A] p-3">
            <div
              className={`flex items-center justify-center rounded border border-[#C6FF3E]/60 bg-black font-mono text-sm text-[#C6FF3E] transition-all duration-200 ${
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
        <div className="col-span-12 lg:col-span-7 rounded-xl border border-white/[0.08] bg-[#141414] p-6 transition-transform duration-200 hover:scale-[1.01]">
          <h3 className="font-display text-base font-semibold text-[#F4F4F5]">
            Multitrack timeline
          </h3>
          <p className="mt-1.5 text-sm text-[#A1A1AA]">Drag the clip block along V1.</p>
          <div
            onMouseMove={(e) => {
              if (!dragging) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const pct = ((e.clientX - rect.left) / rect.width) * 100;
              setClipLeft(Math.max(0, Math.min(62, Math.round(pct))));
            }}
            onMouseUp={() => setDragging(false)}
            onMouseLeave={() => setDragging(false)}
            className="mt-5 space-y-2.5 rounded-lg border border-white/[0.08] bg-[#0A0A0A] p-4 select-none"
          >
            <div className="relative h-9 rounded bg-[#141414]">
              <div
                onMouseDown={() => setDragging(true)}
                style={{ left: `${clipLeft}%`, width: "38%" }}
                className="absolute bottom-1 top-1 flex cursor-grab items-center rounded border border-[#C6FF3E] bg-[#1C1C1E] px-2.5 font-mono text-sm text-[#F4F4F5] active:cursor-grabbing"
              >
                V1 · Main Clip ({clipLeft}%)
              </div>
            </div>
            <div className="relative h-8 rounded bg-[#141414]">
              <div
                style={{ left: "12%", width: "44%" }}
                className="absolute bottom-1 top-1 flex items-center rounded border border-white/15 bg-[#0A0A0A] px-2.5 font-mono text-sm text-[#A1A1AA]"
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
