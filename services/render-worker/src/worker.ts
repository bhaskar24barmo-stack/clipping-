import "dotenv/config";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import {
  EditPlanSchema,
  getDimensionsForAspect,
} from "../../apps/web/src/lib/edit-plan";

const SUPABASE_URL = process.env.SUPABASE_URL?.replace(/\/$/, "") || "";
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error(
    "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in render-worker environment."
  );
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

let cachedServeUrl: string | null = null;
async function getBundleUrl(): Promise<string> {
  if (cachedServeUrl) return cachedServeUrl;
  const entry = path.resolve(__dirname, "remotion", "index.ts");
  cachedServeUrl = await bundle({ entryPoint: entry });
  return cachedServeUrl;
}

async function runFfmpeg(args: string[]): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const proc = spawn("ffmpeg", args, { stdio: ["ignore", "pipe", "pipe"] });
    let stderr = "";
    proc.stderr.on("data", (d) => {
      stderr += d.toString();
    });
    proc.on("error", reject);
    proc.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`FFmpeg exited ${code}: ${stderr.slice(-400)}`));
    });
  });
}

async function downloadBucketFile(
  bucket: string,
  storagePath: string,
  destPath: string
): Promise<void> {
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(storagePath, 3600);
  if (error || !data?.signedUrl) {
    throw new Error(`Signed URL failed for ${bucket}/${storagePath}`);
  }
  const res = await fetch(data.signedUrl);
  if (!res.ok) throw new Error(`Download failed (${res.status})`);
  const buf = Buffer.from(await res.arrayBuffer());
  await fsp.writeFile(destPath, buf);
}

async function updateJob(
  jobId: string,
  patch: Record<string, unknown>
): Promise<void> {
  await supabase
    .from("render_jobs")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", jobId);
}

async function processProxyJob(job: any, tmpDir: string) {
  await updateJob(job.id, { status: "processing", progress: 10, stage: "Fetching source" });

  const { data: source } = await supabase
    .from("media_assets")
    .select("*")
    .eq("project_id", job.project_id)
    .eq("kind", "source")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!source) throw new Error("No source media found for project");

  const srcFile = path.join(tmpDir, "source.mp4");
  const proxyFile = path.join(tmpDir, "proxy.mp4");
  await downloadBucketFile(source.storage_bucket, source.storage_path, srcFile);

  await updateJob(job.id, { progress: 40, stage: "Generating 480p proxy" });
  await runFfmpeg([
    "-y",
    "-i",
    srcFile,
    "-vf",
    "scale=-2:480",
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "24",
    "-c:a",
    "aac",
    "-b:a",
    "96k",
    "-movflags",
    "+faststart",
    proxyFile,
  ]);

  await updateJob(job.id, { progress: 80, stage: "Uploading proxy" });
  const proxyStoragePath = `${job.owner_id}/${job.project_id}/proxy_${Date.now()}.mp4`;
  const fileBuf = await fsp.readFile(proxyFile);
  const { error: upErr } = await supabase.storage
    .from("proxies")
    .upload(proxyStoragePath, fileBuf, { contentType: "video/mp4", upsert: true });
  if (upErr) throw upErr;

  const { data: proxyAsset, error: dbErr } = await supabase
    .from("media_assets")
    .insert({
      owner_id: job.owner_id,
      project_id: job.project_id,
      kind: "proxy",
      storage_bucket: "proxies",
      storage_path: proxyStoragePath,
      file_name: "proxy.mp4",
      mime_type: "video/mp4",
      file_size_bytes: fileBuf.length,
      duration_seconds: source.duration_seconds || 0,
    })
    .select()
    .single();
  if (dbErr) throw dbErr;

  await updateJob(job.id, {
    status: "completed",
    progress: 100,
    stage: "Proxy ready",
    output_media_id: proxyAsset.id,
  });
}

