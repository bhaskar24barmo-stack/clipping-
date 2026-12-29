import type { CaptionSegment, CaptionStyleSchema, CaptionWord } from "./edit-plan";
import type { z } from "zod";

export type CaptionStyleConfig = z.infer<typeof CaptionStyleSchema>;

export interface CaptionPresetDef {
  slug: string;
  name: string;
  tagline: string;
  sampleWords: [string, string, string];
  style: CaptionStyleConfig;
}

export const COMMERCIAL_FONTS = [
  {
    label: "Inter + Devanagari",
    value: "Inter, Noto Sans Devanagari, sans-serif",
  },
  {
    label: "Poppins + Devanagari",
    value: "Poppins, Noto Sans Devanagari, sans-serif",
  },
  {
    label: "Noto Sans Devanagari",
    value: "Noto Sans Devanagari, Inter, sans-serif",
  },
  {
    label: "Bricolage Grotesque",
    value: "Bricolage Grotesque, Noto Sans Devanagari, sans-serif",
  },
  {
    label: "JetBrains Mono",
    value: "JetBrains Mono, Noto Sans Devanagari, monospace",
  },
];

export const CAPTION_PRESETS: CaptionPresetDef[] = [
  {
    slug: "bold-word-pop",
    name: "Bold Word Pop",
    tagline: "Punchy scale pop on spoken word",
    sampleWords: ["One", "viral", "hook"],
    style: {
      preset: "bold-word-pop",
      fontFamily: "Bricolage Grotesque, Noto Sans Devanagari, sans-serif",
      fontSize: 48,
      color: "#FFFFFF",
      highlightColor: "#C6FF3E",
      backgroundColor: "transparent",
      outlineColor: "#000000",
      shadow: true,
      position: "bottom",
      wordsPerLine: 3,
    },
  },
  {
    slug: "karaoke-fill",
    name: "Karaoke Fill",
    tagline: "Progressive word color fill",
    sampleWords: ["Keep", "watching", "now"],
    style: {
      preset: "karaoke-fill",
      fontFamily: "Poppins, Noto Sans Devanagari, sans-serif",
      fontSize: 44,
      color: "#A1A1AA",
      highlightColor: "#C6FF3E",
      backgroundColor: "rgba(10,10,10,0.65)",
      outlineColor: "#000000",
      shadow: true,
      position: "bottom",
      wordsPerLine: 4,
    },
  },
  {
    slug: "one-word-punch",
    name: "One-Word Punch",
    tagline: "Single high-impact word centered",
    sampleWords: ["STOP", "SCROLLING", "NOW"],
    style: {
      preset: "one-word-punch",
      fontFamily: "Bricolage Grotesque, Noto Sans Devanagari, sans-serif",
      fontSize: 64,
      color: "#FFFFFF",
      highlightColor: "#C6FF3E",
      backgroundColor: "transparent",
      outlineColor: "#000000",
      shadow: true,
      position: "center",
      wordsPerLine: 1,
    },
  },
  {
    slug: "highlight-box",
    name: "Highlight Box",
    tagline: "Lime pill behind active word",
    sampleWords: ["Build", "faster", "today"],
    style: {
      preset: "highlight-box",
      fontFamily: "Inter, Noto Sans Devanagari, sans-serif",
      fontSize: 42,
      color: "#FFFFFF",
      highlightColor: "#C6FF3E",
      backgroundColor: "rgba(10,10,10,0.75)",
      outlineColor: "transparent",
      shadow: false,
      position: "bottom",
      wordsPerLine: 4,
    },
  },
  {
    slug: "two-line-clean",
    name: "Two-Line Clean",
    tagline: "Balanced editorial subtitle block",
    sampleWords: ["Clean", "two-line", "read"],
    style: {
      preset: "two-line-clean",
      fontFamily: "Inter, Noto Sans Devanagari, sans-serif",
      fontSize: 38,
      color: "#F4F4F5",
      highlightColor: "#FFFFFF",
      backgroundColor: "rgba(10,10,10,0.82)",
      outlineColor: "transparent",
      shadow: false,
      position: "bottom",
      wordsPerLine: 6,
    },
  },
  {
    slug: "neon-glow",
    name: "Neon Glow",
    tagline: "Luminous lime aura on active text",
    sampleWords: ["Night", "mode", "energy"],
    style: {
      preset: "neon-glow",
      fontFamily: "Poppins, Noto Sans Devanagari, sans-serif",
      fontSize: 46,
      color: "#E4E4E7",
      highlightColor: "#C6FF3E",
      backgroundColor: "transparent",
      outlineColor: "#000000",
      shadow: true,
      position: "bottom",
      wordsPerLine: 3,
    },
  },
  {
    slug: "typewriter",
    name: "Typewriter",
    tagline: "Monospace sequential reveal",
    sampleWords: ["Step", "by", "step"],
    style: {
      preset: "typewriter",
      fontFamily: "JetBrains Mono, Noto Sans Devanagari, monospace",
      fontSize: 36,
      color: "#F4F4F5",
      highlightColor: "#C6FF3E",
      backgroundColor: "rgba(20,20,20,0.88)",
      outlineColor: "transparent",
      shadow: true,
      position: "bottom",
      wordsPerLine: 5,
    },
  },
  {
    slug: "bounce",
    name: "Bounce",
    tagline: "Spring bounce entrance per phrase",
    sampleWords: ["Drop", "the", "hook"],
    style: {
      preset: "bounce",
      fontFamily: "Bricolage Grotesque, Noto Sans Devanagari, sans-serif",
      fontSize: 46,
      color: "#FFFFFF",
      highlightColor: "#FACC15",
      backgroundColor: "transparent",
      outlineColor: "#000000",
      shadow: true,
      position: "bottom",
      wordsPerLine: 3,
    },
  },
  {
    slug: "slide-up",
    name: "Slide Up",
    tagline: "Crisp upward translate reveal",
    sampleWords: ["Smooth", "motion", "cut"],
    style: {
      preset: "slide-up",
      fontFamily: "Inter, Noto Sans Devanagari, sans-serif",
      fontSize: 42,
      color: "#F4F4F5",
      highlightColor: "#C6FF3E",
      backgroundColor: "rgba(10,10,10,0.7)",
      outlineColor: "transparent",
      shadow: true,
      position: "bottom",
      wordsPerLine: 4,
    },
  },
  {
    slug: "gradient-keyword",
    name: "Gradient Keyword",
    tagline: "Amber-lime gradient on key words",
    sampleWords: ["Key", "insight", "here"],
    style: {
      preset: "gradient-keyword",
      fontFamily: "Poppins, Noto Sans Devanagari, sans-serif",
      fontSize: 46,
      color: "#FFFFFF",
      highlightColor: "#C6FF3E",
      backgroundColor: "transparent",
      outlineColor: "#000000",
      shadow: true,
      position: "bottom",
      wordsPerLine: 4,
    },
  },
  {
    slug: "podcast-two-speaker",
    name: "Podcast Two-Speaker",
    tagline: "Alternating speaker accent colors",
    sampleWords: ["Host:", "Real", "talk"],
    style: {
      preset: "podcast-two-speaker",
      fontFamily: "Inter, Noto Sans Devanagari, sans-serif",
      fontSize: 40,
      color: "#F4F4F5",
      highlightColor: "#C6FF3E",
      backgroundColor: "rgba(10,10,10,0.8)",
      outlineColor: "#000000",
      shadow: true,
      position: "bottom",
      wordsPerLine: 5,
    },
  },
  {
    slug: "documentary-minimal",
    name: "Documentary Minimal",
    tagline: "Subtle lowercase cinema caption",
    sampleWords: ["Archival", "story", "cut"],
    style: {
      preset: "documentary-minimal",
      fontFamily: "Inter, Noto Sans Devanagari, sans-serif",
      fontSize: 34,
      color: "#E4E4E7",
      highlightColor: "#FFFFFF",
      backgroundColor: "rgba(0,0,0,0.55)",
      outlineColor: "transparent",
      shadow: false,
      position: "bottom",
      wordsPerLine: 7,
    },
  },
];

