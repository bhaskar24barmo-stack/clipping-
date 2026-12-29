import {
  getSupabaseClient,
  getSignedStorageUrl,
  uploadToSupabaseTus,
} from "./supabase";
import {
  EditPlanSchema,
  createDefaultEditPlan,
  type EditPlan,
} from "./edit-plan";

export interface SbRenderJob {
  id: string;
  project_id: string;
  edit_plan_id: string | null;
  job_type: "proxy" | "analyze" | "export";
  status: "queued" | "processing" | "completed" | "failed" | "cancelled";
  progress: number;
  stage: string;
  error_message: string | null;
  output_media_id: string | null;
  created_at: string;
  updated_at: string;
}

export async function getCurrentUser() {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data } = await sb.auth.getUser();
  return data.user ?? null;
}

export async function signInWithPassword(email: string, password: string) {
  const sb = getSupabaseClient();
  if (!sb) throw new Error("Supabase is not configured");
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.user;
}

export async function signUpWithPassword(email: string, password: string) {
  const sb = getSupabaseClient();
  if (!sb) throw new Error("Supabase is not configured");
  const { data, error } = await sb.auth.signUp({ email, password });
  if (error) throw error;
  return data.user;
}

export async function signOutUser() {
  const sb = getSupabaseClient();
  if (!sb) return;
  await sb.auth.signOut();
}

export async function getLatestEditPlan(
  projectId: string
): Promise<{ id: string; version: number; plan: EditPlan } | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data, error } = await sb
    .from("edit_plans")
    .select("*")
    .eq("project_id", projectId)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) return null;
  const parsed = EditPlanSchema.safeParse(data.plan_json);
  if (!parsed.success) return null;
  return { id: data.id, version: data.version, plan: parsed.data };
}

export async function saveEditPlan(params: {
  projectId: string;
  plan: EditPlan;
  label?: string;
  createdBy?: "user" | "ai";
}): Promise<{ id: string; version: number; plan: EditPlan }> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error("Supabase not configured");
  const user = await getCurrentUser();
  if (!user) throw new Error("Sign in required to save edit plan");

  const valid = EditPlanSchema.parse(params.plan);
  const existing = await getLatestEditPlan(params.projectId);
  const nextVersion = existing ? existing.version + 1 : 1;

  const { data, error } = await sb
    .from("edit_plans")
    .insert({
      owner_id: user.id,
      project_id: params.projectId,
      version: nextVersion,
      label: params.label ?? "Manual edit",
      plan_json: valid,
      created_by: params.createdBy ?? "user",
    })
    .select()
    .single();

  if (error || !data) throw error || new Error("Failed to save edit plan");
  return { id: data.id, version: data.version, plan: valid };
}

export async function getProjectPlaybackUrls(projectId: string): Promise<{
  proxyUrl: string | null;
  sourceUrl: string | null;
  durationSeconds: number;
}> {
  const sb = getSupabaseClient();
  if (!sb) return { proxyUrl: null, sourceUrl: null, durationSeconds: 15 };

  const { data: assets } = await sb
    .from("media_assets")
    .select("*")
    .eq("project_id", projectId)
    .in("kind", ["proxy", "source"])
    .order("created_at", { ascending: false });

  const proxy = assets?.find((a) => a.kind === "proxy");
  const source = assets?.find((a) => a.kind === "source");

  const [proxyUrl, sourceUrl] = await Promise.all([
    proxy ? getSignedStorageUrl(proxy.storage_bucket, proxy.storage_path) : Promise.resolve(null),
    source ? getSignedStorageUrl(source.storage_bucket, source.storage_path) : Promise.resolve(null),
  ]);

  return {
    proxyUrl,
    sourceUrl,
    durationSeconds: Number(source?.duration_seconds || proxy?.duration_seconds || 15),
  };
}

export async function uploadProjectSourceTus(params: {
  projectId: string;
  file: File;
  durationSeconds?: number;
  width?: number;
  height?: number;
  onProgress: (pct: number, bytesUploaded: number, bytesTotal: number) => void;
}) {
  const sb = getSupabaseClient();
  if (!sb) throw new Error("Supabase not configured");
  const user = await getCurrentUser();
  if (!user) throw new Error("Please sign in before uploading.");

  const safeName = params.file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const objectPath = `${user.id}/${params.projectId}/${Date.now()}_${safeName}`;

  const handle = uploadToSupabaseTus({
    bucket: "sources",
    objectPath,
    file: params.file,
    onProgress: params.onProgress,
  });

  const promise = (async () => {
    await handle.promise;
    const { data: asset, error } = await sb
      .from("media_assets")
      .insert({
        owner_id: user.id,
        project_id: params.projectId,
        kind: "source",
        storage_bucket: "sources",
        storage_path: objectPath,
        file_name: params.file.name,
        mime_type: params.file.type || "video/mp4",
        file_size_bytes: params.file.size,
        duration_seconds: params.durationSeconds ?? 0,
        width: params.width ?? null,
        height: params.height ?? null,
      })
      .select()
      .single();
    if (error || !asset) throw error || new Error("Failed to register media");

    // Ensure initial EditPlan + queue proxy generation
    const existingPlan = await getLatestEditPlan(params.projectId);
    if (!existingPlan) {
      await saveEditPlan({
        projectId: params.projectId,
        plan: createDefaultEditPlan({
          projectId: params.projectId,
          durationSeconds: params.durationSeconds || 15,
          sourceMediaId: asset.id,
        }),
        label: "Initial plan",
      });
    }

    await sb.from("render_jobs").insert({
      owner_id: user.id,
      project_id: params.projectId,
      job_type: "proxy",
      status: "queued",
      progress: 0,
      stage: "Queued for 480p proxy",
    });

    await sb
      .from("projects")
      .update({
        status: "uploaded",
        source_duration_seconds: params.durationSeconds ?? 0,
        updated_at: new Date().toISOString(),
      })
      .eq("id", params.projectId);

    return asset;
  })();

  return { promise, abort: handle.abort };
}

export async function queueExportJob(params: {
  projectId: string;
  editPlanId?: string;
}): Promise<SbRenderJob> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error("Supabase not configured");
  const user = await getCurrentUser();
  if (!user) throw new Error("Please sign in to queue an export.");

  const { data, error } = await sb
    .from("render_jobs")
    .insert({
      owner_id: user.id,
      project_id: params.projectId,
      edit_plan_id: params.editPlanId ?? null,
      job_type: "export",
      status: "queued",
      progress: 0,
      stage: "Queued for Remotion MP4 render",
    })
    .select()
    .single();
  if (error || !data) throw error || new Error("Failed to queue render");
  return data as SbRenderJob;
}

export function subscribeRenderJobs(
  projectId: string,
  onJobChange: (job: SbRenderJob) => void
): () => void {
  const sb = getSupabaseClient();
  if (!sb) return () => {};
  const channel = sb
    .channel(`render_jobs_${projectId}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "render_jobs",
        filter: `project_id=eq.${projectId}`,
      },
      (payload) => {
        if (payload.new) {
          onJobChange(payload.new as SbRenderJob);
        }
      }
    )
    .subscribe();

  return () => {
    void sb.removeChannel(channel);
  };
}
