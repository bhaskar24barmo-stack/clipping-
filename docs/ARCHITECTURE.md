# BARMO Clip Studio — Architecture & Workflow Structure

## 1. Core User Flow

```text
Upload Video / Paste URL
        │
        ▼
  [ AI Clipper (/clipper) ]
  - Backend Online: Transcribe (Gemini) -> AI Clip Discovery (OpenRouter / Novita / Gemini)
  - Local Mode: Playhead In/Out Cutter & Interval Clipper
        │
        ▼
  [ Video Editor (/editor) ]
  - Apply Style Presets & Clip Templates
  - Customize Animated Captions (Pop, Slide, Fade, Bounce)
  - Apply Zoom Effects (1.0x - 1.20x), Vignette, Film Grain
  - Ask AI Director to restyle / update captions
        │
        ▼
  [ Exports (/exports) ]
  - Non-blocking FFmpeg MP4 render (9:16, 16:9, 1:1 @ 30/60fps)
```

## 2. Persistence Layers

1. **FastAPI Backend (`services/api`)**: Primary engine for FFmpeg media probing, audio extraction, Gemini transcription, OpenRouter/Novita/Gemini AI clip discovery, and MP4 rendering.
2. **Supabase (`supabase/migrations/001_init.sql`)**: Optional cloud PostgreSQL persistence for `projects`, `media_assets`, and `editing_states`.
3. **Browser Local Mode (`localStorage`)**: Always-available fallback when `services/api` is offline, keeping projects, clips, and editor states saved locally without `"Failed to fetch"` errors.

## 3. Configured AI Providers (Strictly 3)

- `GEMINI_API_KEY`: Audio transcription & multimodal fallback
- `OPENROUTER_API_KEY`: Clip discovery, Assistant, AI Director
- `NOVITA_API_KEY`: Fast open-weights LLM inference