async function processExportJob(job: any, tmpDir: string) {
  await updateJob(job.id, { status: "processing", progress: 5, stage: "Loading edit plan" });

  const { data: planRow } = await supabase
    .from("edit_plans")
    .select("*")
    .eq("project_id", job.project_id)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!planRow) throw new Error("No edit plan found for project");
  const plan = EditPlanSchema.parse(planRow.plan_json);

  const { data: source } = await supabase
    .from("media_assets")
    .select("*")
    .eq("project_id", job.project_id)
    .eq("kind", "source")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  let signedSourceUrl: string | null = null;
  if (source) {
    const { data: signed } = await supabase.storage
      .from(source.storage_bucket)
      .createSignedUrl(source.storage_path, 3600);
    signedSourceUrl = signed?.signedUrl ?? null;
  }

  await updateJob(job.id, { progress: 15, stage: "Bundling Remotion composition" });
  const serveUrl = await getBundleUrl();

  const inputProps = {
    plan,
    videoSrc: signedSourceUrl,
    isRender: true,
  };

  const composition = await selectComposition({
    serveUrl,
    id: "BarmoClip",
    inputProps,
  });

  const outPath = path.join(tmpDir, `export_${job.id}.mp4`);
  let lastReported = 15;

  await updateJob(job.id, { progress: 20, stage: "Rendering MP4" });
  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    outputLocation: outPath,
    inputProps,
    onProgress: ({ progress }) => {
      const pct = Math.min(92, Math.round(20 + progress * 72));
      if (pct >= lastReported + 5) {
        lastReported = pct;
        void updateJob(job.id, { progress: pct, stage: "Rendering MP4" });
      }
    },
  });

  await updateJob(job.id, { progress: 94, stage: "Uploading MP4" });
  const stat = await fsp.stat(outPath);
  const fileBuf = await fsp.readFile(outPath);
  const exportStoragePath = `${job.owner_id}/${job.project_id}/export_${job.id}.mp4`;

  const { error: upErr } = await supabase.storage
    .from("exports")
    .upload(exportStoragePath, fileBuf, { contentType: "video/mp4", upsert: true });
  if (upErr) throw upErr;

  const dims = getDimensionsForAspect(plan.aspectRatio);
  const { data: exportAsset, error: assetErr } = await supabase
    .from("media_assets")
    .insert({
      owner_id: job.owner_id,
      project_id: job.project_id,
      kind: "export",
      storage_bucket: "exports",
      storage_path: exportStoragePath,
      file_name: `export_${job.id}.mp4`,
      mime_type: "video/mp4",
      file_size_bytes: stat.size,
      duration_seconds: plan.durationSeconds,
      width: dims.width,
      height: dims.height,
      fps: plan.fps,
    })
    .select()
    .single();
  if (assetErr) throw assetErr;

  await supabase.from("exports").insert({
    owner_id: job.owner_id,
    project_id: job.project_id,
    render_job_id: job.id,
    media_id: exportAsset.id,
    aspect_ratio: plan.aspectRatio,
    fps: plan.fps,
    duration_seconds: plan.durationSeconds,
    file_size_bytes: stat.size,
  });

  await updateJob(job.id, {
    status: "completed",
    progress: 100,
    stage: "Export ready",
    output_media_id: exportAsset.id,
  });
}

async function pollOnce() {
  const { data: jobs, error } = await supabase
    .from("render_jobs")
    .select("*")
    .eq("status", "queued")
    .order("created_at", { ascending: true })
    .limit(1);

  if (error) {
    console.error("Poll error:", error.message);
    return;
  }
  if (!jobs || jobs.length === 0) return;

  const job = jobs[0];
  const tmpDir = await fsp.mkdtemp(path.join(os.tmpdir(), "barmo-render-"));
  try {
    if (job.job_type === "proxy") {
      await processProxyJob(job, tmpDir);
    } else {
      await processExportJob(job, tmpDir);
    }
  } catch (err: any) {
    console.error(`Job ${job.id} failed:`, err);
    await updateJob(job.id, {
      status: "failed",
      stage: "Failed",
      error_message: err?.message || "Render failed",
    });
  } finally {
    await fsp.rm(tmpDir, { recursive: true, force: true });
  }
}

async function main() {
  console.log("BARMO Render Worker listening for queued jobs...");
  while (true) {
    await pollOnce();
    await new Promise((r) => setTimeout(r, 2500));
  }
}

main();
