"use client";

import { useState } from "react";
import { Bot, CheckCircle2 } from "lucide-react";
import { MagneticButton } from "./MagneticButton";

export function LandingAssistantDemo() {
  const [applied, setApplied] = useState(false);

  return (
    <section className="mx-auto max-w-[1280px] px-4 py-24 lg:px-8 border-t border-white/[0.08]">
      <div className="mb-10">
        <h2 className="font-display text-[32px] sm:text-[40px] font-semibold tracking-[-0.02em] text-[#F4F4F5]">
          Project-aware AI Assistant
        </h2>
        <p className="mt-2 text-base text-[#A1A1AA]">
          Interactive demo — command aspect ratio, style presets, and captions directly.
        </p>
      </div>

      <div className="grid grid-cols-12 gap-6 rounded-xl border border-white/[0.08] bg-[#141414] p-6 lg:p-8">
        <div className="col-span-12 lg:col-span-6 space-y-4">
          <div className="ml-auto max-w-xs rounded-lg bg-[#C6FF3E] px-4 py-3 text-sm font-medium text-[#0A0A0A]">
            Apply a clean minimal caption style and switch to 9:16.
          </div>
          <div className="rounded-lg border border-white/[0.08] bg-[#0A0A0A] p-5 text-sm text-[#F4F4F5]">
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-[#A1A1AA]">
              <Bot className="h-4 w-4 text-[#C6FF3E]" /> Assistant (Demo)
            </div>
            <p className="text-sm text-[#A1A1AA]">
              Proposed action: set aspect ratio to{" "}
              <span className="font-mono text-[#F4F4F5]">9:16</span> and caption animation to{" "}
              <span className="font-mono text-[#F4F4F5]">fade</span>.
            </p>
            <div className="mt-4">
              <MagneticButton
                variant={applied ? "secondary" : "primary"}
                onClick={() => setApplied((a) => !a)}
                className="px-4 py-2 text-sm"
              >
                {applied ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-[#C6FF3E]" /> Applied to preview
                  </>
                ) : (
                  "Apply change"
                )}
              </MagneticButton>
            </div>
          </div>
        </div>

        <div className="col-span-12 lg:col-span-6 flex items-center justify-center rounded-lg border border-white/[0.08] bg-[#0A0A0A] p-6">
          <div
            className={`flex flex-col justify-end rounded-lg border bg-[#141414] p-4 transition-all duration-300 ${
              applied
                ? "aspect-[9/14] h-52 border-[#C6FF3E]/60"
                : "aspect-video w-64 border-white/15"
            }`}
          >
            <div
              className={`rounded px-3 py-1.5 text-center text-sm font-semibold ${
                applied ? "anim-fade bg-black/85 text-[#C6FF3E]" : "bg-black/60 text-[#A1A1AA]"
              }`}
            >
              {applied ? "Minimal 9:16 caption active" : "Default 16:9 frame"}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
