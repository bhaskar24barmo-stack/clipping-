"use client";

import React from "react";
import {
  AbsoluteFill,
  OffthreadVideo,
  Html5Video,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { EditPlan } from "../lib/edit-plan";
import { ensureWordTimings } from "../lib/caption-presets";

export interface ClipCompositionProps {
  plan: EditPlan;
  videoSrc: string | null;
  isRender?: boolean;
  beforeAfter?: boolean;
}

function buildFilterString(color: EditPlan["color"], bypassed = false): string {
  if (bypassed) return "none";
  const s = color.strength;
  let brightness = 1 + color.exposure * 0.35;
  let contrast = 1 + color.contrast * 0.4 + color.sharpness * 0.12;
  let saturate = 1 + color.saturation * 0.5;
  let sepia = 0;
  let grayscale = 0;
  let hueRotate = color.temperature * -18;

  switch (color.look) {
    case "warm-cinematic":
      sepia = 0.18 * s;
      contrast += 0.08 * s;
      saturate += 0.1 * s;
      break;
    case "teal-orange":
      contrast += 0.14 * s;
      saturate += 0.22 * s;
      hueRotate += -6 * s;
      break;
    case "bw":
      grayscale = s;
      contrast += 0.15 * s;
      break;
    case "vintage-film":
      sepia = 0.38 * s;
      contrast -= 0.05 * s;
      saturate -= 0.15 * s;
      break;
    case "vhs":
      contrast += 0.12 * s;
      saturate += 0.28 * s;
      hueRotate += 8 * s;
      break;
    case "vivid":
      saturate += 0.42 * s;
      contrast += 0.1 * s;
      break;
    case "soft-portrait":
      brightness += 0.06 * s;
      contrast -= 0.08 * s;
      break;
    default:
      break;
  }

  return `brightness(${brightness.toFixed(2)}) contrast(${contrast.toFixed(
    2
  )}) saturate(${saturate.toFixed(2)}) sepia(${sepia.toFixed(
    2
  )}) grayscale(${grayscale.toFixed(2)}) hue-rotate(${hueRotate.toFixed(1)}deg)`;
}

function interpolateCrop(
  keyframes: EditPlan["cropKeyframes"],
  time: number
): { x: number; y: number } {
  if (!keyframes || keyframes.length === 0) return { x: 0.5, y: 0.45 };
  if (keyframes.length === 1 || time <= keyframes[0].time) {
    return { x: keyframes[0].x, y: keyframes[0].y };
  }
  const last = keyframes[keyframes.length - 1];
  if (time >= last.time) return { x: last.x, y: last.y };

  for (let i = 0; i < keyframes.length - 1; i++) {
    const a = keyframes[i];
    const b = keyframes[i + 1];
    if (time >= a.time && time <= b.time) {
      const t = (time - a.time) / Math.max(0.01, b.time - a.time);
      return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
      };
    }
  }
  return { x: 0.5, y: 0.45 };
}

