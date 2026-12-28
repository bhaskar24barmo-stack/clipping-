"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { Play, Scissors, Sparkles, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/Button";

const SPROCKETS = Array.from({ length: 24 });
const HERO_CLIPS = [
  {
    time: "00:14 — 00:41",
    caption: ["First,", "cut", "the", "dead air."],
    highlight: 3,
    wave: [0.35, 0.75, 0.5, 0.9, 0.65, 0.4, 0.85, 0.6, 0.95, 0.45],
  },
  {
    time: "01:08 — 01:36",
    caption: ["Keep", "the", "core", "argument."],
    highlight: 2,
    wave: [0.5, 0.8, 0.95, 0.6, 0.4, 0.7, 0.88, 0.55, 0.75, 0.4],
  },
  {
    time: "02:22 — 02:51",
    caption: ["Export", "in", "9:16", "studio."],
    highlight: 2,
    wave: [0.4, 0.6, 0.85, 0.92, 0.7, 0.5, 0.65, 0.9, 0.55, 0.75],
  },
];

export function LandingHero() {
  const prefersReduced = useReducedMotion();

  return (
    <section className="relative overflow-hidden">
      {/* Atmospheric Cutting Room Spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-24 h-[460px]"
        style={{
          background:
            "radial-gradient(ellipse 70% 55% at 50% 0%, rgba(198,255,62,0.12), transparent 72%)",
        }}
      />

      <div className="relative mx-auto max-w-[1280px] px-4 pb-16 pt-12 lg:px-8 lg:pt-20">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-9">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-panel px-3 py-1 text-[11px] font-medium text-muted">
              <Sparkles className="h-3 w-3 text-lime" />
              <span>The Cutting Room · AI Video Studio</span>
            </div>

            <h1 className="font-display text-[44px] font-bold leading-[1.02] tracking-[-0.03em] text-ink sm:text-[64px]">
              One long video.{" "}
              <span className="text-lime">Many short clips.</span>
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-muted">
              Upload a podcast, interview, or webinar—transcribe speech, isolate standalone moments, and cut for every aspect ratio in one cutting room.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href="/dashboard?upload=1">
                <Button variant="primary" size="lg">
                  <UploadCloud className="h-4 w-4" />
                  Upload a video
                </Button>
              </Link>
              <Link href="/dashboard">
                <Button variant="secondary" size="lg">
                  Open studio
                </Button>
              </Link>
            </div>
          </div>
        </div>

        {/* Wide Cutting-Room Filmstrip */}
        <div className="panel-surface film-grain relative mt-12 overflow-hidden rounded-panel p-4 shadow-2xl sm:p-6">
          <div className="mb-4 flex justify-between gap-2 opacity-40" aria-hidden="true">
            {SPROCKETS.map((_, i) => (
              <span key={i} className="h-2.5 w-4 rounded-[2px] border border-white/25 bg-rail" />
            ))}
          </div>

          <div className="relative overflow-hidden rounded-control border border-line bg-canvas p-4 sm:p-5">
            {!prefersReduced && (
              <motion.div
                initial={{ left: "0%" }}
                animate={{ left: "100%" }}
                transition={{ duration: 2.3, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute bottom-0 top-0 z-20 w-0.5 bg-lime shadow-[0_0_12px_#C6FF3E]"
              />
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {HERO_CLIPS.map((clip, idx) => (
                <motion.div
                  key={clip.time}
                  initial={prefersReduced ? { y: 0, opacity: 1 } : { y: 12, opacity: 0.4 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={
                    prefersReduced
                      ? { duration: 0 }
                      : { delay: 0.45 + idx * 0.55, duration: 0.32, ease: [0.22, 1, 0.36, 1] }
                  }
                  className="group relative flex aspect-[9/12] flex-col justify-between overflow-hidden rounded-panel border border-white/15 bg-gradient-to-b from-[#17171A] to-[#0D0D0F] p-4 transition-colors hover:border-lime/50 sm:aspect-[9/14]"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-lime">
                      <Scissors className="h-3 w-3" />
                      {clip.time}
                    </span>
                    <span className="rounded-[4px] border border-line bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-muted">
                      9:16
                    </span>
                  </div>

                  {/* Center Play Glyph & Waveform */}
                  <div className="my-auto flex flex-col items-center gap-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/60 text-ink transition-transform group-hover:scale-105 group-hover:border-lime/60 group-hover:text-lime">
                      <Play className="ml-0.5 h-4 w-4" />
                    </div>
                    <div className="flex h-8 w-full items-center justify-center gap-1 px-4" aria-hidden="true">
                      {clip.wave.map((h, wi) => (
                        <span
                          key={wi}
                          style={{ height: `${Math.round(h * 100)}%` }}
                          className={`w-1 rounded-full ${
                            wi === 4 || wi === 5 ? "bg-lime/80" : "bg-white/20"
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Word-by-word Highlighted Caption */}
                  <div className="rounded-control border border-white/10 bg-black/90 px-3 py-2 text-center text-xs font-semibold">
                    {clip.caption.map((word, wIdx) => (
                      <span
                        key={wIdx}
                        className={
                          wIdx === clip.highlight
                            ? "mx-0.5 rounded bg-lime px-1 text-black"
                            : "mx-0.5 text-ink"
                        }
                      >
                        {word}
                      </span>
                    ))}
                  </div>
                </motion.div>
              ))}
            </div>
          </div>

          <div className="mt-4 flex justify-between gap-2 opacity-40" aria-hidden="true">
            {SPROCKETS.map((_, i) => (
              <span key={i} className="h-2.5 w-4 rounded-[2px] border border-white/25 bg-rail" />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
