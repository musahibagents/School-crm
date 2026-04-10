/**
 * Supabase Storage wrapper for file uploads.
 * All files are stored in buckets organized by type.
 *
 * Buckets:
 *   documents  — student documents (Aadhaar, birth certificate, TC)
 *   photos     — profile photos, leave application photos
 *   signatures — leave digital signatures
 *   question-papers — uploaded / AI-generated QPs
 *   recordings — online class recordings
 *   reports    — generated PDF reports, salary slips, receipts
 */

import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.SUPABASE_URL || "https://placeholder.supabase.co",
  process.env.SUPABASE_SERVICE_ROLE_KEY || "placeholder"
);

export type StorageBucket =
  | "documents"
  | "photos"
  | "signatures"
  | "question-papers"
  | "recordings"
  | "reports";

interface UploadResult {
  success: boolean;
  url?: string;
  path?: string;
  error?: string;
}

/**
 * Upload a file to Supabase Storage.
 * Returns a public URL (or signed URL for private buckets).
 */
export async function uploadFile(
  bucket: StorageBucket,
  path: string,
  file: Buffer | Blob | ArrayBuffer,
  contentType: string
): Promise<UploadResult> {
  try {
    const { data, error } = await supabase.storage
      .from(bucket)
      .upload(path, file, {
        contentType,
        upsert: false,
      });

    if (error) return { success: false, error: error.message };

    const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(data.path);

    return {
      success: true,
      url: urlData.publicUrl,
      path: data.path,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return { success: false, error: message };
  }
}

/**
 * Upload a base64-encoded file (for signatures and canvas captures).
 */
export async function uploadBase64(
  bucket: StorageBucket,
  path: string,
  base64: string,
  contentType: string
): Promise<UploadResult> {
  const base64Data = base64.replace(/^data:[^;]+;base64,/, "");
  const buffer = Buffer.from(base64Data, "base64");
  return uploadFile(bucket, path, buffer, contentType);
}

/**
 * Get a signed URL for private files (time-limited access).
 */
export async function getSignedUrl(
  bucket: StorageBucket,
  path: string,
  expiresInSeconds = 3600
): Promise<string | null> {
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, expiresInSeconds);

  if (error || !data) return null;
  return data.signedUrl;
}

/**
 * Delete a file from storage.
 */
export async function deleteFile(bucket: StorageBucket, path: string): Promise<boolean> {
  const { error } = await supabase.storage.from(bucket).remove([path]);
  return !error;
}

/**
 * Generate a storage path for a student document.
 * Pattern: {tenantId}/students/{studentId}/{type}/{filename}
 */
export function studentDocPath(
  tenantId: string,
  studentId: string,
  docType: string,
  filename: string
): string {
  return `${tenantId}/students/${studentId}/${docType}/${filename}`;
}

/**
 * Generate a storage path for a leave photo.
 * Pattern: {tenantId}/leaves/{leaveId}/photo.jpg
 */
export function leavePhotoPath(tenantId: string, leaveId: string): string {
  return `${tenantId}/leaves/${leaveId}/photo.jpg`;
}

export function leaveSignaturePath(tenantId: string, leaveId: string): string {
  return `${tenantId}/leaves/${leaveId}/signature.png`;
}
