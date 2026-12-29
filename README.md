# BARMO Clip Studio — The Cutting Room

**Tagline:** One long video. Many short clips.

AI-powered short-video clipping and editing studio built with **Next.js (App Router, React 19, TypeScript, Tailwind CSS)**, **Remotion** (`@remotion/player` + `@remotion/renderer`), **FFmpeg**, **Supabase** (Auth, Postgres + RLS, Private Storage + TUS resumable uploads, Realtime), and **Cloudflare Workers** static asset hosting.

## Architecture

- `apps/web`: Next.js static-export frontend (`output: "export"` -> `apps/web/out`), hosted on Cloudflare Workers (`wrangler.jsonc`).
  - Shared Remotion composition in `apps/web/src/remotion/ClipComposition.tsx` and versioned Zod `EditPlan` schema in `apps/web/src/lib/edit-plan.ts`.
  - Supabase Auth (`/login`), TUS resumable upload (`apps/web/src/lib/supabase.ts`, 50 MB Free-tier limit), and `@remotion/player` 30 fps preview (`apps/web/src/components/editor/RemotionClipPreview.tsx`).
- `services/render-worker`: Node.js + `@remotion/renderer` + FFmpeg worker (`Dockerfile` included) that polls `render_jobs`, generates 480p proxies, renders `ClipComposition` to MP4, and uploads exports to private Supabase Storage.
- `supabase/migrations/001_initial_schema.sql`: Postgres tables with Row Level Security (`owner_id = auth.uid()`), private Storage buckets (`sources`, `proxies`, `exports`, `brand-assets`), and Realtime on `render_jobs`.
- `services/api`: Python FastAPI service for AI transcription, clip discovery, and local fallback processing.

## Setup & Deploy Steps

### 1. Supabase Setup
1. Open your Supabase project **SQL Editor** and run `supabase/migrations/001_initial_schema.sql`.
2. In **Authentication → Providers**, ensure **Email** sign-in is enabled.
3. In `apps/web/.env.local`, set:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<your-publishable-key>
   ```

### 2. Render Worker (`services/render-worker`)
Requires **Node.js 20+** and **FFmpeg** on `PATH` (or Docker via `services/render-worker/Dockerfile`).
1. Create `services/render-worker/.env` (never commit):
   ```env
   SUPABASE_URL=https://<your-project>.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>
   ```
2. Install and start:
   ```powershell
   cd services/render-worker
   npm install
   npm start
   ```

### 3. Frontend Build & Cloudflare Deploy
```powershell
cd apps/web
npm install
npx tsc --noEmit
npm run build
cd ..\..
npx wrangler deploy
```
