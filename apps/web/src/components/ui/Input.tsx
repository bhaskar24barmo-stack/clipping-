"use client";

import * as React from "react";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className = "", ...props }, ref) => {
  return (
    <input
      ref={ref}
      className={`h-9 w-full rounded-control border border-line bg-canvas px-3 text-xs text-ink placeholder:text-zinc-500 transition-colors duration-[120ms] focus:border-white/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-lime/70 ${className}`}
      {...props}
    />
  );
});
Input.displayName = "Input";
