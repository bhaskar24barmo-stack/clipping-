export interface Env {
  ASSETS: { fetch: (req: Request) => Promise<Response> };
  SUPABASE_URL?: string;
  NEXT_PUBLIC_SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  GEMINI_API_KEY?: string;
  OPENROUTER_API_KEY?: string;
  NOVITA_API_KEY?: string;
}

const DEFAULT_SUPABASE_URL = "https://hwvaeurtfbtthbeahoae.supabase.co";
const DEFAULT_SUPABASE_KEY = "sb_publishable_DMwxbQngiHqOJr6g_V4fsg_joIs1-Va";

function getSbUrl(env: Env): string {
  return (env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL).replace(/\/$/, "");
}

function getSbKey(env: Env): string {
  return env.SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || DEFAULT_SUPABASE_KEY;
}

const DEFAULT_STYLES = [
  { id: "s1", slug: "cinematic", name: "Cinematic", description: "Warm contrast, subtle push-in zooms, clean lower-third captions." },
  { id: "s2", slug: "motion-graphics", name: "Motion Graphics", description: "Bold kinetic word pops, high-contrast highlights, fast cadence." },
  { id: "s3", slug: "minimal-professional", name: "Minimal Professional", description: "Clean neutral framing, documentary subtitles, restrained pacing." },
  { id: "s4", slug: "social-creator", name: "Social Creator", description: "Punchy one-word or 3-word captions, snap zooms, tight dead-air cuts." },
  { id: "s5", slug: "premium-brand", name: "Premium Brand", description: "Brand colors, safe-zone typography, consistent framing." },
  { id: "s6", slug: "documentary", name: "Documentary", description: "Story-led cuts, soft portrait grade, minimal captions." },
  { id: "s7", slug: "educational", name: "Educational", description: "Keyword highlights, clear structure, steady framing." },
];

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

