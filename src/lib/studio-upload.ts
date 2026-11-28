export const MAX_STUDIO_UPLOAD_BYTES = 25 * 1024 * 1024;

export type StudioUploadKind = "source" | "narration";

export function isAllowedStudioUpload(
  kind: StudioUploadKind,
  mimeType: string,
  fileSize: number,
): boolean {
  if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > MAX_STUDIO_UPLOAD_BYTES) {
    return false;
  }

  const normalizedMimeType = mimeType.toLowerCase();
  return kind === "source"
    ? normalizedMimeType === "application/pdf"
    : normalizedMimeType.startsWith("audio/");
}