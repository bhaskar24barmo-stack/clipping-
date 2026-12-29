"use client";

import Link from "next/link";
import { UploadCloud } from "lucide-react";
import { MagneticButton } from "./MagneticButton";

export function LandingClosingAndFooter() {
  return (
    <>
      <section className="mx-auto max-w-[1280px] px-4 py-24 lg:px-8 border-t border-white/[0.08]">
        <div className="grid grid-cols-12 gap-6 items-center rounded-xl border border-white/[0.08] bg-[#141414] p-8">
          <div className="col-span-12 md:col-span-8">
            <div className="relative mb-4 h-1.5 w-full rounded-full bg-[#0A0A0A]">
              <div className="h-full w-full rounded-full bg-white/15" />
              <span className="absolute right-0 top-1/2 h-4 w-1 -translate-y-1/2 rounded-full bg-[#C6FF3E]" />
            </div>
            <h2 className="font-display text-[32px] sm:text-[40px] font-semibold tracking-[-0.02em] text-[#F4F4F5]">
              Ready for the cutting room?
            </h2>
            <p className="mt-2 text-base text-[#A1A1AA]">
              Upload your first video and inspect real transcript-backed clips.
            </p>
          </div>

          <div className="col-span-12 md:col-span-4 flex md:justify-end">
            <Link href="/dashboard?upload=1">
              <MagneticButton variant="primary">
                <UploadCloud className="h-4 w-4" />
                Upload a video
              </MagneticButton>
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/[0.08] bg-[#0F0F11]">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-6 px-4 py-8 text-sm text-[#A1A1AA] lg:px-8">
          <span className="font-display font-semibold text-[#F4F4F5]">BARMO Clip Studio</span>
          <nav className="flex flex-wrap gap-6">
            <Link href="/dashboard" className="hover:text-[#F4F4F5] transition-colors duration-200 cursor-pointer">Dashboard</Link>
            <Link href="/projects" className="hover:text-[#F4F4F5] transition-colors duration-200 cursor-pointer">Projects</Link>
            <Link href="/clipper" className="hover:text-[#F4F4F5] transition-colors duration-200 cursor-pointer">Clipper</Link>
            <Link href="/assistant" className="hover:text-[#F4F4F5] transition-colors duration-200 cursor-pointer">Assistant</Link>
            <Link href="/editor" className="hover:text-[#F4F4F5] transition-colors duration-200 cursor-pointer">Editor</Link>
            <Link href="/exports" className="hover:text-[#F4F4F5] transition-colors duration-200 cursor-pointer">Exports</Link>
            <Link href="/settings" className="hover:text-[#F4F4F5] transition-colors duration-200 cursor-pointer">Settings</Link>
          </nav>
        </div>
      </footer>
    </>
  );
}