export function ensureWordTimings(segment: CaptionSegment): CaptionWord[] {
  if (segment.words && segment.words.length > 0) return segment.words;
  const rawWords = segment.text.trim().split(/\s+/).filter(Boolean);
  if (rawWords.length === 0) return [];
  const total = Math.max(0.2, segment.end - segment.start);
  const perWord = total / rawWords.length;
  return rawWords.map((w, idx) => ({
    word: w,
    start: Number((segment.start + idx * perWord).toFixed(2)),
    end: Number((segment.start + (idx + 1) * perWord).toFixed(2)),
  }));
}

function formatSrtTime(sec: number): string {
  const ms = Math.max(0, Math.round(sec * 1000));
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const rem = ms % 1000;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(
    2,
    "0"
  )},${String(rem).padStart(3, "0")}`;
}

function formatVttTime(sec: number): string {
  return formatSrtTime(sec).replace(",", ".");
}

export function generateSrt(captions: CaptionSegment[]): string {
  return captions
    .map(
      (c, i) =>
        `${i + 1}\n${formatSrtTime(c.start)} --> ${formatSrtTime(c.end)}\n${c.text.trim()}`
    )
    .join("\n\n");
}

export function generateVtt(captions: CaptionSegment[]): string {
  const body = captions
    .map(
      (c) =>
        `${formatVttTime(c.start)} --> ${formatVttTime(c.end)}\n${c.text.trim()}`
    )
    .join("\n\n");
  return `WEBVTT\n\n${body}`;
}
