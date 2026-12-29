"use client";

import * as React from "react";
import { useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";

interface MagneticButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary";
  strength?: number;
}

export function MagneticButton({
  variant = "primary",
  strength = 0.25,
  className = "",
  children,
  ...props
}: MagneticButtonProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const prefersReduced = useReducedMotion();
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const onMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (prefersReduced || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    setOffset({
      x: (e.clientX - cx) * strength,
      y: (e.clientY - cy) * strength,
    });
  };

  const reset = () => setOffset({ x: 0, y: 0 });

  const base =
    variant === "primary"
      ? "bg-lime text-black font-semibold"
      : "border border-white/15 bg-panel text-ink hover:border-white/30";

  return (
    <button
      ref={ref}
      type="button"
      onMouseMove={onMove}
      onMouseLeave={reset}
      style={{
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
      }}
      className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-control px-5 py-3 text-sm transition-all duration-200 ease-out hover:scale-[1.03] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime disabled:cursor-not-allowed disabled:opacity-40 ${base} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
