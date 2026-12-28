"use client";

import { useId } from "react";
import { motion, useReducedMotion } from "framer-motion";

export interface TabItem<T extends string> {
  id: T;
  label: string;
}

interface TabsProps<T extends string> {
  items: readonly TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  className = "",
}: TabsProps<T>) {
  const uid = useId();
  const prefersReduced = useReducedMotion();

  return (
    <div
      role="tablist"
      className={`inline-flex rounded-control border border-line bg-canvas p-0.5 ${className}`}
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={`relative rounded-[4px] px-3 py-1.5 text-xs font-medium transition-colors duration-[120ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime ${
              active ? "text-ink" : "text-muted hover:text-ink"
            }`}
          >
            {active && (
              <motion.span
                layoutId={`tab-pill-${uid}`}
                transition={
                  prefersReduced
                    ? { duration: 0 }
                    : { duration: 0.18, ease: [0.22, 1, 0.36, 1] }
                }
                className="absolute inset-0 rounded-[4px] bg-raised"
              />
            )}
            <span className="relative z-10">{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
