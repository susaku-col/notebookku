import type { StudioScene } from "@/lib/studio-types";

export const STORYBOARD_CELLS_PER_PAGE = 4;
export const MIN_TARGET_SECONDS = 20;
export const MAX_TARGET_SECONDS = 900;
export const PDF_PREVIEW_PAGE_LIMIT = 15;

export function normalizeTargetSeconds(value: number): number {
  const safeValue = Number.isFinite(value) ? Math.floor(value) : MIN_TARGET_SECONDS;
  return Math.min(MAX_TARGET_SECONDS, Math.max(MIN_TARGET_SECONDS, safeValue));
}

export function getPdfPreviewPages(totalPages: number): number[] {
  const count = Number.isFinite(totalPages)
    ? Math.max(0, Math.min(PDF_PREVIEW_PAGE_LIMIT, Math.floor(totalPages)))
    : 0;
  return Array.from({ length: count }, (_, index) => index + 1);
}

export function paginateScenes<T>(scenes: T[], pageSize = STORYBOARD_CELLS_PER_PAGE): T[][] {
  if (!Number.isInteger(pageSize) || pageSize < 1) return [];
  const pages: T[][] = [];
  for (let index = 0; index < scenes.length; index += pageSize) {
    pages.push(scenes.slice(index, index + pageSize));
  }
  return pages;
}

export function countWords(text: string): number {
  return text.trim().split(/\s+/u).filter(Boolean).length;
}

export function estimateNarrationSeconds(text: string): number {
  return Math.max(1, Math.ceil(countWords(text) / 2.5));
}

export function totalSceneSeconds(scenes: StudioScene[]): number {
  return scenes.reduce((total, scene) => total + scene.durationSeconds, 0);
}

export function reorderScenes<T extends { number: number }>(scenes: T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex < 0 ||
    fromIndex >= scenes.length ||
    toIndex < 0 ||
    toIndex >= scenes.length ||
    fromIndex === toIndex
  ) {
    return scenes;
  }
  const reordered = [...scenes];
  const [moved] = reordered.splice(fromIndex, 1);
  if (!moved) return scenes;
  reordered.splice(toIndex, 0, moved);
  return reordered.map((scene, index) => ({ ...scene, number: index + 1 }));
}

export function formatDuration(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safeSeconds / 60);
  const remainder = safeSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}