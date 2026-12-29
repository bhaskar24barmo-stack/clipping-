import React from "react";
import { Composition } from "remotion";
import {
  ClipComposition,
  type ClipCompositionProps,
} from "../../../apps/web/src/remotion/ClipComposition";
import {
  createDefaultEditPlan,
  getDimensionsForAspect,
} from "../../../apps/web/src/lib/edit-plan";

const defaultPlan = createDefaultEditPlan({
  projectId: "preview",
  durationSeconds: 15,
  aspectRatio: "9:16",
});

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="BarmoClip"
      component={ClipComposition as unknown as React.ComponentType<Record<string, unknown>>}
      durationInFrames={450}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={
        {
          plan: defaultPlan,
          videoSrc: null,
          isRender: true,
        } satisfies ClipCompositionProps
      }
      calculateMetadata={({ props }) => {
        const p = (props as unknown as ClipCompositionProps).plan || defaultPlan;
        const dims = getDimensionsForAspect(p.aspectRatio);
        return {
          durationInFrames: Math.max(1, Math.round(p.durationSeconds * p.fps)),
          fps: p.fps,
          width: dims.width,
          height: dims.height,
        };
      }}
    />
  );
};
