import type { Database } from "@/integrations/supabase/types";
import { supabase } from "@/integrations/supabase/client";
import { StudioProjectSchema, type StudioProject } from "@/lib/studio-types";

const MEDIA_BUCKET = "education-project-files";
const VIDEO_BUCKET = "education-project-video";
type ProjectJson = Database["public"]["Tables"]["education_projects"]["Row"]["project_data"];

export async function loadStudioProjects(userId: string): Promise<StudioProject[]> {
  const { data, error } = await supabase
    .from("education_projects")
    .select("id, user_id, title, subject_key, project_data, updated_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .limit(100);

  if (error) throw new Error("Proyek belum dapat dimuat. Periksa koneksi lalu coba lagi.");

  return data.flatMap((row) => {
    const parsed = StudioProjectSchema.safeParse(row.project_data);
    return parsed.success ? [parsed.data] : [];
  });
}

export async function saveStudioProject(userId: string, project: StudioProject): Promise<StudioProject> {
  const updatedAt = new Date().toISOString();
  const savedProject: StudioProject = { ...project, updatedAt, isDemo: false };
  const projectData = JSON.parse(JSON.stringify(savedProject)) as ProjectJson;
  const { error } = await supabase.from("education_projects").upsert({
    id: savedProject.id,
    user_id: userId,
    title: savedProject.title,
    subject_key: savedProject.subjectKey,
    project_data: projectData,
    updated_at: updatedAt,
  });

  if (error) throw new Error("Perubahan belum tersimpan ke akun Anda.");
  return savedProject;
}

export async function deleteStudioProject(userId: string, projectId: string): Promise<void> {
  const { error } = await supabase
    .from("education_projects")
    .delete()
    .eq("id", projectId)
    .eq("user_id", userId);

  if (error) throw new Error("Proyek belum dapat dihapus. Coba lagi.");
}

export async function uploadStudioMedia(
  userId: string,
  projectId: string,
  file: Blob,
  kind: "source" | "narration",
  extension: string,
): Promise<string> {
  const safeExtension = extension.toLowerCase().replace(/[^a-z0-9]/gu, "").slice(0, 8) || "bin";
  const path = `${userId}/${projectId}/${kind}-${crypto.randomUUID()}.${safeExtension}`;
  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, file, {
    contentType: file.type || "application/octet-stream",
    upsert: false,
  });
  if (error) throw new Error("Berkas belum tersimpan. Periksa koneksi dan coba lagi.");
  return path;
}

export async function uploadStudioVideo(userId: string, projectId: string, file: File): Promise<string> {
  const extension = file.type === "video/mp4" ? "mp4" : file.type === "video/webm" ? "webm" : "mov";
  const path = `${userId}/${projectId}/video-${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from(VIDEO_BUCKET).upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) throw new Error("Video belum tersimpan. Periksa koneksi dan coba lagi.");
  return path;
}

export async function getStudioMediaUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(MEDIA_BUCKET).createSignedUrl(path, 60 * 60);
  if (error || !data?.signedUrl) throw new Error("Berkas proyek belum dapat dibuka.");
  return data.signedUrl;
}

export async function getStudioVideoUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(VIDEO_BUCKET).createSignedUrl(path, 60 * 60);
  if (error || !data?.signedUrl) throw new Error("Video proyek belum dapat dibuka.");
  return data.signedUrl;
}

export async function removeStudioMedia(path: string | null): Promise<void> {
  if (!path) return;
  const { error } = await supabase.storage.from(MEDIA_BUCKET).remove([path]);
  if (error) throw new Error("Berkas media belum dapat dihapus.");
}

export async function removeStudioVideo(path: string | null): Promise<void> {
  if (!path) return;
  const { error } = await supabase.storage.from(VIDEO_BUCKET).remove([path]);
  if (error) throw new Error("Video proyek belum dapat dihapus.");
}