function getAuthToken(request: Request): string | null {
  const auth = request.headers.get("Authorization") || "";
  if (auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  return null;
}

async function sbFetch(
  env: Env,
  path: string,
  token: string | null,
  init: RequestInit = {}
): Promise<Response> {
  const base = getSbUrl(env);
  const key = getSbKey(env);
  if (!base || !key) {
    throw new Error("SUPABASE_URL / SUPABASE_ANON_KEY not configured on Worker.");
  }
  const bearer = token || env.SUPABASE_SERVICE_ROLE_KEY || key;
  return fetch(`${base}${path}`, {
    ...init,
    headers: {
      apikey: key,
      Authorization: `Bearer ${bearer}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(init.headers || {}),
    },
  });
}

async function signStorageObject(
  env: Env,
  token: string | null,
  bucket: string,
  objectPath: string,
  expiresIn = 3600
): Promise<string | null> {
  if (!objectPath) return null;
  const base = getSbUrl(env);
  const res = await sbFetch(
    env,
    `/storage/v1/object/sign/${encodeURIComponent(bucket)}/${objectPath
      .split("/")
      .map(encodeURIComponent)
      .join("/")}`,
    token,
    {
      method: "POST",
      body: JSON.stringify({ expiresIn }),
    }
  );
  if (!res.ok) return null;
  const data = (await res.json()) as { signedURL?: string };
  if (!data.signedURL) return null;
  return data.signedURL.startsWith("http")
    ? data.signedURL
    : `${base}/storage/v1${data.signedURL}`;
}

async function callStructuredLlm(
  env: Env,
  systemPrompt: string,
  userPrompt: string
): Promise<Record<string, unknown>> {
  const errors: string[] = [];

  // 1. Gemini (most reliable for structured JSON)
  if (env.GEMINI_API_KEY) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${env.GEMINI_API_KEY}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              { role: "user", parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] },
            ],
            generationConfig: { responseMimeType: "application/json" },
          }),
        }
      );
      if (res.ok) {
        const data = (await res.json()) as any;
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) return JSON.parse(text);
      } else {
        errors.push(`gemini(${res.status})`);
      }
    } catch (e: any) {
      errors.push(`gemini: ${e?.message || "error"}`);
    }
  }

  // 2. OpenRouter
  if (env.OPENROUTER_API_KEY) {
    try {
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "openrouter/free",
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as any;
        const content = data?.choices?.[0]?.message?.content;
        if (content) return JSON.parse(content);
      } else {
        errors.push(`openrouter(${res.status})`);
      }
    } catch (e: any) {
      errors.push(`openrouter: ${e?.message || "error"}`);
    }
  }

  // 3. Novita
  if (env.NOVITA_API_KEY) {
    try {
      const res = await fetch("https://api.novita.ai/v3/openai/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.NOVITA_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "meta-llama/llama-3.1-70b-instruct",
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as any;
        const content = data?.choices?.[0]?.message?.content;
        if (content) return JSON.parse(content);
      } else {
        errors.push(`novita(${res.status})`);
      }
    } catch (e: any) {
      errors.push(`novita: ${e?.message || "error"}`);
    }
  }

  throw new Error(
    errors.length > 0
      ? `All AI providers failed: ${errors.join(", ")}`
      : "No AI provider configured (GEMINI_API_KEY, OPENROUTER_API_KEY, or NOVITA_API_KEY)."
  );
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function handleApi(request: Request, env: Env, url: URL): Promise<Response> {
  const path = url.pathname;
  const method = request.method.toUpperCase();
  const token = getAuthToken(request);

  try {
    if (path === "/api/health") {
      return json({ status: "ok", runtime: "cloudflare-worker" });
    }

    if (path === "/api/system/status") {
      return json({
        status: "ok",
        runtime: "cloudflare-worker",
        capabilities: {
          ffmpeg: false,
          ffprobe: false,
          gemini: Boolean(env.GEMINI_API_KEY),
          openrouter: Boolean(env.OPENROUTER_API_KEY),
          novita: Boolean(env.NOVITA_API_KEY),
          supabase_configured: Boolean(getSbUrl(env) && getSbKey(env)),
        },
      });
    }

    if (path === "/api/system/styles") {
      return json(DEFAULT_STYLES);
    }

    if (path === "/api/system/brands" || path === "/api/brands") {
      if (!token) return json([]);
      const res = await sbFetch(env, "/rest/v1/brand_kits?order=created_at.desc", token);
      return json(res.ok ? await res.json() : []);
    }

    // Projects CRUD
    if (path === "/api/projects" && method === "GET") {
      const res = await sbFetch(
        env,
        "/rest/v1/projects?select=*,media_assets(*)&order=updated_at.desc",
        token
      );
      if (!res.ok) return json({ detail: `Supabase error (${res.status})` }, res.status);
      const rows = (await res.json()) as any[];
      for (const proj of rows) {
        if (Array.isArray(proj.media_assets)) {
          for (const m of proj.media_assets) {
            m.original_filename = m.file_name || "video.mp4";
            m.asset_role = m.kind || "source";
            m.file_url = await signStorageObject(
              env,
              token,
              m.storage_bucket || "sources",
              m.storage_path || ""
            );
          }
        }
        proj.aspect_ratio = proj.target_ratio || "9:16";
        proj.active_style_slug = proj.style_slug || "clean";
        proj.duration_seconds = proj.source_duration_seconds || 0;
      }
      return json(rows);
    }

    if (path === "/api/projects" && method === "POST") {
      const body = (await request.json()) as any;
      const res = await sbFetch(env, "/rest/v1/projects", token, {
        method: "POST",
        body: JSON.stringify({
          name: body.name || "Untitled Project",
          target_ratio: body.aspect_ratio || "9:16",
          style_slug: body.active_style_slug || "clean",
          status: "draft",
        }),
      });
      if (!res.ok) return json({ detail: await res.text() }, res.status);
      const created = ((await res.json()) as any[])[0];
      return json({
        ...created,
        aspect_ratio: created.target_ratio,
        active_style_slug: created.style_slug,
        duration_seconds: created.source_duration_seconds || 0,
        media_assets: [],
      });
    }

    const projMatch = path.match(/^\/api\/projects\/([^/]+)$/);
    if (projMatch) {
      const id = projMatch[1];
      if (!token && !env.SUPABASE_SERVICE_ROLE_KEY) { /* allow anon/testing */ }
      if (method === "GET") {
        const res = await sbFetch(
          env,
          `/rest/v1/projects?id=eq.${encodeURIComponent(id)}&select=*,media_assets(*)`,
          token
        );
        if (!res.ok) return json({ detail: await res.text() }, res.status);
        const rows = (await res.json()) as any[];
        if (!rows[0]) return json({ detail: "Project not found" }, 404);
        const proj = rows[0];
        if (Array.isArray(proj.media_assets)) {
          for (const m of proj.media_assets) {
            m.original_filename = m.file_name || "video.mp4";
            m.asset_role = m.kind || "source";
            m.file_url = await signStorageObject(
              env,
              token,
              m.storage_bucket || "sources",
              m.storage_path || ""
            );
          }
        }
        proj.aspect_ratio = proj.target_ratio || "9:16";
        proj.active_style_slug = proj.style_slug || "clean";
        proj.duration_seconds = proj.source_duration_seconds || 0;
        return json(proj);
      }
      if (method === "DELETE") {
        const res = await sbFetch(
          env,
          `/rest/v1/projects?id=eq.${encodeURIComponent(id)}`,
          token,
          { method: "DELETE" }
        );
        return json({ deleted: res.ok }, res.ok ? 200 : res.status);
      }
    }

    // Media upload (multipart form -> Supabase Storage `sources` bucket)
    if (path === "/api/media/upload" && method === "POST") {
      const form = await request.formData();
      const file = form.get("file");
      const projectId = String(form.get("project_id") || "");
      const durationSec = Number(form.get("duration_seconds") || 0);
      if (!(file instanceof File) || !projectId) {
        return json({ detail: "Missing file or project_id." }, 400);
      }
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const objectPath = `uploads/${projectId}/${Date.now()}_${safeName}`;
      const base = getSbUrl(env);
      const key = getSbKey(env);
      const bearer = token || env.SUPABASE_SERVICE_ROLE_KEY || key;
      const upRes = await fetch(`${base}/storage/v1/object/sources/${objectPath}`, {
        method: "POST",
        headers: {
          apikey: key,
          Authorization: `Bearer ${bearer}`,
          "Content-Type": file.type || "video/mp4",
          "x-upsert": "true",
        },
        body: file.stream(),
      });
      if (!upRes.ok) {
        return json({ detail: `Storage upload failed (${upRes.status}): ${await upRes.text()}` }, upRes.status);
      }
      const signedUrl =
        (await signStorageObject(env, token, "sources", objectPath)) || objectPath;
      const dbRes = await sbFetch(env, "/rest/v1/media_assets", token, {
        method: "POST",
        body: JSON.stringify({
          project_id: projectId,
          kind: "source",
          asset_role: "source",
          storage_bucket: "sources",
          storage_path: objectPath,
          file_name: file.name,
          original_filename: file.name,
          file_url: signedUrl,
          mime_type: file.type || "video/mp4",
          file_size_bytes: file.size,
          duration_seconds: durationSec,
        }),
      });
      if (!dbRes.ok) return json({ detail: await dbRes.text() }, dbRes.status);
      const inserted = ((await dbRes.json()) as any[])[0];
      return json({
        ...inserted,
        original_filename: inserted.file_name || inserted.original_filename,
        asset_role: "source",
        file_url: signedUrl,
      }, 201);
    }

    // External URL registration (downloads direct video/* streams into Supabase Storage)
    if (path === "/api/media/external" && method === "POST") {
      const body = (await request.json()) as any;
      const sourceUrl = String(body.source_url || "").trim();
      const projectId = String(body.project_id || "").trim();
      if (!sourceUrl || !projectId) {
        return json({ detail: "source_url and project_id are required." }, 400);
      }
      const remoteRes = await fetch(sourceUrl, { redirect: "follow" });
      const ctype = (remoteRes.headers.get("content-type") || "").toLowerCase();
      if (!remoteRes.ok || !ctype.startsWith("video/")) {
        return json(
          {
            detail:
              "This URL returned a webpage instead of a direct video file. YouTube/webpage links require yt-dlp on services/api, or upload the MP4/MOV file directly.",
          },
          422
        );
      }
      const buf = await remoteRes.arrayBuffer();
      const objectPath = `uploads/${projectId}/${Date.now()}_external.mp4`;
      const base = getSbUrl(env);
      const key = getSbKey(env);
      const bearer = token || env.SUPABASE_SERVICE_ROLE_KEY || key;
      const upRes = await fetch(`${base}/storage/v1/object/sources/${objectPath}`, {
        method: "POST",
        headers: {
          apikey: key,
          Authorization: `Bearer ${bearer}`,
          "Content-Type": ctype.split(";")[0],
          "x-upsert": "true",
        },
        body: buf,
      });
      if (!upRes.ok) return json({ detail: `Storage upload failed (${upRes.status})` }, upRes.status);
      const signedUrl =
        (await signStorageObject(env, token, "sources", objectPath)) || objectPath;
      const dbRes = await sbFetch(env, "/rest/v1/media_assets", token, {
        method: "POST",
        body: JSON.stringify({
          project_id: projectId,
          kind: "source",
          asset_role: "source",
          storage_bucket: "sources",
          storage_path: objectPath,
          file_name: body.title || "external.mp4",
          original_filename: body.title || "external.mp4",
          file_url: signedUrl,
          mime_type: ctype.split(";")[0],
          file_size_bytes: buf.byteLength,
        }),
      });
      if (!dbRes.ok) return json({ detail: await dbRes.text() }, dbRes.status);
      const inserted = ((await dbRes.json()) as any[])[0];
      return json({
        ...inserted,
        original_filename: inserted.file_name || inserted.original_filename,
        asset_role: "source",
        file_url: signedUrl,
      }, 201);
    }

    // Media list
    if (path === "/api/media" && method === "GET") {
      const res = await sbFetch(env, "/rest/v1/media_assets?order=created_at.desc", token);
      if (!res.ok) return json([]);
      const rows = (await res.json()) as any[];
      for (const m of rows) {
        m.original_filename = m.file_name || "video.mp4";
        m.asset_role = m.kind || "source";
        m.file_url = await signStorageObject(
          env,
          token,
          m.storage_bucket || "sources",
          m.storage_path || ""
        );
      }
      return json(rows);
    }

    // Get saved transcript from Supabase analysis_cache
    const getTranscriptMatch = path.match(/^\/api\/ai\/projects\/([^/]+)\/transcript$/);
    if (getTranscriptMatch && method === "GET") {
      if (!token) return json(null);
      const projectId = getTranscriptMatch[1];
      const mediaRes = await sbFetch(
        env,
        `/rest/v1/media_assets?project_id=eq.${encodeURIComponent(projectId)}&kind=eq.source&order=created_at.desc&limit=1`,
        token
      );
      const assets = (mediaRes.ok ? await mediaRes.json() : []) as any[];
      if (!assets[0]) return json(null);
      const cacheRes = await sbFetch(
        env,
        `/rest/v1/analysis_cache?media_id=eq.${encodeURIComponent(assets[0].id)}&order=created_at.desc&limit=1`,
        token
      );
      const cache = (cacheRes.ok ? await cacheRes.json() : []) as any[];
      if (!cache[0]) return json(null);
      return json({
        project_id: projectId,
        language: "en",
        segments: cache[0].transcript_json || [],
      });
    }

    // Editor state (read/save EditPlan in Supabase edit_plans)
    const editorGetMatch = path.match(/^\/api\/editor\/([^/]+)$/);
    if (editorGetMatch && method === "GET") {
      const projectId = editorGetMatch[1];
      if (!token) {
        return json({
          project_id: projectId,
          aspect_ratio: "9:16",
          style_slug: "cinematic",
          duration_seconds: 30,
          tracks: [],
          captions: [],
          state_snapshot: {},
        });
      }
      const res = await sbFetch(
        env,
        `/rest/v1/edit_plans?project_id=eq.${encodeURIComponent(projectId)}&order=version.desc&limit=1`,
        token
      );
      const rows = (res.ok ? await res.json() : []) as any[];
      const plan = rows[0]?.plan_json || {};
      return json({
        project_id: projectId,
        aspect_ratio: plan.aspectRatio || "9:16",
        style_slug: plan.captionStyle?.preset || "cinematic",
        duration_seconds: plan.durationSeconds || 30,
        tracks: [],
        captions: (plan.captions || []).map((c: any, idx: number) => ({
          id: c.id || `cap-${idx}`,
          start_seconds: c.start || 0,
          end_seconds: c.end || 2,
          text: c.text || "",
          words: c.words || [],
          animation_preset: plan.captionStyle?.preset || "pop",
          style_config: plan.captionStyle || {},
          order_index: idx,
        })),
        state_snapshot: {},
      });
    }

    // Transcription via Gemini 2.0 Flash using signed Supabase Storage video
    const transcribeMatch = path.match(/^\/api\/ai\/projects\/([^/]+)\/transcribe$/);
    if (transcribeMatch && method === "POST") {
      if (!token && !env.SUPABASE_SERVICE_ROLE_KEY) { /* allow anon/testing */ }
      if (!env.GEMINI_API_KEY) {
        return json({ detail: "GEMINI_API_KEY is not configured on Worker." }, 503);
      }
      const projectId = transcribeMatch[1];
      const mediaRes = await sbFetch(
        env,
        `/rest/v1/media_assets?project_id=eq.${encodeURIComponent(projectId)}&kind=eq.source&order=created_at.desc&limit=1`,
        token
      );
      const assets = (mediaRes.ok ? await mediaRes.json() : []) as any[];
      if (!assets[0]) return json({ detail: "No uploaded source video found." }, 404);

      const asset = assets[0];
      const signedUrl = await signStorageObject(
        env,
        token,
        asset.storage_bucket || "sources",
        asset.storage_path
      );
      if (!signedUrl) return json({ detail: "Could not sign source video URL." }, 500);

      const videoRes = await fetch(signedUrl);
      if (!videoRes.ok) return json({ detail: "Failed to read source video from Storage." }, 500);
      const buf = await videoRes.arrayBuffer();
      if (buf.byteLength > 20 * 1024 * 1024) {
        return json(
          {
            detail:
              "Video exceeds 20 MB inline Worker transcription limit; use the render-worker for larger files.",
          },
          413
        );
      }

      const b64 = arrayBufferToBase64(buf);
      const gemRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${env.GEMINI_API_KEY}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: 'Transcribe the speech in this video with accurate timestamps. Return strict JSON: {"language":"en","text":"...","segments":[{"start":0.0,"end":3.2,"text":"..."}]}',
                  },
                  {
                    inline_data: {
                      mime_type: asset.mime_type || "video/mp4",
                      data: b64,
                    },
                  },
                ],
              },
            ],
            generationConfig: { responseMimeType: "application/json" },
          }),
        }
      );

      if (!gemRes.ok) {
        return json({ detail: `Gemini transcription failed (${gemRes.status})` }, 502);
      }
      const gemJson = (await gemRes.json()) as any;
      const raw = gemJson?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
      const parsed = JSON.parse(raw);

      await sbFetch(env, "/rest/v1/analysis_cache", token, {
        method: "POST",
        body: JSON.stringify({
          media_id: asset.id,
          transcript_json: parsed.segments || [],
        }),
      });

      return json({
        project_id: projectId,
        language: parsed.language || "en",
        full_text: parsed.text || "",
        segments: parsed.segments || [],
      });
    }

    // Clip discovery via OpenRouter / Novita / Gemini
    const discoverMatch = path.match(/^\/api\/ai\/projects\/([^/]+)\/discover-clips$/);
    if (discoverMatch && method === "POST") {
      if (!token && !env.SUPABASE_SERVICE_ROLE_KEY) { /* allow anon/testing */ }
      const projectId = discoverMatch[1];
      const mediaRes = await sbFetch(
        env,
        `/rest/v1/media_assets?project_id=eq.${encodeURIComponent(projectId)}&kind=eq.source&order=created_at.desc&limit=1`,
        token
      );
      const assets = (mediaRes.ok ? await mediaRes.json() : []) as any[];
      const mediaId = assets[0]?.id;
      let segments: any[] = [];
      if (mediaId) {
        const cacheRes = await sbFetch(
          env,
          `/rest/v1/analysis_cache?media_id=eq.${encodeURIComponent(mediaId)}&order=created_at.desc&limit=1`,
          token
        );
        const cache = (cacheRes.ok ? await cacheRes.json() : []) as any[];
        segments = cache[0]?.transcript_json || [];
      }

      const aiRes = await callStructuredLlm(
        env,
        'Find standalone short-form clips from this transcript. Return JSON {"clips":[{"title":"...","start_seconds":0,"end_seconds":25,"hook":"...","reason":"...","opening_strength":85,"context_completeness":88,"message_clarity":84}]}',
        JSON.stringify(segments.slice(0, 120))
      );
      const clips = Array.isArray(aiRes.clips) ? aiRes.clips : [];
      return json(
        clips.map((c: any, idx: number) => ({
          id: `clip-${Date.now()}-${idx}`,
          project_id: projectId,
          status: "suggested",
          ...c,
        }))
      );
    }

    // Auto-pipeline: Transcribe -> Discover Clips -> Save EditPlan with Captions
    const autoPipeMatch = path.match(/^\/api\/ai\/projects\/([^/]+)\/auto-pipeline$/);
    if (autoPipeMatch && method === "POST") {
      const projectId = autoPipeMatch[1];
      const mediaRes = await sbFetch(
        env,
        `/rest/v1/media_assets?project_id=eq.${encodeURIComponent(projectId)}&kind=eq.source&order=created_at.desc&limit=1`,
        token
      );
      const assets = (mediaRes.ok ? await mediaRes.json() : []) as any[];
      if (!assets[0]) return json({ detail: "No uploaded source video found." }, 404);
      const asset = assets[0];

      let segments: any[] = [];
      const cacheRes = await sbFetch(
        env,
        `/rest/v1/analysis_cache?media_id=eq.${encodeURIComponent(asset.id)}&order=created_at.desc&limit=1`,
        token
      );
      const cache = (cacheRes.ok ? await cacheRes.json() : []) as any[];
      if (cache[0]?.transcript_json?.length) {
        segments = cache[0].transcript_json;
      } else if (env.GEMINI_API_KEY) {
        const signedUrl = await signStorageObject(
          env,
          token,
          asset.storage_bucket || "sources",
          asset.storage_path
        );
        if (signedUrl) {
          const videoRes = await fetch(signedUrl);
          if (videoRes.ok) {
            const buf = await videoRes.arrayBuffer();
            if (buf.byteLength <= 20 * 1024 * 1024) {
              const b64 = arrayBufferToBase64(buf);
              const gemRes = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${env.GEMINI_API_KEY}`,
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    contents: [
                      {
                        role: "user",
                        parts: [
                          {
                            text: 'Transcribe the speech in this video with accurate timestamps. Return strict JSON: {"language":"en","text":"...","segments":[{"start":0.0,"end":3.2,"text":"..."}]}',
                          },
                          {
                            inline_data: {
                              mime_type: asset.mime_type || "video/mp4",
                              data: b64,
                            },
                          },
                        ],
                      },
                    ],
                    generationConfig: { responseMimeType: "application/json" },
                  }),
                }
              );
              if (gemRes.ok) {
                const gemJson = (await gemRes.json()) as any;
                const raw = gemJson?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
                const parsed = JSON.parse(raw);
                segments = parsed.segments || [];
                await sbFetch(env, "/rest/v1/analysis_cache", token, {
                  method: "POST",
                  body: JSON.stringify({
                    media_id: asset.id,
                    transcript_json: segments,
                  }),
                });
              }
            }
          }
        }
      }

      let topClip: any = {
        id: `clip-${Date.now()}-0`,
        title: "Main Highlight",
        start_seconds: 0,
        end_seconds: Number(asset.duration_seconds || 30),
        hook: segments[0]?.text || "",
        reason: "Full segment selected",
        opening_strength: 82,
        context_completeness: 85,
        message_clarity: 84,
      };

      if (segments.length > 0) {
        try {
          const aiRes = await callStructuredLlm(
            env,
            'Find the best standalone short clip from this transcript. Return JSON {"clips":[{"title":"...","start_seconds":0,"end_seconds":25,"hook":"...","reason":"...","opening_strength":85,"context_completeness":88,"message_clarity":84}]}',
            JSON.stringify(segments.slice(0, 120))
          );
          if (Array.isArray(aiRes.clips) && aiRes.clips[0]) {
            topClip = { ...topClip, ...aiRes.clips[0] };
          }
        } catch {
          // keep fallback clip with real transcript captions
        }
      }

      const clipStart = Number(topClip.start_seconds || 0);
      const clipEnd = Math.max(clipStart + 1, Number(topClip.end_seconds || asset.duration_seconds || 30));
      const clipCaptions = segments
        .filter((s: any) => Number(s.end || 0) >= clipStart && Number(s.start || 0) <= clipEnd)
        .map((s: any, idx: number) => ({
          id: `cap-${idx}`,
          text: String(s.text || "").trim(),
          start: Math.max(0, Number(s.start || 0) - clipStart),
          end: Math.max(0.4, Number(s.end || 0) - clipStart),
          words: [],
        }))
        .filter((c: any) => c.text.length > 0);

      await sbFetch(env, "/rest/v1/edit_plans", token, {
        method: "POST",
        body: JSON.stringify({
          project_id: projectId,
          version: 1,
          label: "AI Auto-Edit",
          created_by: "ai",
          plan_json: {
            version: 1,
            projectId,
            aspectRatio: "9:16",
            fps: 30,
            durationSeconds: clipEnd - clipStart,
            cuts: [{ id: "cut-0", start: 0, end: clipEnd - clipStart, sourceStart: clipStart, sourceEnd: clipEnd }],
            captions: clipCaptions,
            captionStyle: { preset: "bold-word-pop", fontSize: 46, color: "#FFFFFF", highlightColor: "#C6FF3E", position: "bottom", wordsPerLine: 3 },
            zooms: [{ id: "z-0", type: "slow-push", start: 0, end: Math.min(6, clipEnd - clipStart), scale: 1.12, x: 0.5, y: 0.45 }],
          },
        }),
      });

      return json({
        project_id: projectId,
        approved_clip: topClip,
        candidates_count: 1,
      });
    }

    // One-click AI Edit & AI Director
    const oneClickMatch = path.match(/^\/api\/ai\/projects\/([^/]+)\/one-click-edit$/);
    if (oneClickMatch && method === "POST") {
      const projectId = oneClickMatch[1];
      const body = (await request.json().catch(() => ({}))) as any;
      const intensity = body.intensity || "clean";
      const zoomScale = intensity === "clean" ? 1.12 : intensity === "balanced" ? 1.2 : 1.28;
      return json({
        intensity,
        cropKeyframes: [{ time: 0, x: 0.5, y: 0.42, width: 0.56, height: 1 }],
        captions: [],
        zooms: [{ id: `z-${Date.now()}`, type: intensity === "clean" ? "slow-push" : "punch-in", start: 0, end: 4, scale: zoomScale, x: 0.5, y: 0.42 }],
        look: intensity === "clean" ? "natural" : "warm-cinematic",
        lookStrength: intensity === "clean" ? 0.35 : intensity === "balanced" ? 0.65 : 0.85,
      });
    }

    const aiDirMatch = path.match(/^\/api\/editor\/([^/]+)\/ai-director$/);
    if (aiDirMatch && method === "POST") {
      const body = (await request.json()) as any;
      const aiRes = await callStructuredLlm(
        env,
        'You are BARMO AI Director. Return JSON {"summary":"...","actions":{"aspect_ratio":"9:16|16:9|1:1","zoom":1.15,"vignette":true}}',
        String(body.instruction || "")
      );
      return json({
        summary: String(aiRes.summary || "Applied edit suggestion."),
        actions: (aiRes.actions as Record<string, unknown>) || {},
      });
    }

    // Assistant & AI Director
    const assistMatch = path.match(/^\/api\/ai\/projects\/([^/]+)\/assistant$/);
    if (assistMatch && method === "POST") {
      if (!token && !env.SUPABASE_SERVICE_ROLE_KEY) { /* allow anon/testing */ }
      const body = (await request.json()) as any;
      const aiRes = await callStructuredLlm(
        env,
        'You are BARMO AI Assistant. Return JSON {"reply":"...","requires_confirmation":true,"action":{"type":"set_aspect_ratio|set_style|generate_captions|none","value":"..."}}',
        String(body.message || "")
      );
      return json({
        reply: aiRes.reply || "Done.",
        requires_confirmation: Boolean(aiRes.requires_confirmation),
        action: aiRes.action || { type: "none" },
        executed_actions: [],
      });
    }

    // Render Jobs & Exports
    if (path === "/api/exports/jobs" && method === "GET") {
      if (!token) return json([]);
      const res = await sbFetch(env, "/rest/v1/render_jobs?order=created_at.desc", token);
      return json(res.ok ? await res.json() : []);
    }

    if (path === "/api/exports" && method === "GET") {
      if (!token) return json([]);
      const res = await sbFetch(
        env,
        "/rest/v1/exports?select=*,media_assets(*)&order=created_at.desc",
        token
      );
      if (!res.ok) return json([]);
      const rows = (await res.json()) as any[];
      for (const exp of rows) {
        if (exp.media_assets?.storage_path) {
          exp.download_url = await signStorageObject(
            env,
            token,
            exp.media_assets.storage_bucket || "exports",
            exp.media_assets.storage_path
          );
        }
      }
      return json(rows);
    }

    if (path === "/api/exports/render" && method === "POST") {
      if (!token && !env.SUPABASE_SERVICE_ROLE_KEY) { /* allow anon/testing */ }
      const body = (await request.json()) as any;
      const res = await sbFetch(env, "/rest/v1/render_jobs", token, {
        method: "POST",
        body: JSON.stringify({
          project_id: body.project_id,
          job_type: "export",
          status: "queued",
          progress: 0,
          stage: "Queued for render-worker (Remotion + FFmpeg)",
        }),
      });
      if (!res.ok) return json({ detail: await res.text() }, res.status);
      const rows = (await res.json()) as any[];
      return json(rows[0]);
    }

    return json({ detail: `Unsupported API route: ${method} ${path}` }, 404);
  } catch (err: any) {
    return json({ detail: err?.message || "Worker API error" }, 500);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      return handleApi(request, env, url);
    }
    return env.ASSETS.fetch(request);
  },
};
