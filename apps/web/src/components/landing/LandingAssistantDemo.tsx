"use client";

import { useState } from "react";
import { Bot, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/Button";

export function LandingAssistantDemo() {
  const [applied, setApplied] = useState(false);

  return (
    <section className="mx-auto max-w-[1280px] px-4 py-16 lg:px-8">
      <div className="panel-surface rounded-panel p-6 lg:p-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="rounded-control border border-line bg-canvas px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-lime">
              Interactive Demo
            </span>
            <h2 className="font-display mt-2 text-2xl font-semibold tracking-tight text-ink">
              Project-aware AI Assistant
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-6">
            <div className="ml-auto max-w-xs rounded-panel bg-lime px-3.5 py-2.5 text-xs font-medium text-black">
              Apply a clean minimal caption style and switch to 9:16.
            </div>
            <div className="rounded-panel border border-line bg-canvas p-4 text-xs text-ink">
              <div className="mb-1.5 flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-muted">
                <Bot className="h-3.5 w-3.5 text-lime" /> Assistant (Demo)
              </div>
              <p className="text-muted">
                Proposed action: set aspect ratio to <span className="font-mono text-ink">9:16</span>{" "}
                and caption animation to <span className="font-mono text-ink">fade</span>.
              </p>
              <div className="mt-3">
                <Button
                  size="sm"
                  variant={applied ? "secondary" : "primary"}
                  onClick={() => setApplied((a) => !a)}
                >
                  {applied ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 text-lime" /> Applied to preview
                    </>
                  ) : (
                    "Apply change"
                  )}
                </Button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center rounded-panel border border-line bg-black p-6 lg:col-span-6">
            <div
              className={`flex flex-col justify-end rounded-clip border border-white/15 bg-panel p-4 transition-all duration-200 ${
                applied ? "aspect-[9/14] h-48 border-lime/60" : "aspect-video w-64"
              }`}
            >
              <div
                className={`rounded px-2.5 py-1 text-center text-xs font-semibold ${
                  applied ? "anim-fade bg-black/85 text-lime" : "bg-black/60 text-muted"
                }`}
              >
                {applied ? "Minimal 9:16 caption active" : "Default 16:9 frame"}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
