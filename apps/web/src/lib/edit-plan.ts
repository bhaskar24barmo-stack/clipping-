import { z } from "zod";

export const CaptionWordSchema = z.object({
  word: z.string(),
  start: z.number().nonnegative(),
  end: z.number().nonnegative(),
  highlight: z.boolean().optional(),
});

export const CaptionSegmentSchema = z.object({
  id: z.string(),
  text: z.string(),
  start: z.number().nonnegative(),
  end: z.number().nonnegative(),
  speaker: z.string().optional(),
  words: z.array(CaptionWordSchema).default([]),
});

export const CaptionStyleSchema = z.object({
  preset: z.string().default("bold-word-pop"),
  fontFamily: z.string().default("Inter, Noto Sans Devanagari, sans-serif"),
  fontSize: z.number().min(16).max(120).default(44),
  color: z.string().default("#F4F4F5"),
  highlightColor: z.string().default("#C6FF3E"),
  backgroundColor: z.string().default("rgba(10,10,10,0.72)"),
  outlineColor: z.string().default("#000000"),
  shadow: z.boolean().default(true),
  position: z.enum(["bottom", "center", "top"]).default("bottom"),
  wordsPerLine: z.number().int().min(1).max(10).default(4),
});

export const CutSegmentSchema = z.object({
  id: z.string(),
  start: z.number().nonnegative(),
  end: z.number().positive(),
  sourceStart: z.number().nonnegative(),
  sourceEnd: z.number().positive(),
});

export const CropKeyframeSchema = z.object({
  time: z.number().nonnegative(),
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  width: z.number().positive().max(1),
  height: z.number().positive().max(1),
});

export const ZoomSegmentSchema = z.object({
  id: z.string(),
  type: z.enum(["punch-in", "slow-push", "pull-out", "snap-zoom", "face-follow"]),
  start: z.number().nonnegative(),
  end: z.number().positive(),
  scale: z.number().min(1).max(2.5).default(1.15),
  x: z.number().min(0).max(1).default(0.5),
  y: z.number().min(0).max(1).default(0.45),
});

export const EffectSegmentSchema = z.object({
  id: z.string(),
  type: z.enum([
    "shake",
    "flash",
    "blur",
    "glitch",
    "film-grain",
    "vignette",
    "speed-ramp",
    "freeze-frame",
  ]),
  start: z.number().nonnegative(),
  end: z.number().positive(),
  intensity: z.number().min(0).max(1).default(0.5),
});

export const ColorSettingsSchema = z.object({
  look: z
    .enum([
      "natural",
      "warm-cinematic",
      "teal-orange",
      "bw",
      "vintage-film",
      "vhs",
      "vivid",
      "soft-portrait",
    ])
    .default("natural"),
  strength: z.number().min(0).max(1).default(0.6),
  exposure: z.number().min(-1).max(1).default(0),
  contrast: z.number().min(-1).max(1).default(0),
  saturation: z.number().min(-1).max(1).default(0),
  temperature: z.number().min(-1).max(1).default(0),
  sharpness: z.number().min(0).max(1).default(0),
});

export const TransitionSchema = z.object({
  id: z.string(),
  type: z.enum(["cut", "crossfade", "whip", "zoom", "slide"]),
  at: z.number().nonnegative(),
  duration: z.number().min(0.05).max(2).default(0.3),
});

export const TextOverlaySchema = z.object({
  id: z.string(),
  text: z.string(),
  start: z.number().nonnegative(),
  end: z.number().positive(),
  x: z.number().min(0).max(1).default(0.5),
  y: z.number().min(0).max(1).default(0.15),
  fontSize: z.number().min(16).max(120).default(40),
  color: z.string().default("#F4F4F5"),
  fontFamily: z.string().default("Bricolage Grotesque, Noto Sans Devanagari, sans-serif"),
});

export const AudioSettingsSchema = z.object({
  noiseReduction: z.boolean().default(false),
  loudnessNormalize: z.boolean().default(true),
  musicVolume: z.number().min(0).max(1).default(0.15),
  musicDucking: z.boolean().default(true),
  sfx: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        at: z.number().nonnegative(),
        volume: z.number().min(0).max(1).default(0.5),
      })
    )
    .default([]),
});

export const LayoutSettingsSchema = z.object({
  mode: z
    .enum(["standard", "split-screen", "blurred-bg", "progress-bar", "headline"])
    .default("standard"),
  showProgressBar: z.boolean().default(false),
  headline: z.string().optional(),
});

export const EditPlanSchema = z.object({
  version: z.literal(1).default(1),
  projectId: z.string(),
  sourceMediaId: z.string().optional(),
  proxyMediaId: z.string().optional(),
  aspectRatio: z.enum(["9:16", "1:1", "16:9"]).default("9:16"),
  fps: z.union([z.literal(30), z.literal(60)]).default(30),
  durationSeconds: z.number().positive().default(15),
  cuts: z.array(CutSegmentSchema).default([]),
  captions: z.array(CaptionSegmentSchema).default([]),
  captionStyle: CaptionStyleSchema.prefault({}),
  cropKeyframes: z.array(CropKeyframeSchema).default([]),
  zooms: z.array(ZoomSegmentSchema).default([]),
  effects: z.array(EffectSegmentSchema).default([]),
  color: ColorSettingsSchema.prefault({}),
  transitions: z.array(TransitionSchema).default([]),
  textOverlays: z.array(TextOverlaySchema).default([]),
  audio: AudioSettingsSchema.prefault({}),
  layout: LayoutSettingsSchema.prefault({}),
});

export type EditPlan = z.infer<typeof EditPlanSchema>;
export type CaptionSegment = z.infer<typeof CaptionSegmentSchema>;
export type CaptionWord = z.infer<typeof CaptionWordSchema>;

export function createDefaultEditPlan(params: {
  projectId: string;
  durationSeconds?: number;
  aspectRatio?: "9:16" | "1:1" | "16:9";
  sourceMediaId?: string;
  proxyMediaId?: string;
}): EditPlan {
  const duration = Math.max(1, params.durationSeconds ?? 15);
  return EditPlanSchema.parse({
    version: 1,
    projectId: params.projectId,
    sourceMediaId: params.sourceMediaId,
    proxyMediaId: params.proxyMediaId,
    aspectRatio: params.aspectRatio ?? "9:16",
    fps: 30,
    durationSeconds: duration,
    cuts: [
      {
        id: "cut-main",
        start: 0,
        end: duration,
        sourceStart: 0,
        sourceEnd: duration,
      },
    ],
    captions: [],
    captionStyle: {},
  });
}

export function getDimensionsForAspect(aspect: "9:16" | "1:1" | "16:9") {
  if (aspect === "16:9") return { width: 1920, height: 1080 };
  if (aspect === "1:1") return { width: 1080, height: 1080 };
  return { width: 1080, height: 1920 };
}
