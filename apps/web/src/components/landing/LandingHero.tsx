"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { Scissors, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/Button";

const SPROCKETS = Array.from({ length: 24 });
const HERO_CLIPS = [
  { time: "00:14 — 00:41", caption: "First, cut the dead air." },
  { time: "01:08 — 01:36", caption: "Keep the core argument." },
  { time: "02:22 — 02:51", caption: "Export in 9:16." },
];

export function LandingHero() {
  const prefersReduced = useReducedMotion();

  return (
    <section className="mx-auto max-w-[1280px] px-4 pb-16 pt-12 lg:px-8 lg:pt-20">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-9">
          <h1 className="font-display text-[44px] font-bold leading-[1.03] tracking-[-0.03em] text-ink sm:text-[64px]">
            One long video. Many short clips.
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
      <div className="panel-surface film-grain relative mt-12 overflow-hidden rounded-panel p-4 sm:p-6">
        <div className="mb-4 flex justify-between gap-2 opacity-40" aria-hidden="true">
          {SPROCKETS.map((_, i) => (
            <span key={i} className="h-2.5 w-4 rounded-[2px] border border-white/25 bg-rail" />
          ))}
        </div>

        <div className="relative overflow-hidden rounded-control border border-line bg-canvas p-4">
          {!prefersReduced && (
            <motion.div
              initial={{ left: "0%" }}
              animate={{ left: "100%" }}
              transition={{ duration: 2.3, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-none absolute bottom-0 top-0 z-20 w-0.5 bg-lime"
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
                className="flex aspect-[9/12] flex-col justify-between rounded-clip border border-white/15 bg-panel p-4 sm:aspect-[9/14]"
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

                <div className="my-auto flex flex-col gap-1.5 opacity-40" aria-hidden="true">
                  <div className="h-1.5 w-3/4 rounded-full bg-white/20" />
                  <div className="h-1.5 w-1/2 rounded-full bg-white/15" />
                </div>

                <div className="rounded-control bg-black/85 px-3 py-2 text-center text-xs font-semibold text-ink">
                  {clip.caption}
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
    </section>
  );
}
