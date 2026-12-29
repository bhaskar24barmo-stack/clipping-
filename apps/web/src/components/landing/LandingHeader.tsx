"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { MagneticButton } from "./MagneticButton";

export function LandingHeader() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 transition-colors duration-200 ${
        scrolled
          ? "border-b border-white/[0.08] bg-[#0A0A0A]/95 backdrop-blur-md"
          : "border-b border-transparent bg-transparent"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5 cursor-pointer">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#C6FF3E] text-[#0A0A0A]">
            <Sparkles className="h-4 w-4 stroke-[2.25]" />
          </div>
          <span className="font-display text-base font-bold tracking-tight text-[#F4F4F5]">
            BARMO
          </span>
        </Link>

        <nav className="hidden items-center gap-6 text-sm font-medium text-[#A1A1AA] sm:flex">
          <a
            href="#how-it-works"
            className="transition-colors duration-200 hover:text-[#F4F4F5] cursor-pointer"
          >
            How it works
          </a>
          <a
            href="#features"
            className="transition-colors duration-200 hover:text-[#F4F4F5] cursor-pointer"
          >
            Features
          </a>
        </nav>

        <Link href="/dashboard">
          <MagneticButton variant="primary" className="px-4 py-2 text-xs">
            Open studio
          </MagneticButton>
        </Link>
      </div>
    </header>
  );
}
