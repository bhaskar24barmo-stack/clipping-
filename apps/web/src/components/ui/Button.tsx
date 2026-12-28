"use client";

import * as React from "react";
import { AlertCircle, Check, Loader2 } from "lucide-react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";
type ButtonStatus = "idle" | "loading" | "success" | "error";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  status?: ButtonStatus;
}

const VARIANT_CLASSES: Record<Variant, string> = {
  primary:
    "relative overflow-hidden bg-lime text-black font-semibold hover:brightness-95",
  secondary:
    "bg-panel text-ink border border-line hover:bg-raised hover:border-white/20",
  ghost:
    "bg-transparent text-muted hover:bg-white/[0.06] hover:text-ink",
  danger:
    "bg-red-950/60 text-red-300 border border-red-900/70 hover:bg-red-900/60 hover:text-white",
};

const SIZE_CLASSES: Record<Size, string> = {
  sm: "h-8 px-3 text-xs",
  md: "h-9 px-3.5 text-xs",
  lg: "h-10 px-4 text-sm",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = "secondary",
      size = "md",
      status = "idle",
      className = "",
      type = "button",
      children,
      disabled,
      ...props
    },
    ref
  ) => {
    const isBusy = status === "loading";
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isBusy}
        className={`group inline-flex items-center justify-center gap-1.5 rounded-control font-medium transition-all duration-[100ms] active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:pointer-events-none disabled:opacity-40 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
        {...props}
      >
        {variant === "primary" && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/35 to-transparent transition-transform duration-300 group-hover:translate-x-full motion-reduce:hidden"
          />
        )}
        <span
          className={`relative z-10 inline-flex items-center gap-1.5 ${
            status !== "idle" ? "opacity-0" : "opacity-100"
          }`}
        >
          {children}
        </span>
        {status !== "idle" && (
          <span className="absolute inset-0 z-10 flex items-center justify-center">
            {status === "loading" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {status === "success" && <Check className="h-3.5 w-3.5" />}
            {status === "error" && <AlertCircle className="h-3.5 w-3.5 text-red-400" />}
          </span>
        )}
      </button>
    );
  }
);
Button.displayName = "Button";
