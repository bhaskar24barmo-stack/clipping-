"use client";

import React, { useMemo } from "react";
import { Player } from "@remotion/player";
import { ClipComposition } from "@/remotion/ClipComposition";
import {
  getDimensionsForAspect,
  type EditPlan,
} from "@/lib/edit-plan";

interface RemotionClipPreviewProps {
  plan: EditPlan;
  videoSrc: string | null;
  safeArea?: boolean;
  beforeAfter?: boolean;
  onFrameChange?: (frame: number) => void;
}

export const RemotionClipPreview: React.FC<RemotionClipPreviewProps> = ({
  plan,
  videoSrc,
  safeArea = true,
  beforeAfter = false,
}) => {
  const dims = useMemo(
    () => getDimensionsForAspect(plan.aspectRatio),
    [plan.aspectRatio]
  );

  const durationInFrames = Math.max(
    1,
    Math.round(plan.durationSeconds * plan.fps)
  );

  return (
    <div className="relative flex items-center justify-center w-full h-full">
      <div
        className="relative overflow-hidden rounded-lg border border-white/15 bg-black shadow-2xl"
        style={{
          aspectRatio: `${dims.width} / ${dims.height}`,
          maxHeight: "100%",
          maxWidth: "100%",
          height: plan.aspectRatio === "9:16" ? "100%" : "auto",
          width: plan.aspectRatio === "16:9" ? "100%" : "auto",
        }}
      >
        <Player
          component={ClipComposition as unknown as React.ComponentType<Record<string, unknown>>}
          inputProps={{
            plan,
            videoSrc,
            isRender: false,
            beforeAfter,
          }}
          durationInFrames={durationInFrames}
          compositionWidth={dims.width}
          compositionHeight={dims.height}
          fps={plan.fps}
          controls
          style={{
            width: "100%",
            height: "100%",
          }}
        />

        {safeArea && (
          <div className="pointer-events-none absolute inset-0 border border-dashed border-[#C6FF3E]/30">
            <div className="absolute inset-x-4 top-[10%] bottom-[16%] rounded border border-dashed border-white/15" />
          </div>
        )}
      </div>
    </div>
  );
};
