"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Play } from "lucide-react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { MagneticButton } from "./MagneticButton";

const HeroWebGLCanvas = dynamic(
  () => import("./HeroWebGLCanvas").then((mod) => mod.HeroWebGLCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full rounded-xl border border-white/[0.08] bg-[#141414] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border border-[#C6FF3E]/40 border-t-[#C6FF3E] animate-spin" />
      </div>
    ),
  }
);

const HEADLINE_WORDS = ["One", "long", "video.", "Many", "short", "clips."];

export function LandingHero() {
  const sectionRef = useRef<HTMLElement>(null);
  const scrollProgressRef = useRef<number>(0);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (prefersReducedMotion || !sectionRef.current) return;

    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: sectionRef.current,
        start: "top top",
        end: "bottom top",
        scrub: true,
        onUpdate: (self) => {
          scrollProgressRef.current = self.progress;
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, [prefersReducedMotion]);

  return (
    <section
      ref={sectionRef}
      className="relative overflow-hidden border-b border-white/[0.08] bg-[#0A0A0A]"
    >
      <div className="max-w-[1280px] mx-auto px-4 lg:px-8 pt-16 pb-20 lg:pt-24 lg:pb-28">
        <div className="grid grid-cols-12 gap-6 items-center">
          {/* Left 7 columns: Dominant headline, subtext, single primary CTA */}
          <div className="col-span-12 lg:col-span-7 flex flex-col items-start">
            <span className="font-mono text-xs uppercase tracking-[0.16em] text-[#A1A1AA] mb-6">
              The Cutting Room
            </span>

            <h1 className="font-display text-[44px] sm:text-[64px] font-semibold leading-[1.03] tracking-[-0.03em] text-[#F4F4F5] mb-6">
              {HEADLINE_WORDS.map((word, index) => {
                const isAccent = word === "clips.";
                if (prefersReducedMotion) {
                  return (
                    <span
                      key={`${word}-${index}`}
                      className={`inline-block mr-[0.26em] ${isAccent ? "text-[#C6FF3E]" : ""}`}
                    >
                      {word}
                    </span>
                  );
                }
                return (
                  <motion.span
                    key={`${word}-${index}`}
                    initial={{ opacity: 0, y: 18, filter: "blur(8px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    transition={{
                      duration: 0.45,
                      delay: index * 0.06,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className={`inline-block mr-[0.26em] ${isAccent ? "text-[#C6FF3E]" : ""}`}
                  >
                    {word}
                  </motion.span>
                );
              })}
            </h1>

            <p className="text-base text-[#A1A1AA] max-w-xl leading-relaxed mb-10">
              Upload a long video. Transcribe every word, cut the strongest standalone moments,
              refine captions in the timeline editor, and export ready-to-post 9:16 MP4s.
            </p>

            <div className="flex flex-wrap items-center gap-6">
              <Link href="/dashboard?upload=1">
                <MagneticButton variant="primary">
                  Upload a video
                  <ArrowRight className="w-4 h-4" />
                </MagneticButton>
              </Link>

              <a
                href="#how-it-works"
                className="inline-flex items-center gap-2 text-sm text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors duration-200 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                See the workflow
              </a>
            </div>
          </div>

          {/* Right 5 columns: WebGL 3D glassmorphism scene */}
          <div className="col-span-12 lg:col-span-5 h-[360px] sm:h-[420px] relative">
            <HeroWebGLCanvas scrollProgressRef={scrollProgressRef} />
          </div>
        </div>
      </div>
    </section>
  );
}
