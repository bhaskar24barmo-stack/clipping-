"use client";

import Link from "next/link";
import { UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/Button";

export function LandingClosingAndFooter() {
  return (
    <>
      <section className="mx-auto max-w-[1280px] px-4 py-16 lg:px-8">
        <div className="panel-surface flex flex-col justify-between gap-6 rounded-panel p-8 md:flex-row md:items-center">
          <div className="flex-1">
            <div className="relative mb-3 h-2 w-full rounded-full bg-canvas">
              <div className="h-full w-full rounded-full bg-white/15" />
              <span className="absolute right-0 top-1/2 h-4 w-1 -translate-y-1/2 rounded-full bg-lime" />
            </div>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">
              Ready for the cutting room?
            </h2>
            <p className="mt-1 text-xs text-muted">
              Upload your first video and inspect real transcript-backed clips.
            </p>
          </div>

          <Link href="/dashboard?upload=1">
            <Button variant="primary" size="lg">
              <UploadCloud className="h-4 w-4" />
              Upload a video
            </Button>
          </Link>
        </div>
      </section>

      <footer className="border-t border-line bg-rail">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-4 py-8 text-xs text-muted lg:px-8">
          <span className="font-display font-semibold text-ink">BARMO Clip Studio</span>
          <nav className="flex flex-wrap gap-5">
            <Link href="/dashboard" className="hover:text-ink">Dashboard</Link>
            <Link href="/projects" className="hover:text-ink">Projects</Link>
            <Link href="/clipper" className="hover:text-ink">Clipper</Link>
            <Link href="/assistant" className="hover:text-ink">Assistant</Link>
            <Link href="/editor" className="hover:text-ink">Editor</Link>
            <Link href="/exports" className="hover:text-ink">Exports</Link>
            <Link href="/settings" className="hover:text-ink">Settings</Link>
          </nav>
        </div>
      </footer>
    </>
  );
}
