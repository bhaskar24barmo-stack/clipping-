"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Clapperboard, Download, FileText, Scissors, UploadCloud } from "lucide-react";
import { MagneticButton } from "./MagneticButton";

const STEPS = [
  {
    id: "upload",
    title: "Upload",
    desc: "Drop MP4, MOV, WebM, or MKV files up to 2 GB with real progress tracking.",
    icon: UploadCloud,
    previewTitle: "Source Reel Imported",
    previewMeta: "1920x1080 · 42:18 · MP4",
  },
  {
    id: "transcribe",
    title: "Transcribe",
    desc: "Generate timestamped speech segments via configured Gemini or Whisper providers.",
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
    <section id="how-it-works" className="mx-auto max-w-[1280px] px-4 py-24 lg:px-8 border-t border-white/[0.08]">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
        <div>
          <h2 className="font-display text-[32px] sm:text-[40px] font-semibold tracking-[-0.02em] text-[#F4F4F5]">
            How it works
          </h2>
          <p className="mt-2 text-base text-[#A1A1AA]">
            One continuous path from raw footage to finished short-form MP4.
          </p>
        </div>

        <Link href="/dashboard?upload=1">
          <MagneticButton variant="primary">
            Start a project
            <ArrowRight className="h-4 w-4" />
          </MagneticButton>
        </Link>
      </div>

      {/* Desktop: Sticky Editor Mockup + Interactive Steps */}
      <div className="hidden grid-cols-12 gap-6 lg:grid">
        <div className="col-span-5 space-y-4">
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
                className={`w-full rounded-xl border p-5 text-left transition-all duration-200 cursor-pointer hover:scale-[1.01] ${
                  isCurrent
                    ? "border-[#C6FF3E]/60 bg-[#1C1C1E]"
                    : "border-white/[0.08] bg-[#141414] hover:border-white/20"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon className={`h-4 w-4 ${isCurrent ? "text-[#C6FF3E]" : "text-[#A1A1AA]"}`} />
                  <span className="font-display text-base font-semibold text-[#F4F4F5]">
                    {idx + 1}. {step.title}
                  </span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-[#A1A1AA]">{step.desc}</p>
              </button>
            );
          })}
        </div>

        <div className="col-span-7">
          <div className="sticky top-24 rounded-xl border border-white/[0.08] bg-[#141414] p-6">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <span className="font-mono text-sm text-[#C6FF3E]">
                STAGE 0{active + 1} / {current.title.toUpperCase()}
              </span>
              <CheckCircle2 className="h-4 w-4 text-[#C6FF3E]" />
            </div>

            <div className="mt-6 aspect-video rounded-lg border border-white/[0.08] bg-[#0A0A0A] p-6 flex flex-col justify-between">
              <div className="font-mono text-sm text-[#A1A1AA]">{current.previewMeta}</div>
              <div>
                <div className="font-display text-[32px] font-semibold leading-tight text-[#F4F4F5]">
                  {current.previewTitle}
                </div>
                <p className="mt-2 max-w-md text-sm text-[#A1A1AA]">{current.desc}</p>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#141414]">
                <div
                  className="h-full bg-[#C6FF3E] transition-all duration-300"
                  style={{ width: `${((active + 1) / STEPS.length) * 100}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile: Stacked Steps */}
      <div className="space-y-4 lg:hidden">
        {STEPS.map((step, idx) => {
          const Icon = step.icon;
          return (
            <div key={step.id} className="rounded-xl border border-white/[0.08] bg-[#141414] p-5">
              <div className="flex items-center gap-2.5">
                <Icon className="h-4 w-4 text-[#C6FF3E]" />
                <span className="font-display text-base font-semibold text-[#F4F4F5]">
                  {idx + 1}. {step.title}
                </span>
              </div>
              <p className="mt-1.5 text-sm text-[#A1A1AA]">{step.desc}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
