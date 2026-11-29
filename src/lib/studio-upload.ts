export const MAX_STUDIO_UPLOAD_BYTES = 25 * 1024 * 1024;
export const MAX_STUDIO_VIDEO_UPLOAD_BYTES = 100 * 1024 * 1024;

export type StudioUploadKind = "source" | "narration" | "video";

const VIDEO_MIME_TYPES = new Set(["video/mp4", "video/webm", "video/quicktime"]);

export function isAllowedStudioUpload(
  kind: StudioUploadKind,
  mimeType: string,
  fileSize: number,
): boolean {
  const maxBytes = kind === "video" ? MAX_STUDIO_VIDEO_UPLOAD_BYTES : MAX_STUDIO_UPLOAD_BYTES;
  if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > maxBytes) {
    return false;
  }

  const normalizedMimeType = mimeType.toLowerCase();
  if (kind === "source") return normalizedMimeType === "application/pdf";
  if (kind === "video") return VIDEO_MIME_TYPES.has(normalizedMimeType);
  return normalizedMimeType.startsWith("audio/");
}