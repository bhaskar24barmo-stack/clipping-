import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import * as tus from "tus-js-client";

export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") || "";
export const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "";

export const FREE_TIER_MAX_BYTES = 50 * 1024 * 1024; // 50 MB Supabase Free limit

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_KEY);
}

let client: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return client;
}

export async function getAccessToken(): Promise<string | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function getSignedStorageUrl(
  bucket: string,
  path: string,
  expiresInSeconds = 3600
): Promise<string | null> {
  const sb = getSupabaseClient();
  if (!sb || !path) return null;
  const { data, error } = await sb.storage
    .from(bucket)
    .createSignedUrl(path, expiresInSeconds);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

export interface TusUploadHandle {
  abort: () => void;
}

export function uploadToSupabaseTus(params: {
  bucket: string;
  objectPath: string;
  file: File;
  onProgress: (pct: number, bytesUploaded: number, bytesTotal: number) => void;
}): { promise: Promise<void>; abort: () => void } {
  let uploadInstance: tus.Upload | null = null;

  const promise = (async () => {
    if (params.file.size > FREE_TIER_MAX_BYTES) {
      throw new Error(
        `File exceeds the 50 MB Supabase Free upload limit (${(
          params.file.size /
          (1024 * 1024)
        ).toFixed(1)} MB).`
      );
    }

    const token = await getAccessToken();
    if (!token) {
      throw new Error("Please sign in to upload videos.");
    }

    await new Promise<void>((resolve, reject) => {
      uploadInstance = new tus.Upload(params.file, {
        endpoint: `${SUPABASE_URL}/storage/v1/upload/resumable`,
        retryDelays: [0, 1000, 3000, 5000],
        headers: {
          authorization: `Bearer ${token}`,
          apikey: SUPABASE_KEY,
          "x-upsert": "true",
        },
        uploadDataDuringCreation: true,
        removeFingerprintOnSuccess: true,
        metadata: {
          bucketName: params.bucket,
          objectName: params.objectPath,
          contentType: params.file.type || "video/mp4",
          cacheControl: "3600",
        },
        chunkSize: 6 * 1024 * 1024, // 6 MB TUS chunks required by Supabase
        onError: (err) => reject(err),
        onProgress: (bytesUploaded, bytesTotal) => {
          const pct = bytesTotal > 0 ? Math.round((bytesUploaded / bytesTotal) * 100) : 0;
          params.onProgress(pct, bytesUploaded, bytesTotal);
        },
        onSuccess: () => resolve(),
      });

      uploadInstance.findPreviousUploads().then((previousUploads) => {
        if (previousUploads.length > 0 && uploadInstance) {
          uploadInstance.resumeFromPreviousUpload(previousUploads[0]);
        }
        uploadInstance?.start();
      });
    });
  })();

  return {
    promise,
    abort: () => {
      uploadInstance?.abort();
    },
  };
}

export async function supabaseRest<T>(
  tablePath: string,
  init?: RequestInit
): Promise<T> {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase not configured");
  }
  const token = (await getAccessToken()) || SUPABASE_KEY;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${tablePath}`, {
    ...init,
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(init?.headers || {}),
    },
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Supabase error (${res.status})`);
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}
