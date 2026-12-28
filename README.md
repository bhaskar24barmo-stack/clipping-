# BARMO Clip Studio

**Tagline:** Your Content. Your Style. AI-Powered Editing.

AI-powered video clipping and creative production studio built with **Next.js (TypeScript + Tailwind CSS)** and **Python FastAPI**.

- **Figma Design File**: [BARMO Clip Studio — The Cutting Room](https://www.figma.com/design/h0dBnCu6Q6ss9jONgJTOe5)

## Architecture

- `apps/web`: Next.js App Router frontend (dark creative-studio UI, 10-section navigation, Video Import with progress & cancellation, AI Clipper, 4-panel Multitrack Video Editor, Motion Studio, Brand Studio, Templates, Media Library, Export History, Settings).
- `services/api`: Python FastAPI backend (15-table relational SQLAlchemy schema, streaming media upload, interchangeable AI provider layer for Whisper / OpenRouter / NVIDIA API Catalog / OpenAI, Editor state persistence, Brand consistency checker, non-blocking FFmpeg render queue).

## Prerequisites

- **Node.js** 20+
- **Python** 3.11+
- **FFmpeg** & **FFprobe** on `PATH` (required for server-side audio extraction and MP4 rendering)

## Setup & Running Locally

### 1. Backend (`services/api`)

```powershell
cd services/api
copy .env.example .env
# Edit .env to add OPENAI_API_KEY, OPENROUTER_API_KEY, or NVIDIA_API_KEY
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

Run backend tests:
```powershell
cd services/api
.\.venv\Scripts\python.exe -m pytest -v
```

### 2. Frontend (`apps/web`)

```powershell
cd apps/web
npm install
npm run dev
```

Open `http://localhost:3000`.
