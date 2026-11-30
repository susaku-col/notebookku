import type { StudioProject, StudioScene } from "@/lib/studio-types";

export const VIDEO_FRAME_RATE = 30;

export function getVideoCanvasSize(ratio: StudioProject["ratio"]): { width: number; height: number } {
  if (ratio === "9:16") return { width: 720, height: 1280 };
  if (ratio === "1:1") return { width: 960, height: 960 };
  return { width: 1280, height: 720 };
}

export function getVideoTimelineDuration(scenes: StudioScene[], narrationDurationSeconds: number | null): number {
  const sceneDuration = scenes.reduce((total, scene) => total + scene.durationSeconds, 0);
  return Math.max(sceneDuration, narrationDurationSeconds ?? 0);
}

export function getSceneAtTime(
  scenes: StudioScene[],
  timeSeconds: number,
): { scene: StudioScene; index: number; startSeconds: number; localSeconds: number } | null {
  if (!scenes.length) return null;

  const targetTime = Math.max(0, timeSeconds);
  let startSeconds = 0;
  for (let index = 0; index < scenes.length; index += 1) {
    const scene = scenes[index];
    if (!scene) continue;
    const endSeconds = startSeconds + scene.durationSeconds;
    if (targetTime < endSeconds || index === scenes.length - 1) {
      return {
        scene,
        index,
        startSeconds,
        localSeconds: Math.min(scene.durationSeconds, Math.max(0, targetTime - startSeconds)),
      };
    }
    startSeconds = endSeconds;
  }

  return null;
}

export function safeVideoFileName(value: string): string {
  const cleaned = value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/gu, "")
    .slice(0, 60);
  return cleaned || "video-edukasi";
}