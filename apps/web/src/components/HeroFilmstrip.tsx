"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Scissors } from "lucide-react";

const SPROCKETS = Array.from({ length: 18 });
const CLIPS = [
  { label: "00:14 — 00:42", tag: "9:16" },
  { label: "01:08 — 01:39", tag: "9:16" },
  { label: "02:21 — 02:54", tag: "9:16" },
];

export function HeroFilmstrip() {
  const prefersReduced = useReducedMotion();
  const [runKey, setRunKey] = useState(0);
  const [playedOnce, setPlayedOnce] = useState(false);

  useEffect(() => {
    if (prefersReduced) return;
    try {
      const seen = sessionStorage.getItem("barmo_hero_played");
      if (!seen) {
        sessionStorage.setItem("barmo_hero_played", "1");
        setRunKey(1);
      } else {
        setPlayedOnce(true);
      }
    } catch {
      setRunKey(1);
    }
  }, [prefersReduced]);

  const replay = () => {
    if (prefersReduced) return;
    setPlayedOnce(false);
    setRunKey((k) => k + 1);
  };

  return (
    <div
      onMouseEnter={replay}
      className="relative mt-6 overflow-hidden rounded-panel border border-line bg-canvas p-4"
    >
      {/* Top Sprocket Holes */}
      <div className="mb-3 flex justify-between gap-2 opacity-40" aria-hidden="true">
        {SPROCKETS.map((_, i) => (
          <span key={i} className="h-2 w-3.5 rounded-[2px] border border-white/25 bg-rail" />
        ))}
      </div>

      {/* Horizontal Filmstrip + Sweeping Playhead */}
      <div className="relative flex h-24 items-center gap-3 overflow-hidden rounded-control border border-line bg-rail px-3">
        {!prefersReduced && runKey > 0 && (
          <motion.div
            key={`playhead-${runKey}`}
            initial={{ left: "0%" }}
            animate={{ left: "100%" }}
            transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute bottom-0 top-0 z-20 w-0.5 bg-lime"
          />
        )}

        <div className="grid w-full grid-cols-3 gap-3">
          {CLIPS.map((clip, idx) => (
            <motion.div
              key={`${runKey}-${clip.label}`}
              initial={
                prefersReduced || playedOnce
                  ? { y: 0, opacity: 1 }
                  : { y: 8, opacity: 0.45 }
              }
              animate={{ y: -2, opacity: 1 }}
              transition={
                prefersReduced || playedOnce
                  ? { duration: 0 }
                  : { delay: 0.35 + idx * 0.35, duration: 0.32, ease: [0.22, 1, 0.36, 1] }
              }
              className="flex items-center justify-between rounded-clip border border-white/15 bg-panel px-3 py-2.5"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Scissors className="h-3.5 w-3.5 shrink-0 text-lime" />
                <span className="truncate font-mono text-[11px] text-ink">
                  {clip.label}
                </span>
              </div>
              <span className="ml-2 shrink-0 rounded-[4px] border border-line bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-muted">
                {clip.tag}
              </span>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Bottom Sprocket Holes */}
      <div className="mt-3 flex justify-between gap-2 opacity-40" aria-hidden="true">
        {SPROCKETS.map((_, i) => (
          <span key={i} className="h-2 w-3.5 rounded-[2px] border border-white/25 bg-rail" />
        ))}
      </div>
    </div>
  );
}
