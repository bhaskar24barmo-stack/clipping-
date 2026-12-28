"use client";

import { useState } from "react";
import { CheckCircle2, Clapperboard, Download, FileText, Scissors, UploadCloud } from "lucide-react";

const STEPS = [
  {
    id: "upload",
    title: "Upload",
    desc: "Drop MP4, MOV, WebM, or MKV files up to 2 GB with real frame-by-frame progress.",
    icon: UploadCloud,
    previewTitle: "Source Reel Imported",
    previewMeta: "1920x1080 · 42:18 · MP4",
  },
  {
    id: "transcribe",
    title: "Transcribe",
    desc: "Generate timestamped speech segments via configured Whisper or Gemini providers.",
    icon: FileText,
    previewTitle: "Timestamped Transcript",
    previewMeta: "00:14.2 — Speech detected",
  },
  {
    id: "clips",
    title: "Find clips",
    desc: "Discover standalone moments with explainable context and opening-strength breakdowns.",
    icon: Scissors,
    previewTitle: "3 Candidate Clips Ranked",
    previewMeta: "00:14–00:41 · Score 88",
  },
  {
    id: "edit",
    title: "Edit",
    desc: "Refine on a multitrack timeline with animated captions, split/trim, and AI Director.",
    icon: Clapperboard,
    previewTitle: "Multitrack Timeline",
    previewMeta: "V1 · A1 · C1 · T1 synced",
  },
  {
    id: "export",
    title: "Export",
    desc: "Queue non-blocking FFmpeg renders in 9:16, 16:9, or 1:1 and download MP4s.",
    icon: Download,
    previewTitle: "MP4 Deliverable Ready",
    previewMeta: "1080x1920 · 30 fps",
  },
];

export function LandingWorkflow() {
  const [active, setActive] = useState(0);
  const current = STEPS[active];

  return (
    <section id="how-it-works" className="mx-auto max-w-[1280px] px-4 py-20 lg:px-8">
      <div className="mb-10">
        <div className="timecode-divider mb-4" aria-hidden="true" />
        <h2 className="font-display text-[28px] font-semibold tracking-[-0.02em] text-ink sm:text-[36px]">
          How it works
        </h2>
        <p className="mt-1 text-sm text-muted">
          One continuous path from raw footage to finished short-form MP4.
        </p>
      </div>

      {/* Desktop: Sticky Editor Mockup + Scrollable/Clickable Steps */}
      <div className="hidden grid-cols-12 gap-8 lg:grid">
        <div className="col-span-5 space-y-3">
          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            const isCurrent = idx === active;
            return (
              <button
                key={step.id}
                type="button"
                onMouseEnter={() => setActive(idx)}
                onFocus={() => setActive(idx)}
                onClick={() => setActive(idx)}
                className={`w-full rounded-panel border p-5 text-left transition-colors duration-[120ms] ${
                  isCurrent
                    ? "border-lime/60 bg-raised"
                    : "border-line bg-panel hover:border-white/20"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon className={`h-4 w-4 ${isCurrent ? "text-lime" : "text-muted"}`} />
                  <span className="font-display text-base font-semibold text-ink">
                    {idx + 1}. {step.title}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">{step.desc}</p>
              </button>
            );
          })}
        </div>

        <div className="col-span-7">
          <div className="panel-surface sticky top-24 rounded-panel p-6">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <span className="font-mono text-xs text-lime">
                STAGE 0{active + 1} / {current.title.toUpperCase()}
              </span>
              <CheckCircle2 className="h-4 w-4 text-lime" />
            </div>

            <div className="mt-5 aspect-video rounded-control border border-line bg-canvas p-6 flex flex-col justify-between">
              <div className="font-mono text-xs text-muted">{current.previewMeta}</div>
              <div>
                <div className="font-display text-2xl font-semibold text-ink">
                  {current.previewTitle}
                </div>
                <p className="mt-1 max-w-md text-xs text-muted">{current.desc}</p>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-panel">
                <div
                  className="h-full bg-lime transition-all duration-300"
                  style={{ width: `${((active + 1) / STEPS.length) * 100}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile: Stacked Steps */}
      <div className="space-y-3 lg:hidden">
        {STEPS.map((step, idx) => {
          const Icon = step.icon;
          return (
            <div key={step.id} className="panel-surface rounded-panel p-4">
              <div className="flex items-center gap-2">
                <Icon className="h-4 w-4 text-lime" />
                <span className="font-display text-sm font-semibold text-ink">
                  {idx + 1}. {step.title}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-muted">{step.desc}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