export const ClipComposition: React.FC<ClipCompositionProps> = ({
  plan,
  videoSrc,
  isRender = false,
  beforeAfter = false,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentTime = frame / fps;

  // Crop / Auto-reframe
  const cropCenter = beforeAfter
    ? { x: 0.5, y: 0.5 }
    : interpolateCrop(plan.cropKeyframes, currentTime);

  // Active zoom interpolation (5 types)
  const activeZoom = beforeAfter
    ? undefined
    : plan.zooms.find((z) => currentTime >= z.start && currentTime <= z.end);
  let zoomScale = 1;
  let zoomOriginX = cropCenter.x;
  let zoomOriginY = cropCenter.y;
  if (activeZoom) {
    const progress =
      (currentTime - activeZoom.start) /
      Math.max(0.05, activeZoom.end - activeZoom.start);
    if (activeZoom.type === "pull-out") {
      zoomScale = interpolate(progress, [0, 1], [activeZoom.scale, 1]);
    } else if (activeZoom.type === "punch-in" || activeZoom.type === "snap-zoom") {
      const snapFrames = activeZoom.type === "snap-zoom" ? 4 : 8;
      const localF = Math.round((currentTime - activeZoom.start) * fps);
      zoomScale = interpolate(localF, [0, snapFrames], [1, activeZoom.scale], {
        extrapolateRight: "clamp",
      });
    } else {
      zoomScale = interpolate(progress, [0, 1], [1, activeZoom.scale]);
    }
    if (activeZoom.type !== "face-follow") {
      zoomOriginX = activeZoom.x;
      zoomOriginY = activeZoom.y;
    }
  }

  // Active effects (8 types)
  const activeEffects = beforeAfter
    ? []
    : plan.effects.filter((e) => currentTime >= e.start && currentTime <= e.end);
  const shakeFx = activeEffects.find((e) => e.type === "shake");
  const flashFx = activeEffects.find((e) => e.type === "flash");
  const blurFx = activeEffects.find((e) => e.type === "blur");
  const glitchFx = activeEffects.find((e) => e.type === "glitch");
  const grainFx = activeEffects.find((e) => e.type === "film-grain");
  const vignetteFx = activeEffects.find((e) => e.type === "vignette");

  const shakeX = shakeFx
    ? Math.sin(frame * 1.9) * 10 * shakeFx.intensity
    : glitchFx
    ? (frame % 3 === 0 ? 8 : -6) * glitchFx.intensity
    : 0;
  const shakeY = shakeFx ? Math.cos(frame * 2.3) * 8 * shakeFx.intensity : 0;
  const extraBlur = blurFx ? ` blur(${(blurFx.intensity * 6).toFixed(1)}px)` : "";

  // Transitions
  const activeTransition = beforeAfter
    ? undefined
    : plan.transitions.find(
        (tr) => Math.abs(currentTime - tr.at) <= tr.duration / 2
      );
  let transitionOpacity = 1;
  let transitionTranslateX = 0;
  let transitionScale = 1;
  if (activeTransition) {
    const tNorm =
      1 -
      Math.abs(currentTime - activeTransition.at) /
        Math.max(0.05, activeTransition.duration / 2);
    if (activeTransition.type === "crossfade") {
      transitionOpacity = interpolate(tNorm, [0, 1], [1, 0.35]);
    } else if (activeTransition.type === "whip" || activeTransition.type === "slide") {
      transitionTranslateX = interpolate(tNorm, [0, 1], [0, -40]);
    } else if (activeTransition.type === "zoom") {
      transitionScale = interpolate(tNorm, [0, 1], [1, 1.18]);
    }
  }

  // Active caption
  const activeCaptionIndex = plan.captions.findIndex(
    (c) => currentTime >= c.start && currentTime <= c.end
  );
  const activeCaption =
    activeCaptionIndex >= 0 ? plan.captions[activeCaptionIndex] : undefined;

  // Active text overlays
  const activeOverlays = plan.textOverlays.filter(
    (t) => currentTime >= t.start && currentTime <= t.end
  );

  const filterStr = `${buildFilterString(plan.color, beforeAfter)}${extraBlur}`;
  const VideoTag = isRender ? OffthreadVideo : Html5Video;

  const cuts =
    plan.cuts.length > 0
      ? plan.cuts
      : [
          {
            id: "full",
            start: 0,
            end: plan.durationSeconds,
            sourceStart: 0,
            sourceEnd: plan.durationSeconds,
          },
        ];

  const posClass =
    plan.captionStyle.position === "top"
      ? "top-[12%]"
      : plan.captionStyle.position === "center"
      ? "top-1/2 -translate-y-1/2"
      : "bottom-[17%]";

  const renderCaptionContent = () => {
    if (!activeCaption) return null;
    const words = ensureWordTimings(activeCaption);
    const preset = plan.captionStyle.preset;
    const wordsPerLine = Math.max(1, plan.captionStyle.wordsPerLine || 4);
    const segStartFrame = Math.round(activeCaption.start * fps);
    const localFrame = Math.max(0, frame - segStartFrame);

    const activeWordIdx = Math.max(
      0,
      words.findIndex((w) => currentTime >= w.start && currentTime <= w.end)
    );
    const chunkIndex = Math.floor(activeWordIdx / wordsPerLine);
    const visibleWords =
      preset === "one-word-punch"
        ? [words[activeWordIdx] || words[0]].filter(Boolean)
        : words.slice(
            chunkIndex * wordsPerLine,
            (chunkIndex + 1) * wordsPerLine
          );

    const entranceY =
      preset === "slide-up"
        ? interpolate(localFrame, [0, 8], [18, 0], { extrapolateRight: "clamp" })
        : 0;
    const entranceScale =
      preset === "bounce"
        ? spring({ frame: localFrame, fps, config: { damping: 10, stiffness: 180 } })
        : 1;

    const speakerAltColor =
      preset === "podcast-two-speaker" && activeCaptionIndex % 2 === 1
        ? "#38BDF8"
        : plan.captionStyle.highlightColor;

    const outlineShadow =
      plan.captionStyle.outlineColor &&
      plan.captionStyle.outlineColor !== "transparent"
        ? `-2px -2px 0 ${plan.captionStyle.outlineColor}, 2px -2px 0 ${plan.captionStyle.outlineColor}, -2px 2px 0 ${plan.captionStyle.outlineColor}, 2px 2px 0 ${plan.captionStyle.outlineColor}`
        : "";

    return (
      <div
        className={`absolute inset-x-0 flex justify-center px-6 ${posClass}`}
        style={{
          pointerEvents: "none",
          transform: `translateY(${entranceY}px) scale(${entranceScale})`,
        }}
      >
        <div
          style={{
            backgroundColor: plan.captionStyle.backgroundColor,
            padding:
              plan.captionStyle.backgroundColor === "transparent"
                ? "4px 8px"
                : "10px 18px",
            borderRadius: 12,
            maxWidth: "86%",
            textAlign: "center",
            lineHeight: 1.28,
            boxShadow:
              plan.captionStyle.shadow &&
              plan.captionStyle.backgroundColor !== "transparent"
                ? "0 10px 30px rgba(0,0,0,0.55)"
                : "none",
          }}
        >
          <span
            style={{
              fontSize: plan.captionStyle.fontSize,
              fontWeight: preset === "documentary-minimal" ? 500 : 700,
              fontFamily: plan.captionStyle.fontFamily,
            }}
          >
            {visibleWords.map((w, idx) => {
              const isSpoken = currentTime >= w.start && currentTime <= w.end;
              const isPast = currentTime > w.end;

              if (preset === "typewriter" && currentTime < w.start) {
                return null;
              }

              const isHighlight = isSpoken || w.highlight;
              const wordColor =
                preset === "karaoke-fill"
                  ? isSpoken || isPast
                    ? speakerAltColor
                    : plan.captionStyle.color
                  : isHighlight
                  ? preset === "highlight-box"
                    ? "#0A0A0A"
                    : speakerAltColor
                  : plan.captionStyle.color;

              return (
                <span
                  key={`${w.word}-${idx}`}
                  style={{
                    color: wordColor,
                    backgroundColor:
                      preset === "highlight-box" && isHighlight
                        ? speakerAltColor
                        : "transparent",
                    padding:
                      preset === "highlight-box" && isHighlight
                        ? "2px 8px"
                        : "0",
                    borderRadius: preset === "highlight-box" ? 6 : 0,
                    marginRight: "0.26em",
                    display: "inline-block",
                    transform:
                      (preset === "bold-word-pop" || preset === "one-word-punch") &&
                      isSpoken
                        ? "scale(1.1)"
                        : "scale(1)",
                    textShadow:
                      preset === "neon-glow" && isHighlight
                        ? `0 0 14px ${speakerAltColor}, ${outlineShadow}`
                        : outlineShadow ||
                          (plan.captionStyle.shadow
                            ? "0 3px 12px rgba(0,0,0,0.85)"
                            : "none"),
                    backgroundImage:
                      preset === "gradient-keyword" && isHighlight
                        ? `linear-gradient(90deg, ${speakerAltColor}, #FACC15)`
                        : undefined,
                    WebkitBackgroundClip:
                      preset === "gradient-keyword" && isHighlight
                        ? "text"
                        : undefined,
                    WebkitTextFillColor:
                      preset === "gradient-keyword" && isHighlight
                        ? "transparent"
                        : undefined,
                  }}
                >
                  {w.word}
                </span>
              );
            })}
          </span>
        </div>
      </div>
    );
  };

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#0A0A0A",
        overflow: "hidden",
        fontFamily: plan.captionStyle.fontFamily,
      }}
    >
      {/* Blurred background layout layer */}
      {videoSrc && plan.layout.mode === "blurred-bg" && (
        <AbsoluteFill style={{ filter: "blur(24px) brightness(0.45)", transform: "scale(1.15)" }}>
          <VideoTag
            src={videoSrc}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </AbsoluteFill>
      )}

      {/* Main video cuts */}
      {videoSrc ? (
        cuts.map((cut) => {
          const fromFrame = Math.max(0, Math.round(cut.start * fps));
          const durationFrames = Math.max(
            1,
            Math.round((cut.end - cut.start) * fps)
          );
          const startFrom = Math.max(0, Math.round(cut.sourceStart * fps));
          return (
            <Sequence
              key={cut.id}
              from={fromFrame}
              durationInFrames={durationFrames}
            >
              <AbsoluteFill
                style={{
                  opacity: transitionOpacity,
                  transform: `translate(${shakeX + transitionTranslateX}px, ${shakeY}px) scale(${
                    zoomScale * transitionScale
                  })`,
                  transformOrigin: `${zoomOriginX * 100}% ${zoomOriginY * 100}%`,
                  filter: filterStr,
                  height: plan.layout.mode === "split-screen" ? "50%" : "100%",
                }}
              >
                <VideoTag
                  src={videoSrc}
                  startFrom={startFrom}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectPosition: `${cropCenter.x * 100}% ${cropCenter.y * 100}%`,
                    objectFit:
                      plan.layout.mode === "blurred-bg" ? "contain" : "cover",
                  }}
                />
              </AbsoluteFill>
            </Sequence>
          );
        })
      ) : (
        <AbsoluteFill
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#A1A1AA",
            fontSize: 24,
          }}
        >
          Upload or select a video to preview
        </AbsoluteFill>
      )}

      {/* Headline layout */}
      {plan.layout.mode === "headline" && plan.layout.headline && (
        <div
          style={{
            position: "absolute",
            top: "7%",
            left: "8%",
            right: "8%",
            textAlign: "center",
            backgroundColor: "rgba(10,10,10,0.85)",
            color: "#C6FF3E",
            padding: "10px 16px",
            borderRadius: 10,
            fontSize: 32,
            fontWeight: 700,
          }}
        >
          {plan.layout.headline}
        </div>
      )}

      {/* Vignette & Flash overlays */}
      {vignetteFx && (
        <AbsoluteFill
          style={{
            pointerEvents: "none",
            boxShadow: `inset 0 0 ${Math.round(90 * vignetteFx.intensity)}px rgba(0,0,0,0.85)`,
          }}
        />
      )}
      {flashFx && (
        <AbsoluteFill
          style={{
            pointerEvents: "none",
            backgroundColor: "#FFFFFF",
            opacity:
              interpolate(
                currentTime - flashFx.start,
                [0, 0.15, Math.max(0.2, flashFx.end - flashFx.start)],
                [0.75 * flashFx.intensity, 0.15, 0],
                { extrapolateRight: "clamp" }
              ),
          }}
        />
      )}
      {grainFx && (
        <AbsoluteFill
          style={{
            pointerEvents: "none",
            opacity: 0.12 * grainFx.intensity,
            backgroundImage:
              "radial-gradient(rgba(255,255,255,0.22) 1px, transparent 0)",
            backgroundSize: "4px 4px",
          }}
        />
      )}

      {/* Progress bar */}
      {(plan.layout.showProgressBar || plan.layout.mode === "progress-bar") && (
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            height: 6,
            width: `${Math.min(
              100,
              (currentTime / Math.max(0.1, plan.durationSeconds)) * 100
            )}%`,
            backgroundColor: "#C6FF3E",
          }}
        />
      )}

      {/* Text overlays */}
      {activeOverlays.map((overlay) => (
        <div
          key={overlay.id}
          style={{
            position: "absolute",
            left: `${overlay.x * 100}%`,
            top: `${overlay.y * 100}%`,
            transform: "translate(-50%, -50%)",
            fontSize: overlay.fontSize,
            color: overlay.color,
            fontFamily: overlay.fontFamily,
            fontWeight: 700,
            textAlign: "center",
            textShadow: "0 2px 12px rgba(0,0,0,0.8)",
            padding: "6px 14px",
          }}
        >
          {overlay.text}
        </div>
      ))}

      {/* Captions */}
      {renderCaptionContent()}
    </AbsoluteFill>
  );
};
