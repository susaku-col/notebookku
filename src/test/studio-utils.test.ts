import { describe, expect, it } from "vitest";

import { createDemoProject, PEDAGOGY_LABELS, SUBJECT_PRESETS } from "@/lib/studio-presets";
import { STUDIO_STAGES, StudioProjectSchema } from "@/lib/studio-types";
import {
  formatDuration,
  getPdfPreviewPages,
  MAX_TARGET_SECONDS,
  MIN_TARGET_SECONDS,
  normalizeTargetSeconds,
  paginateScenes,
  PDF_PREVIEW_PAGE_LIMIT,
  reorderScenes,
  STORYBOARD_CELLS_PER_PAGE,
} from "@/lib/studio-utils";
import { isAllowedStudioUpload, MAX_STUDIO_UPLOAD_BYTES, MAX_STUDIO_VIDEO_UPLOAD_BYTES } from "@/lib/studio-upload";
import { getSceneAtTime, getVideoCanvasSize, getVideoTimelineDuration, safeVideoFileName } from "@/lib/video-studio-utils";

describe("educational studio rules", () => {
  it("keeps storyboard PDFs to four scenes per page in a 2-by-2 layout", () => {
    expect(STORYBOARD_CELLS_PER_PAGE).toBe(4);
    expect(paginateScenes([1, 2, 3, 4, 5]).map((page) => page.length)).toEqual([4, 1]);
  });

  it("offers subject presets across science, mathematics, language, and social studies", () => {
    const categories = new Set(SUBJECT_PRESETS.map((preset) => preset.category));
    expect(categories.has("Sains")).toBe(true);
    expect(categories.has("Matematika")).toBe(true);
    expect(categories.has("Bahasa")).toBe(true);
    expect(categories.has("Sosial")).toBe(true);
  });

  it("uses the five pedagogical phases from the agreed learning flow", () => {
    expect(Object.keys(PEDAGOGY_LABELS)).toEqual(["hook", "concept", "steps", "example", "quiz"]);
  });

  it("keeps Studio Video as the sixth stage after PDF export", () => {
    expect(STUDIO_STAGES.map((stage) => stage.id)).toEqual(["idea", "script", "storyboard", "editor", "export", "video"]);
  });

  it("loads existing projects without video data as projects with no video clips", () => {
    const project = createDemoProject();
    const parsed = StudioProjectSchema.parse({ ...project, videoClips: undefined });
    expect(parsed.videoClips).toEqual([]);
  });

  it("renumbers scenes when their order changes", () => {
    const scenes = [{ id: "a", number: 1 }, { id: "b", number: 2 }, { id: "c", number: 3 }];
    expect(reorderScenes(scenes, 2, 0).map((scene) => [scene.id, scene.number])).toEqual([
      ["c", 1],
      ["a", 2],
      ["b", 3],
    ]);
  });

  it("formats timeline time with minute and second fields", () => {
    expect(formatDuration(75)).toBe("01:15");
  });

  it("keeps generated lesson durations within the source range of 20 to 900 seconds", () => {
    expect(MIN_TARGET_SECONDS).toBe(20);
    expect(MAX_TARGET_SECONDS).toBe(900);
    expect(normalizeTargetSeconds(19)).toBe(20);
    expect(normalizeTargetSeconds(901)).toBe(900);
  });

  it("limits PDF previews to the first 15 pages", () => {
    expect(PDF_PREVIEW_PAGE_LIMIT).toBe(15);
    expect(getPdfPreviewPages(20)).toHaveLength(15);
  });

  it("accepts a source PDF up to the 25 MB storage limit", () => {
    expect(MAX_STUDIO_UPLOAD_BYTES).toBe(25 * 1024 * 1024);
    expect(isAllowedStudioUpload("source", "application/pdf", MAX_STUDIO_UPLOAD_BYTES)).toBe(true);
  });

  it("rejects source files larger than 25 MB", () => {
    expect(isAllowedStudioUpload("source", "application/pdf", MAX_STUDIO_UPLOAD_BYTES + 1)).toBe(false);
  });

  it("accepts audio recordings and rejects non-audio narration files", () => {
    expect(isAllowedStudioUpload("narration", "audio/webm", 1024)).toBe(true);
    expect(isAllowedStudioUpload("narration", "application/pdf", 1024)).toBe(false);
  });

  it("accepts supported private video formats up to the video storage limit", () => {
    expect(MAX_STUDIO_VIDEO_UPLOAD_BYTES).toBe(100 * 1024 * 1024);
    expect(isAllowedStudioUpload("video", "video/mp4", MAX_STUDIO_VIDEO_UPLOAD_BYTES)).toBe(true);
    expect(isAllowedStudioUpload("video", "video/webm", 1024)).toBe(true);
    expect(isAllowedStudioUpload("video", "video/quicktime", 1024)).toBe(true);
    expect(isAllowedStudioUpload("video", "application/pdf", 1024)).toBe(false);
    expect(isAllowedStudioUpload("video", "video/mp4", MAX_STUDIO_VIDEO_UPLOAD_BYTES + 1)).toBe(false);
  });

  it("builds a timed video canvas for all project ratios", () => {
    expect(getVideoCanvasSize("16:9")).toEqual({ width: 1280, height: 720 });
    expect(getVideoCanvasSize("9:16")).toEqual({ width: 720, height: 1280 });
    expect(getVideoCanvasSize("1:1")).toEqual({ width: 960, height: 960 });
  });

  it("maps the playhead to the correct scene and includes longer narration in total duration", () => {
    const scenes = createDemoProject().scenes;
    expect(getVideoTimelineDuration(scenes, null)).toBe(54);
    expect(getVideoTimelineDuration(scenes, 60)).toBe(60);
    expect(getSceneAtTime(scenes, 6)).toMatchObject({ index: 1, startSeconds: 6, localSeconds: 0 });
    expect(getSceneAtTime(scenes, 10)).toMatchObject({ index: 1, startSeconds: 6, localSeconds: 4 });
    expect(getSceneAtTime([], 0)).toBeNull();
  });

  it("creates a safe video download name from a project title", () => {
    expect(safeVideoFileName("Ikatan ionik — SMA 10")).toBe("ikatan-ionik-sma-10");
    expect(safeVideoFileName("***")).toBe("video-edukasi");
  });
});