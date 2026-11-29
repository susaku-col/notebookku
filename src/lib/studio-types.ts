import { z } from "zod";

export const STUDIO_STAGES = [
  { id: "idea", label: "Ide", shortLabel: "Ide", number: "01" },
  { id: "script", label: "Naskah", shortLabel: "Naskah", number: "02" },
  { id: "storyboard", label: "Storyboard", shortLabel: "Visual", number: "03" },
  { id: "editor", label: "Editor", shortLabel: "Editor", number: "04" },
  { id: "export", label: "Ekspor", shortLabel: "Ekspor", number: "05" },
  { id: "video", label: "Studio Video", shortLabel: "Video", number: "06" },
] as const;

export const StudioStageSchema = z.enum(["idea", "script", "storyboard", "editor", "export", "video"]);
export type StudioStage = z.infer<typeof StudioStageSchema>;

export const PedagogyPhaseSchema = z.enum(["hook", "concept", "steps", "example", "quiz"]);
export type PedagogyPhase = z.infer<typeof PedagogyPhaseSchema>;

export const AnimationStyleSchema = z.enum(["2d", "3d", "hybrid"]);
export type AnimationStyle = z.infer<typeof AnimationStyleSchema>;

export const VoiceModeSchema = z.enum(["design", "clone", "edit"]);
export type VoiceMode = z.infer<typeof VoiceModeSchema>;

export const SceneSchema = z.object({
  id: z.string(),
  number: z.number().int().positive(),
  pedagogyPhase: PedagogyPhaseSchema,
  title: z.string(),
  durationSeconds: z.number().min(1).max(900),
  narration: z.string(),
  visualDescription: z.string(),
  onScreenText: z.string(),
  visualPrompt: z.string(),
  animationStyle: AnimationStyleSchema,
  cameraMotion: z.string(),
  transition: z.enum(["cut", "fade", "dissolve"]),
  sourcePage: z.number().int().positive().nullable(),
});

export type StudioScene = z.infer<typeof SceneSchema>;

export const StudioVideoClipSchema = z.object({
  id: z.string(),
  sceneId: z.string(),
  path: z.string(),
  fileName: z.string(),
  durationSeconds: z.number().nonnegative(),
});
export type StudioVideoClip = z.infer<typeof StudioVideoClipSchema>;

export const SourcePageSchema = z.object({
  page: z.number().int().positive(),
  text: z.string(),
  previewDataUrl: z.string(),
});
export type SourcePage = z.infer<typeof SourcePageSchema>;

export const StudioProjectSchema = z.object({
  id: z.string(),
  title: z.string().min(1),
  idea: z.string(),
  subjectKey: z.string(),
  grade: z.string(),
  language: z.string(),
  ratio: z.enum(["16:9", "9:16", "1:1"]),
  targetSeconds: z.number().int().positive(),
  visualStyle: z.string(),
  logline: z.string(),
  learningGoal: z.string(),
  characterGuide: z.string(),
  sourceText: z.string(),
  sourcePdfName: z.string().nullable(),
  sourcePdfPath: z.string().nullable(),
  sourcePageCount: z.number().int().nonnegative(),
  sourcePages: z.array(SourcePageSchema).max(15),
  scenes: z.array(SceneSchema),
  videoClips: z.array(StudioVideoClipSchema).default([]),
  lastStage: StudioStageSchema,
  narrationPath: z.string().nullable(),
  narrationDurationSeconds: z.number().nonnegative().nullable(),
  narrationLabel: z.string().nullable(),
  voiceMode: VoiceModeSchema.default("design"),
  voiceDescription: z.string().max(800).default("Narator yang hangat, jelas, dan ramah untuk pelajar."),
  updatedAt: z.string(),
  isDemo: z.boolean(),
});
export type StudioProject = z.infer<typeof StudioProjectSchema>;

export const GeneratedLessonSchema = z.object({
  title: z.string(),
  logline: z.string(),
  learningGoal: z.string(),
  characterGuide: z.string(),
  scenes: z.array(SceneSchema).min(5).max(8),
});
export type GeneratedLesson = z.infer<typeof GeneratedLessonSchema>;

export const SUBJECT_PRESET_KEYS = [
  "chemistry",
  "physics",
  "biology",
  "astronomy",
  "mathematics",
  "language-id",
  "language-en",
  "history",
  "geography",
  "economics",
  "social-studies",
  "arts",
  "technology",
  "general",
] as const;
export type SubjectPresetKey = (typeof SUBJECT_PRESET_KEYS)[number];

export const SUBJECT_CATEGORY_LABELS = ["Sains", "Matematika", "Bahasa", "Sosial", "Kreatif", "Umum"] as const;