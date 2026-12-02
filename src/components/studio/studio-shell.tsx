import { useServerFn } from "@tanstack/react-start";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import type { User } from "@supabase/supabase-js";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  AudioLines,
  BookOpen,
  Check,
  Clapperboard,
  Clock3,
  Download,
  FileAudio,
  FileText,
  FolderOpen,
  Headphones,
  Lightbulb,
  LoaderCircle,
  LogOut,
  Mic,
  PanelsTopLeft,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Video,
  WandSparkles,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { extractPdfPages } from "@/lib/pdf-import";
import { deleteStudioProject, getStudioMediaUrl, loadStudioProjects, removeStudioMedia, removeStudioVideo, saveStudioProject, uploadStudioMedia } from "@/lib/studio-cloud";
import { PEDAGOGY_LABELS, SUBJECT_PRESETS, createBlankProject, createDemoProject } from "@/lib/studio-presets";
import {
  estimateNarrationSeconds,
  formatDuration,
  normalizeTargetSeconds,
  paginateScenes,
  reorderScenes,
  STORYBOARD_CELLS_PER_PAGE,
  totalSceneSeconds,
} from "@/lib/studio-utils";
import { isAllowedStudioUpload } from "@/lib/studio-upload";
import { STUDIO_STAGES, type StudioProject, type StudioScene, type StudioStage, type VoiceMode } from "@/lib/studio-types";
import { VideoStudio } from "@/components/studio/video-studio";
import { generateStudioLesson } from "@/lib/script-ai.functions";

const STAGE_DETAILS: Record<StudioStage, { eyebrow: string; title: string; description: string }> = {
  idea: {
    eyebrow: "TAHAP 01 · IDE",
    title: "Mulai dari satu ide.",
    description: "Tentukan materi, sasaran belajar, dan arah visual sebelum naskah disusun.",
  },
  script: {
    eyebrow: "TAHAP 02 · NASKAH",
    title: "Rangkai alur belajar.",
    description: "Tinjau setiap adegan, narasi, dan teks layar sebelum membuat storyboard.",
  },
  storyboard: {
    eyebrow: "TAHAP 03 · STORYBOARD",
    title: "Jelaskan apa yang terlihat.",
    description: "Atur arahan visual, gerak kamera, dan halaman sumber untuk tiap adegan.",
  },
  editor: {
    eyebrow: "TAHAP 04 · EDITOR",
    title: "Satukan visual dan suara.",
    description: "Lihat urutan adegan, rekam narasi, atau unggah berkas suara Anda.",
  },
  export: {
    eyebrow: "TAHAP 05 · EKSPOR",
    title: "Siapkan bahan produksi.",
    description: "Unduh naskah dan storyboard PDF; render video belum tersedia.",
  },
  video: {
    eyebrow: "TAHAP 06 · STUDIO VIDEO",
    title: "Rangkai pelajaran menjadi video.",
    description: "Susun animasi 2D/3D, video adegan, dan narasi dalam satu hasil akhir.",
  },
};

const STAGE_ICONS = {
  idea: Lightbulb,
  script: FileText,
  storyboard: PanelsTopLeft,
  editor: Clapperboard,
  export: Download,
  video: Video,
} satisfies Record<StudioStage, typeof Lightbulb>;

const VOICE_MODES: Array<{ id: VoiceMode; label: string; detail: string }> = [
  { id: "design", label: "Rancang", detail: "Deskripsikan karakter suara yang diinginkan." },
  { id: "clone", label: "Kloning", detail: "Siapkan sampel suara sebagai referensi." },
  { id: "edit", label: "Ubah", detail: "Siapkan rekaman yang ingin disunting." },
];

const RATIO_CLASSES: Record<StudioProject["ratio"], string> = {
  "16:9": "aspect-video",
  "9:16": "aspect-[9/16] max-w-xs",
  "1:1": "aspect-square",
};

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[18px] shrink-0">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

function measureAudioSeconds(blob: Blob): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const audio = new Audio();
    const finish = (duration: number | null) => {
      URL.revokeObjectURL(url);
      resolve(duration);
    };

    audio.preload = "metadata";
    audio.onloadedmetadata = () => {
      finish(Number.isFinite(audio.duration) ? Math.round(audio.duration) : null);
    };
    audio.onerror = () => finish(null);
    audio.src = url;
  });
}

function safeFileName(value: string): string {
  const cleaned = value.toLowerCase().replace(/[^a-z0-9]+/gu, "-").replace(/^-|-$/gu, "");
  return cleaned || "studio-edukasi";
}

export function StudioShell() {
  const generateLesson = useServerFn(generateStudioLesson);
  const [project, setProject] = useState<StudioProject>(() => createDemoProject());
  const [activeStage, setActiveStage] = useState<StudioStage>("idea");
  const [selectedSceneIndex, setSelectedSceneIndex] = useState(0);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authPanelOpen, setAuthPanelOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authNotice, setAuthNotice] = useState("");
  const [saveState, setSaveState] = useState<"idle" | "demo" | "saving" | "saved" | "error">("demo");
  const [savedProjects, setSavedProjects] = useState<StudioProject[]>([]);
  const [generating, setGenerating] = useState(false);
  const [readingPdf, setReadingPdf] = useState(false);
  const [recording, setRecording] = useState(false);
  const [uploadingNarration, setUploadingNarration] = useState(false);
  const [narrationUrl, setNarrationUrl] = useState<string | null>(null);
  const [deletingProjectId, setDeletingProjectId] = useState<string | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const localAudioUrlRef = useRef<string | null>(null);
  const pendingPdfRef = useRef<File | null>(null);
  const pendingNarrationRef = useRef<{ file: Blob; label: string; extension: string } | null>(null);
  const projectWasEditedRef = useRef(false);
  const pendingSavesRef = useRef(new Map<string, Promise<StudioProject>>());
  const deletedProjectIdsRef = useRef(new Set<string>());

  const activeScene = project.scenes[selectedSceneIndex] ?? project.scenes[0] ?? null;
  const stageDetail = STAGE_DETAILS[activeStage];
  const subjectPreset = useMemo(
    () => SUBJECT_PRESETS.find((preset) => preset.key === project.subjectKey),
    [project.subjectKey],
  );
  const totalDuration = totalSceneSeconds(project.scenes);

  function updateProject(changes: Partial<StudioProject>, forcedId?: string) {
    projectWasEditedRef.current = true;
    const nextId = forcedId ?? (project.isDemo ? crypto.randomUUID() : project.id);
    setProject((current) => ({
      ...current,
      ...changes,
      id: current.isDemo ? nextId : current.id,
      isDemo: false,
      updatedAt: new Date().toISOString(),
    }));
  }

  function changeStage(stage: StudioStage) {
    setActiveStage(stage);
    updateProject({ lastStage: stage });
  }

  useEffect(() => {
    let active = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (active) {
        setUser(data.user);
        setAuthReady(true);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        projectWasEditedRef.current = false;
        setSavedProjects([]);
        setNarrationUrl(null);
        setProject(createDemoProject());
        setActiveStage("idea");
        setSelectedSceneIndex(0);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (localAudioUrlRef.current) URL.revokeObjectURL(localAudioUrlRef.current);
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    void loadStudioProjects(user.id)
      .then((projects) => {
        if (!active) return;
        setSavedProjects(projects);
        const firstProject = projects[0];
        if (project.isDemo && firstProject && !projectWasEditedRef.current) {
          setProject(firstProject);
          setActiveStage(firstProject.lastStage);
          setSelectedSceneIndex(0);
        }
      })
      .catch(() => {
        if (active) toast.error("Proyek akun belum dapat dimuat. Coba muat ulang nanti.");
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    if (!user || project.isDemo || deletedProjectIdsRef.current.has(project.id)) {
      setSaveState(project.isDemo ? "demo" : "idle");
      return;
    }

    const userId = user.id;
    setSaveState("saving");
    let active = true;
    const timer = window.setTimeout(() => {
      if (deletedProjectIdsRef.current.has(project.id)) return;
      const pendingSave = saveStudioProject(userId, project);
      pendingSavesRef.current.set(project.id, pendingSave);
      void pendingSave
        .then((savedProject) => {
          if (!active) return;
          setSaveState("saved");
          setSavedProjects((current) => [
            savedProject,
            ...current.filter((item) => item.id !== savedProject.id),
          ].slice(0, 100));
        })
        .catch(() => {
          if (!active) return;
          setSaveState("error");
          toast.error("Perubahan belum tersimpan. Periksa koneksi, lalu coba lagi.");
        })
        .finally(() => {
          if (pendingSavesRef.current.get(project.id) === pendingSave) {
            pendingSavesRef.current.delete(project.id);
          }
        });
    }, 750);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [project, user?.id]);

  useEffect(() => {
    if (!user || !project.narrationPath) return;
    let active = true;
    void getStudioMediaUrl(project.narrationPath)
      .then((url) => {
        if (active) setNarrationUrl(url);
      })
      .catch(() => {
        if (active) toast.error("Rekaman proyek belum dapat dibuka.");
      });
    return () => {
      active = false;
    };
  }, [project.narrationPath, user?.id]);

  useEffect(() => {
    if (!user) return;
    const userId = user.id;
    let active = true;
    const projectId = project.isDemo ? crypto.randomUUID() : project.id;

    async function syncPendingFiles() {
      const pendingPdf = pendingPdfRef.current;
      if (pendingPdf && !project.sourcePdfPath) {
        try {
          const path = await uploadStudioMedia(userId, projectId, pendingPdf, "source", "pdf");
          if (!active) return;
          pendingPdfRef.current = null;
          updateProject({ sourcePdfPath: path }, projectId);
        } catch {
          if (active) toast.error("PDF belum tersimpan ke akun Anda.");
        }
      }

      const pendingNarration = pendingNarrationRef.current;
      if (pendingNarration && !project.narrationPath) {
        try {
          const path = await uploadStudioMedia(
            userId,
            projectId,
            pendingNarration.file,
            "narration",
            pendingNarration.extension,
          );
          if (!active) return;
          pendingNarrationRef.current = null;
          updateProject({ narrationPath: path }, projectId);
          const url = await getStudioMediaUrl(path);
          if (active) setNarrationUrl(url);
        } catch {
          if (active) toast.error("Rekaman belum tersimpan ke akun Anda.");
        }
      }
    }

    void syncPendingFiles();
    return () => {
      active = false;
    };
  }, [user?.id]);

  async function handleAuthSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthBusy(true);
    setAuthNotice("");
    try {
      if (authMode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: authEmail.trim(),
          password: authPassword,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        setAuthNotice(data.session ? "Akun siap digunakan." : "Periksa email Anda untuk mengonfirmasi pendaftaran.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: authEmail.trim(),
          password: authPassword,
        });
        if (error) throw error;
        setAuthPanelOpen(false);
        setAuthNotice("");
      }
    } catch {
      setAuthNotice("Masuk belum berhasil. Periksa email dan kata sandi, lalu coba lagi.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSocialSignIn(provider: "google" | "lovable") {
    setAuthBusy(true);
    setAuthNotice("");
    try {
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: window.location.origin,
      });
      if (result.error) throw result.error;
    } catch {
      setAuthNotice("Masuk dengan penyedia tersebut belum berhasil. Coba lagi.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSignOut() {
    const { error } = await supabase.auth.signOut();
    if (error) toast.error("Anda belum dapat keluar. Coba lagi.");
  }

  function handleNewProject() {
    const nextProject = createBlankProject(crypto.randomUUID());
    projectWasEditedRef.current = false;
    setProject(nextProject);
    setActiveStage("idea");
    setSelectedSceneIndex(0);
    setNarrationUrl(null);
  }

  function openProject(nextProject: StudioProject) {
    projectWasEditedRef.current = false;
    setProject(nextProject);
    setActiveStage(nextProject.lastStage);
    setSelectedSceneIndex(0);
    setNarrationUrl(null);
  }

  async function handleDeleteProject(targetProject: StudioProject) {
    if (!user) return;
    const confirmed = window.confirm(`Hapus proyek “${targetProject.title}”? Tindakan ini tidak dapat dibatalkan.`);
    if (!confirmed) return;

    setDeletingProjectId(targetProject.id);
    deletedProjectIdsRef.current.add(targetProject.id);
    try {
      const pendingSave = pendingSavesRef.current.get(targetProject.id);
      if (pendingSave) await pendingSave.catch(() => null);
      await deleteStudioProject(user.id, targetProject.id);
      const fileRemoval = await Promise.allSettled([
        removeStudioMedia(targetProject.sourcePdfPath),
        removeStudioMedia(targetProject.narrationPath),
        ...targetProject.videoClips.map((clip) => removeStudioVideo(clip.path)),
      ]);
      setSavedProjects((current) => current.filter((item) => item.id !== targetProject.id));
      if (project.id === targetProject.id) {
        projectWasEditedRef.current = false;
        setProject(createDemoProject());
        setActiveStage("idea");
        setSelectedSceneIndex(0);
        setNarrationUrl(null);
      }
      if (fileRemoval.some((result) => result.status === "rejected")) {
        toast.warning("Proyek terhapus, tetapi sebagian berkas belum dapat dibersihkan.");
      } else {
        toast.success("Proyek dihapus.");
      }
    } catch {
      deletedProjectIdsRef.current.delete(targetProject.id);
      toast.error("Proyek belum dapat dihapus. Coba lagi.");
      if (project.id === targetProject.id) updateProject({});
    } finally {
      setDeletingProjectId(null);
    }
  }

  async function handleGenerateScript() {
    if (!user) {
      setAuthPanelOpen(true);
      setAuthNotice("Masuk untuk membuat naskah dan menyimpan proyek ke akun Anda.");
      toast.info("Masuk terlebih dahulu untuk membuat naskah.");
      return;
    }
    if (project.idea.trim().length < 10) {
      toast.error("Tuliskan ide sedikitnya 10 karakter sebelum membuat naskah.");
      return;
    }

    setGenerating(true);
    try {
      const lesson = await generateLesson({
        data: {
          idea: project.idea,
          subject: subjectPreset?.label ?? "Topik umum",
          grade: project.grade,
          language: project.language,
          ratio: project.ratio,
          targetSeconds: normalizeTargetSeconds(project.targetSeconds),
          visualStyle: project.visualStyle,
          sourceText: project.sourceText.slice(0, 18_000),
          sourcePageNumbers: project.sourcePages.map((page) => page.page),
        },
      });
      updateProject({
        title: lesson.title,
        logline: lesson.logline,
        learningGoal: lesson.learningGoal,
        characterGuide: lesson.characterGuide,
        scenes: lesson.scenes,
        lastStage: "script",
      });
      setSelectedSceneIndex(0);
      setActiveStage("script");
      toast.success("Draf naskah siap ditinjau.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Naskah belum berhasil dibuat. Ide Anda tetap aman.");
    } finally {
      setGenerating(false);
    }
  }

  async function handlePdfSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!isAllowedStudioUpload("source", file.type, file.size)) {
      toast.error("Pilih PDF berukuran maksimal 25 MB.");
      return;
    }

    setReadingPdf(true);
    try {
      const result = await extractPdfPages(file);
      const sourceText = result.pages
        .map((page) => `Halaman ${page.page}\n${page.text}`)
        .join("\n\n")
        .slice(0, 18_000);
      const projectId = project.isDemo ? crypto.randomUUID() : project.id;
      let path: string | null = null;

      if (user) {
        path = await uploadStudioMedia(user.id, projectId, file, "source", "pdf");
        if (project.sourcePdfPath) {
          void removeStudioMedia(project.sourcePdfPath).catch(() => {
            toast.warning("PDF lama belum dapat dibersihkan, tetapi versi baru sudah tersimpan.");
          });
        }
      } else {
        pendingPdfRef.current = file;
      }

      updateProject({
        sourcePdfName: file.name,
        sourcePdfPath: path,
        sourcePageCount: result.pageCount,
        sourcePages: result.pages,
        sourceText,
      }, projectId);
      if (!user) {
        setAuthPanelOpen(true);
        setAuthNotice("Masuk untuk menyimpan PDF asli bersama proyek Anda.");
      }
      toast.success(`${result.pages.length} halaman PDF sudah dibaca.`);
      if (result.pageCount > 15) toast.info("Pratinjau dibatasi pada 15 halaman pertama.");
    } catch {
      toast.error("PDF belum dapat dibaca. Coba berkas PDF lain.");
    } finally {
      setReadingPdf(false);
    }
  }

  function setLocalAudioPreview(file: Blob) {
    if (localAudioUrlRef.current) URL.revokeObjectURL(localAudioUrlRef.current);
    const url = URL.createObjectURL(file);
    localAudioUrlRef.current = url;
    setNarrationUrl(url);
  }

  async function attachNarration(file: Blob, label: string, extension: string) {
    const mimeType = file.type || "audio/webm";
    if (!isAllowedStudioUpload("narration", mimeType, file.size)) {
      toast.error("Pilih berkas audio berukuran maksimal 25 MB.");
      return;
    }

    setUploadingNarration(true);
    try {
      const projectId = project.isDemo ? crypto.randomUUID() : project.id;
      const duration = await measureAudioSeconds(file);
      let path: string | null = null;
      let previewUrl: string | null = null;

      if (user) {
        path = await uploadStudioMedia(user.id, projectId, file, "narration", extension);
        previewUrl = await getStudioMediaUrl(path);
        if (project.narrationPath) {
          void removeStudioMedia(project.narrationPath).catch(() => {
            toast.warning("Rekaman lama belum dapat dibersihkan, tetapi versi baru sudah tersimpan.");
          });
        }
      } else {
        pendingNarrationRef.current = { file, label, extension };
        setLocalAudioPreview(file);
      }

      updateProject({
        narrationPath: path,
        narrationDurationSeconds: duration,
        narrationLabel: label,
      }, projectId);
      if (previewUrl) setNarrationUrl(previewUrl);
      if (!user) {
        setAuthPanelOpen(true);
        setAuthNotice("Masuk untuk menyimpan rekaman suara bersama proyek Anda.");
      }
      toast.success("Narasi siap diputar bersama proyek.");
    } catch {
      toast.error("Rekaman belum tersimpan. Coba lagi.");
    } finally {
      setUploadingNarration(false);
    }
  }

  async function handleAudioSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const extension = file.name.split(".").pop()?.toLowerCase() || "audio";
    await attachNarration(file, file.name, extension);
  }

  async function toggleRecording() {
    if (recorderRef.current?.state === "recording") {
      recorderRef.current.stop();
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      toast.error("Perekaman mikrofon tidak tersedia di peramban ini.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      recordedChunksRef.current = [];
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : "";
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) recordedChunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
        recorderRef.current = null;
        setRecording(false);
        const audioType = recorder.mimeType || "audio/webm";
        const file = new Blob(recordedChunksRef.current, { type: audioType });
        const extension = audioType.includes("ogg") ? "ogg" : audioType.includes("wav") ? "wav" : "webm";
        void attachNarration(file, "Rekaman mikrofon", extension);
      };
      recorder.start();
      setRecording(true);
    } catch {
      toast.error("Mikrofon belum dapat digunakan. Periksa izin peramban Anda.");
    }
  }

  function updateScene(sceneId: string, changes: Partial<StudioScene>) {
    const scenes = project.scenes.map((scene) => scene.id === sceneId ? { ...scene, ...changes } : scene);
    updateProject({ scenes });
  }

  function addScene() {
    const phases: StudioScene["pedagogyPhase"][] = ["hook", "concept", "steps", "example", "quiz"];
    const phase = phases[project.scenes.length % phases.length] ?? "hook";
    const nextScene: StudioScene = {
      id: crypto.randomUUID(),
      number: project.scenes.length + 1,
      pedagogyPhase: phase,
      title: "Adegan baru",
      durationSeconds: 8,
      narration: "",
      visualDescription: "",
      onScreenText: "",
      visualPrompt: "",
      animationStyle: "hybrid",
      cameraMotion: "",
      transition: "cut",
      sourcePage: null,
    };
    updateProject({ scenes: [...project.scenes, nextScene] });
    setSelectedSceneIndex(project.scenes.length);
  }

  function removeScene(sceneId: string) {
    const scenes = project.scenes
      .filter((scene) => scene.id !== sceneId)
      .map((scene, index) => ({ ...scene, number: index + 1 }));
    const removedVideos = project.videoClips.filter((clip) => clip.sceneId === sceneId);
    const videoClips = project.videoClips.filter((clip) => clip.sceneId !== sceneId);
    updateProject({ scenes, videoClips });
    void Promise.all(removedVideos.map((clip) => removeStudioVideo(clip.path))).catch(() => {
      toast.warning("Adegan dihapus, tetapi sebagian berkas videonya belum dapat dibersihkan.");
    });
    setSelectedSceneIndex((current) => Math.max(0, Math.min(current, scenes.length - 1)));
  }

  function moveScene(fromIndex: number, toIndex: number) {
    const scenes = reorderScenes(project.scenes, fromIndex, toIndex);
    updateProject({ scenes });
    setSelectedSceneIndex(toIndex);
  }

  async function exportPdf(kind: "script" | "storyboard") {
    try {
      const { jsPDF } = await import("jspdf");
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const pageWidth = pdf.internal.pageSize.getWidth();

      if (kind === "script") {
        let y = 18;
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(19);
        pdf.text(project.title, 14, y);
        y += 9;
        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(10);
        const summary = pdf.splitTextToSize(project.logline || project.idea || "Naskah video pembelajaran", pageWidth - 28);
        pdf.text(summary, 14, y);
        y += summary.length * 5 + 6;
        pdf.setFontSize(11);
        pdf.text(`Tujuan belajar: ${project.learningGoal || "Belum ditentukan"}`, 14, y);
        y += 9;

        for (const scene of project.scenes) {
          const titleLines = pdf.splitTextToSize(`${String(scene.number).padStart(2, "0")} · ${scene.title}`, pageWidth - 28);
          const narrationLines = pdf.splitTextToSize(`Narasi: ${scene.narration || "—"}`, pageWidth - 32);
          const visualLines = pdf.splitTextToSize(`Visual: ${scene.visualDescription || "—"}`, pageWidth - 32);
          const textHeight = titleLines.length * 6 + narrationLines.length * 5 + visualLines.length * 5 + 17;
          if (y + textHeight > 280) {
            pdf.addPage();
            y = 18;
          }
          pdf.setFont("helvetica", "bold");
          pdf.text(titleLines, 14, y);
          y += titleLines.length * 6;
          pdf.setFont("helvetica", "normal");
          pdf.text(narrationLines, 16, y);
          y += narrationLines.length * 5;
          pdf.text(visualLines, 16, y);
          y += visualLines.length * 5 + 4;
          pdf.setFontSize(9);
          pdf.text(`Teks layar: ${scene.onScreenText || "—"}   ·   ${formatDuration(scene.durationSeconds)}`, 16, y);
          pdf.setFontSize(11);
          y += 9;
        }
        pdf.save(`${safeFileName(project.title)}-naskah.pdf`);
      } else {
        const pages = paginateScenes(project.scenes, STORYBOARD_CELLS_PER_PAGE);
        pages.forEach((scenes, pageIndex) => {
          if (pageIndex > 0) pdf.addPage();
          pdf.setFont("helvetica", "bold");
          pdf.setFontSize(16);
          pdf.text(`Storyboard · ${project.title}`, 12, 14);
          pdf.setFont("helvetica", "normal");
          pdf.setFontSize(8);
          pdf.text(`Halaman ${pageIndex + 1} dari ${pages.length || 1}`, 12, 19);

          scenes.forEach((scene, cellIndex) => {
            const x = cellIndex % 2 === 0 ? 12 : 106;
            const y = cellIndex < 2 ? 26 : 158;
            const width = 92;
            const height = 126;
            pdf.setDrawColor(205, 211, 214);
            pdf.rect(x, y, width, height);
            pdf.setFont("helvetica", "bold");
            pdf.setFontSize(10);
            pdf.text(pdf.splitTextToSize(`${String(scene.number).padStart(2, "0")} · ${scene.title}`, width - 8), x + 4, y + 8);

            const sourcePage = project.sourcePages.find((page) => page.page === scene.sourcePage);
            if (sourcePage) {
              pdf.addImage(sourcePage.previewDataUrl, "JPEG", x + 4, y + 16, width - 8, 41);
            } else {
              pdf.setDrawColor(228, 231, 228);
              pdf.rect(x + 4, y + 16, width - 8, 41);
              pdf.setFont("helvetica", "normal");
              pdf.setFontSize(8);
              pdf.text("Rencana visual", x + 7, y + 39);
            }

            pdf.setFont("helvetica", "normal");
            pdf.setFontSize(8);
            const narration = pdf.splitTextToSize(`Narasi: ${scene.narration || "—"}`, width - 8).slice(0, 4);
            const visual = pdf.splitTextToSize(`Visual: ${scene.visualDescription || "—"}`, width - 8).slice(0, 4);
            pdf.text(narration, x + 4, y + 64);
            pdf.text(visual, x + 4, y + 88);
            pdf.setFont("helvetica", "bold");
            pdf.text(pdf.splitTextToSize(`Teks: ${scene.onScreenText || "—"}`, width - 8).slice(0, 2), x + 4, y + 112);
          });
        });
        pdf.save(`${safeFileName(project.title)}-storyboard.pdf`);
      }
      toast.success(kind === "script" ? "Naskah PDF berhasil diunduh." : "Storyboard PDF berhasil diunduh.");
    } catch {
      toast.error("PDF belum dapat dibuat. Coba lagi.");
    }
  }

  const saveLabel = !authReady
    ? "Memeriksa akun"
    : saveState === "saving"
      ? "Menyimpan"
      : saveState === "saved"
        ? "Tersimpan"
        : saveState === "error"
          ? "Belum tersimpan"
          : project.isDemo
            ? "Contoh"
            : user
              ? "Siap disimpan"
              : "Belum disimpan";

  return (
    <div className="min-h-screen bg-background text-foreground">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        <div className="flex items-center gap-3 border-b border-sidebar-border px-5 py-5">
          <div className="flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Clapperboard className="size-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-base font-semibold leading-tight">Studio Edukasi</p>
            <p className="mt-1 text-xs text-muted-foreground">Ruang produksi pelajaran</p>
          </div>
        </div>

        <div className="p-4">
          <Button onClick={handleNewProject} className="w-full justify-start gap-2">
            <Plus className="size-4" aria-hidden="true" />
            Proyek baru
          </Button>
        </div>

        <div className="px-5 pb-2 pt-1 text-[11px] font-semibold uppercase text-muted-foreground">
          Tahapan studio
        </div>
        <nav aria-label="Tahapan studio" className="space-y-1 px-3">
          {STUDIO_STAGES.map((stage) => {
            const Icon = STAGE_ICONS[stage.id];
            const isActive = activeStage === stage.id;
            return (
              <Button
                key={stage.id}
                type="button"
                variant="ghost"
                aria-current={isActive ? "step" : undefined}
                onClick={() => changeStage(stage.id)}
                className={`h-10 w-full justify-start gap-3 px-3 ${isActive ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-muted-foreground"}`}
              >
                <Icon className="size-4" aria-hidden="true" />
                <span className="min-w-0 flex-1 text-left">{stage.label}</span>
                <span className="font-mono text-[10px] opacity-60">{stage.number}</span>
              </Button>
            );
          })}
        </nav>

        <div className="mt-7 flex items-center justify-between px-5 pb-2">
          <span className="text-[11px] font-semibold uppercase text-muted-foreground">Proyek tersimpan</span>
          <span className="text-xs tabular-nums text-muted-foreground">{savedProjects.length}</span>
        </div>
        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 pb-4">
          {savedProjects.length ? savedProjects.map((savedProject) => (
            <div key={savedProject.id} className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                onClick={() => openProject(savedProject)}
                className={`h-auto min-h-10 min-w-0 flex-1 justify-start px-3 py-2 text-left ${project.id === savedProject.id ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-muted-foreground"}`}
              >
                <FolderOpen className="mr-2 size-4 shrink-0" aria-hidden="true" />
                <span className="truncate text-xs">{savedProject.title}</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                title={`Hapus ${savedProject.title}`}
                aria-label={`Hapus ${savedProject.title}`}
                disabled={deletingProjectId === savedProject.id}
                onClick={() => void handleDeleteProject(savedProject)}
                className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
              >
                {deletingProjectId === savedProject.id ? <LoaderCircle className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
              </Button>
            </div>
          )) : (
            <p className="px-3 py-2 text-xs leading-relaxed text-muted-foreground">
              {user ? "Proyek akun Anda akan muncul di sini." : "Masuk untuk menyimpan proyek di sini."}
            </p>
          )}
        </div>

        <div className="border-t border-sidebar-border p-4">
          <div className="flex items-center gap-2 rounded-lg bg-muted px-3 py-3">
            <ShieldCheck className="size-4 shrink-0 text-secondary-foreground" aria-hidden="true" />
            <p className="text-[11px] leading-relaxed text-muted-foreground">PDF, rekaman, dan proyek tersimpan secara privat.</p>
          </div>
        </div>
      </aside>

      <div className="min-h-screen lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur">
          <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-7">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground lg:hidden">
                <Clapperboard className="size-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{project.title}</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className={`size-1.5 rounded-full ${saveState === "error" ? "bg-destructive" : saveState === "saved" ? "bg-secondary-foreground" : "bg-primary"}`} />
                  {saveLabel}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {user ? (
                <>
                  <span className="hidden max-w-48 truncate text-xs text-muted-foreground sm:inline">{user.email}</span>
                  <Button type="button" variant="outline" size="sm" onClick={() => void handleSignOut()}>
                    <LogOut className="size-4" aria-hidden="true" />
                    <span className="hidden sm:inline">Keluar</span>
                  </Button>
                </>
              ) : (
                <Button type="button" variant="outline" size="sm" onClick={() => setAuthPanelOpen((open) => !open)}>
                  {authPanelOpen ? <X className="size-4" aria-hidden="true" /> : <BookOpen className="size-4" aria-hidden="true" />}
                  {authPanelOpen ? "Tutup" : "Masuk"}
                </Button>
              )}
            </div>
          </div>
          <div className="flex gap-1 overflow-x-auto border-t border-border px-3 py-2 lg:hidden" aria-label="Tahapan studio">
            {STUDIO_STAGES.map((stage) => {
              const Icon = STAGE_ICONS[stage.id];
              return (
                <Button
                  key={stage.id}
                  type="button"
                  variant={activeStage === stage.id ? "secondary" : "ghost"}
                  size="sm"
                  aria-current={activeStage === stage.id ? "step" : undefined}
                  onClick={() => changeStage(stage.id)}
                  className="shrink-0 gap-1.5"
                >
                  <Icon className="size-3.5" aria-hidden="true" />
                  <span>{stage.shortLabel}</span>
                </Button>
              );
            })}
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-7 sm:pt-10">
          {!user && authPanelOpen ? (
            <section className="studio-enter mb-8 grid gap-6 border-b border-border pb-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]" aria-label="Masuk ke akun">
              <div className="max-w-lg">
                <p className="text-xs font-semibold uppercase text-primary">Proyek privat</p>
                <h2 className="mt-2 font-display text-2xl font-semibold">Simpan dan lanjutkan dari perangkat mana pun.</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Akun menjaga proyek, PDF, dan rekaman Anda hanya dapat dibuka oleh pemiliknya.</p>
              </div>
              <div className="space-y-3">
                <form onSubmit={handleAuthSubmit} className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <Button type="button" variant={authMode === "signin" ? "secondary" : "outline"} onClick={() => { setAuthMode("signin"); setAuthNotice(""); }}>
                      Masuk
                    </Button>
                    <Button type="button" variant={authMode === "signup" ? "secondary" : "outline"} onClick={() => { setAuthMode("signup"); setAuthNotice(""); }}>
                      Buat akun
                    </Button>
                  </div>
                  <div>
                    <Label htmlFor="auth-email">Email</Label>
                    <Input id="auth-email" type="email" autoComplete="email" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} required className="mt-1.5" />
                  </div>
                  <div>
                    <Label htmlFor="auth-password">Kata sandi</Label>
                    <Input id="auth-password" type="password" autoComplete={authMode === "signup" ? "new-password" : "current-password"} value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} required minLength={8} className="mt-1.5" />
                  </div>
                  <Button type="submit" disabled={authBusy} className="w-full">
                    {authBusy ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
                    {authMode === "signup" ? "Buat akun dengan email" : "Masuk dengan email"}
                  </Button>
                </form>
                <div className="flex items-center gap-3 text-[11px] text-muted-foreground"><span className="h-px flex-1 bg-border" />atau<span className="h-px flex-1 bg-border" /></div>
                <Button type="button" variant="outline" disabled={authBusy} onClick={() => void handleSocialSignIn("google")} className="h-10 w-full">
                  <GoogleMark />
                  Lanjutkan dengan Google
                </Button>
                <Button type="button" variant="outline" disabled={authBusy} onClick={() => void handleSocialSignIn("lovable")} className="h-10 w-full">
                  <LovableMark className="size-[18px]" />
                  Lanjutkan dengan Lovable
                </Button>
                {authNotice ? <p role="status" className="text-sm leading-relaxed text-muted-foreground">{authNotice}</p> : null}
              </div>
            </section>
          ) : null}

          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase text-primary">{stageDetail.eyebrow}</p>
              <h1 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">{stageDetail.title}</h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">{stageDetail.description}</p>
            </div>
            <div className="flex items-center gap-2 rounded-full border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
              <Clock3 className="size-4" aria-hidden="true" />
              {formatDuration(totalDuration)} total adegan
            </div>
          </div>

          <div className="mb-8 grid grid-cols-6 gap-1" aria-hidden="true">
            {STUDIO_STAGES.map((stage) => (
              <div key={stage.id} className={`h-1 rounded-full ${STUDIO_STAGES.findIndex((item) => item.id === stage.id) <= STUDIO_STAGES.findIndex((item) => item.id === activeStage) ? "bg-primary" : "bg-border"}`} />
            ))}
          </div>

          {activeStage === "idea" ? (
            <section className="studio-enter grid gap-8 xl:grid-cols-[minmax(0,1fr)_340px]">
              <div className="space-y-6">
                <div className="grid gap-5 md:grid-cols-2">
                  <div className="md:col-span-2">
                    <Label htmlFor="project-title">Nama proyek</Label>
                    <Input id="project-title" value={project.title} onChange={(event) => updateProject({ title: event.target.value })} className="mt-2" />
                  </div>
                  <div className="md:col-span-2">
                    <Label htmlFor="lesson-idea">Ide atau sinopsis</Label>
                    <Textarea id="lesson-idea" value={project.idea} onChange={(event) => updateProject({ idea: event.target.value })} rows={5} maxLength={1500} placeholder="Jelaskan konsep yang ingin dipelajari dan contoh yang dekat dengan keseharian siswa." className="mt-2 resize-y" />
                    <p className="mt-1.5 text-xs text-muted-foreground">{project.idea.length} / 1.500 karakter</p>
                  </div>
                  <div>
                    <Label>Mata pelajaran</Label>
                    <Select value={project.subjectKey} onValueChange={(value) => updateProject({ subjectKey: value })}>
                      <SelectTrigger className="mt-2"><SelectValue placeholder="Pilih mata pelajaran" /></SelectTrigger>
                      <SelectContent>
                        {SUBJECT_PRESETS.map((preset) => <SelectItem key={preset.key} value={preset.key}>{preset.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <p className="mt-1.5 text-xs text-muted-foreground">{subjectPreset?.topics.slice(0, 3).join(" · ")}</p>
                  </div>
                  <div>
                    <Label htmlFor="target-grade">Tingkat sasaran</Label>
                    <Input id="target-grade" value={project.grade} onChange={(event) => updateProject({ grade: event.target.value })} placeholder="SMA kelas 10" className="mt-2" />
                  </div>
                  <div>
                    <Label>Bahasa</Label>
                    <Select value={project.language} onValueChange={(value) => updateProject({ language: value })}>
                      <SelectTrigger className="mt-2"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Bahasa Indonesia">Bahasa Indonesia</SelectItem>
                        <SelectItem value="Bahasa Inggris">Bahasa Inggris</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="target-seconds">Durasi target (detik)</Label>
                    <Input id="target-seconds" type="number" min={20} max={900} step={10} value={project.targetSeconds} onChange={(event) => updateProject({ targetSeconds: normalizeTargetSeconds(Number(event.target.value)) })} className="mt-2" />
                  </div>
                  <div>
                    <Label>Rasio video</Label>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {(["16:9", "9:16", "1:1"] as const).map((ratio) => (
                        <Button key={ratio} type="button" variant={project.ratio === ratio ? "secondary" : "outline"} aria-pressed={project.ratio === ratio} onClick={() => updateProject({ ratio })} className="px-2">
                          {ratio}
                        </Button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="visual-style">Arah visual</Label>
                    <Input id="visual-style" value={project.visualStyle} onChange={(event) => updateProject({ visualStyle: event.target.value })} className="mt-2" />
                  </div>
                </div>
                <div className="flex flex-wrap gap-3 border-t border-border pt-5">
                  <Button type="button" onClick={() => void handleGenerateScript()} disabled={generating}>
                    {generating ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Sparkles className="size-4" aria-hidden="true" />}
                    {generating ? "Menyusun naskah…" : "Susun naskah"}
                  </Button>
                  <Button type="button" variant="outline" onClick={handleNewProject}>
                    <Plus className="size-4" aria-hidden="true" />
                    Mulai proyek kosong
                  </Button>
                </div>
                {!user ? <p className="text-xs text-muted-foreground">Draf demo dapat ditinjau tanpa akun. Masuk untuk membuat naskah AI dan menyimpan perubahan.</p> : null}
              </div>

              <aside className="space-y-5 border-t border-border pt-5 xl:border-l xl:border-t-0 xl:pl-7 xl:pt-0">
                <div>
                  <div className="flex items-center gap-2">
                    <BookOpen className="size-4 text-secondary-foreground" aria-hidden="true" />
                    <h2 className="font-semibold">Materi sumber</h2>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Unggah PDF untuk mengambil teks pelajaran dan mengaitkan halaman sumber dengan adegan.</p>
                </div>
                <input ref={pdfInputRef} type="file" accept="application/pdf,.pdf" onChange={(event) => void handlePdfSelected(event)} className="sr-only" aria-label="Pilih PDF materi" />
                <Button type="button" variant="outline" disabled={readingPdf} onClick={() => pdfInputRef.current?.click()} className="w-full justify-start">
                  {readingPdf ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Upload className="size-4" aria-hidden="true" />}
                  {readingPdf ? "Membaca PDF…" : project.sourcePdfName ? "Ganti PDF sumber" : "Unggah PDF"}
                </Button>
                <p className="text-xs leading-relaxed text-muted-foreground">PDF maksimal 25 MB. Pratinjau dan teks dibatasi pada 15 halaman pertama.</p>
                {project.sourcePdfName ? (
                  <div className="border-y border-border py-3">
                    <p className="truncate text-sm font-medium">{project.sourcePdfName}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{project.sourcePageCount} halaman · {project.sourceText.length.toLocaleString("id-ID")} karakter dibaca</p>
                  </div>
                ) : null}
                {project.sourcePages.length ? (
                  <div className="grid grid-cols-2 gap-3">
                    {project.sourcePages.slice(0, 4).map((page) => (
                      <figure key={page.page} className="min-w-0">
                        <img src={page.previewDataUrl} alt={`Pratinjau halaman ${page.page}`} className="aspect-[4/3] w-full rounded-md border border-border object-contain bg-card" />
                        <figcaption className="mt-1 text-[11px] text-muted-foreground">Halaman {page.page}</figcaption>
                      </figure>
                    ))}
                  </div>
                ) : null}
              </aside>
            </section>
          ) : null}

          {activeStage === "script" ? (
            <section className="studio-enter grid gap-8 xl:grid-cols-[280px_minmax(0,1fr)]">
              <aside className="space-y-3">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="text-xs text-muted-foreground">{project.scenes.length} adegan · {formatDuration(totalDuration)}</p>
                    <h2 className="mt-1 font-semibold">Alur naskah</h2>
                  </div>
                  <Button type="button" variant="outline" size="icon" title="Tambah adegan" aria-label="Tambah adegan" onClick={addScene}>
                    <Plus className="size-4" aria-hidden="true" />
                  </Button>
                </div>
                {project.scenes.length ? project.scenes.map((scene, index) => (
                  <div key={scene.id} className={`border-l-2 py-1 pl-3 ${selectedSceneIndex === index ? "border-primary" : "border-border"}`}>
                    <Button type="button" variant="ghost" onClick={() => setSelectedSceneIndex(index)} className="h-auto w-full justify-start px-2 py-2 text-left">
                      <span className="mr-2 font-mono text-[11px] text-muted-foreground">{String(scene.number).padStart(2, "0")}</span>
                      <span className="min-w-0 flex-1 truncate text-sm">{scene.title || "Adegan tanpa judul"}</span>
                    </Button>
                    <p className="ml-2 truncate text-[11px] text-muted-foreground">{PEDAGOGY_LABELS[scene.pedagogyPhase]} · {formatDuration(scene.durationSeconds)}</p>
                  </div>
                )) : <p className="border-t border-border py-4 text-sm text-muted-foreground">Belum ada adegan. Susun naskah dari tahap Ide.</p>}
              </aside>

              <div className="min-w-0 space-y-6 border-t border-border pt-5 xl:border-l xl:border-t-0 xl:pl-8 xl:pt-0">
                {activeScene ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                      <div>
                        <p className="text-xs font-semibold uppercase text-primary">{PEDAGOGY_LABELS[activeScene.pedagogyPhase]}</p>
                        <h2 className="mt-1 font-display text-xl font-semibold">Adegan {String(activeScene.number).padStart(2, "0")}</h2>
                      </div>
                      <div className="flex gap-1">
                        <Button type="button" variant="outline" size="icon" title="Naikkan adegan" aria-label="Naikkan adegan" disabled={selectedSceneIndex === 0} onClick={() => moveScene(selectedSceneIndex, selectedSceneIndex - 1)}><ArrowUp className="size-4" aria-hidden="true" /></Button>
                        <Button type="button" variant="outline" size="icon" title="Turunkan adegan" aria-label="Turunkan adegan" disabled={selectedSceneIndex >= project.scenes.length - 1} onClick={() => moveScene(selectedSceneIndex, selectedSceneIndex + 1)}><ArrowDown className="size-4" aria-hidden="true" /></Button>
                        <Button type="button" variant="outline" size="icon" title="Hapus adegan" aria-label="Hapus adegan" onClick={() => removeScene(activeScene.id)}><Trash2 className="size-4" aria-hidden="true" /></Button>
                      </div>
                    </div>
                    <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_150px]">
                      <div>
                        <Label htmlFor="scene-title">Judul adegan</Label>
                        <Input id="scene-title" value={activeScene.title} onChange={(event) => updateScene(activeScene.id, { title: event.target.value })} className="mt-2" />
                      </div>
                      <div>
                        <Label htmlFor="scene-duration">Durasi (detik)</Label>
                        <Input id="scene-duration" type="number" min={1} max={900} value={activeScene.durationSeconds} onChange={(event) => updateScene(activeScene.id, { durationSeconds: Math.max(1, Math.min(900, Number(event.target.value) || 1)) })} className="mt-2" />
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="scene-narration">Narasi</Label>
                      <Textarea id="scene-narration" value={activeScene.narration} onChange={(event) => updateScene(activeScene.id, { narration: event.target.value })} rows={5} className="mt-2 resize-y" />
                    </div>
                    <div className="grid gap-5 md:grid-cols-2">
                      <div>
                        <Label htmlFor="scene-onscreen">Teks layar</Label>
                        <Textarea id="scene-onscreen" value={activeScene.onScreenText} onChange={(event) => updateScene(activeScene.id, { onScreenText: event.target.value })} rows={3} className="mt-2 resize-y" />
                      </div>
                      <div>
                        <Label htmlFor="scene-visual">Deskripsi visual</Label>
                        <Textarea id="scene-visual" value={activeScene.visualDescription} onChange={(event) => updateScene(activeScene.id, { visualDescription: event.target.value })} rows={3} className="mt-2 resize-y" />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                      <p className="text-sm text-muted-foreground">Tinjau naskah sebelum menyusun storyboard.</p>
                      <Button type="button" onClick={() => changeStage("storyboard")}>
                        Lanjut ke storyboard <ArrowRight className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="py-10 text-center">
                    <FileText className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
                    <h2 className="mt-3 font-semibold">Naskah belum dibuat</h2>
                    <p className="mt-1 text-sm text-muted-foreground">Kembali ke tahap Ide untuk menyusun draf awal.</p>
                    <Button type="button" variant="outline" onClick={() => changeStage("idea")} className="mt-4"><ArrowLeft className="size-4" aria-hidden="true" />Kembali ke ide</Button>
                  </div>
                )}
              </div>
            </section>
          ) : null}

          {activeStage === "storyboard" ? (
            <section className="studio-enter grid gap-8 xl:grid-cols-[280px_minmax(0,1fr)]">
              <aside className="space-y-2">
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <div><p className="text-xs text-muted-foreground">{project.scenes.length} panel</p><h2 className="mt-1 font-semibold">Urutan adegan</h2></div>
                  <Button type="button" variant="outline" size="icon" title="Tambah adegan" aria-label="Tambah adegan" onClick={addScene}><Plus className="size-4" aria-hidden="true" /></Button>
                </div>
                {project.scenes.map((scene, index) => (
                  <Button key={scene.id} type="button" variant="ghost" onClick={() => setSelectedSceneIndex(index)} className={`h-auto w-full justify-start gap-3 border-l-2 px-3 py-3 text-left ${selectedSceneIndex === index ? "border-primary bg-secondary/60" : "border-transparent"}`}>
                    <span className="font-mono text-xs text-muted-foreground">{String(scene.number).padStart(2, "0")}</span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm">{scene.title}</span><span className="mt-1 block text-[11px] text-muted-foreground">{PEDAGOGY_LABELS[scene.pedagogyPhase]}</span></span>
                  </Button>
                ))}
              </aside>
              <div className="min-w-0 space-y-6 border-t border-border pt-5 xl:border-l xl:border-t-0 xl:pl-8 xl:pt-0">
                {activeScene ? (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
                      <div><p className="text-xs font-semibold uppercase text-primary">Adegan {String(activeScene.number).padStart(2, "0")}</p><h2 className="mt-1 font-display text-xl font-semibold">{activeScene.title}</h2></div>
                      <div className="flex gap-1">
                        <Button type="button" variant="outline" size="icon" title="Naikkan adegan" aria-label="Naikkan adegan" disabled={selectedSceneIndex === 0} onClick={() => moveScene(selectedSceneIndex, selectedSceneIndex - 1)}><ArrowUp className="size-4" aria-hidden="true" /></Button>
                        <Button type="button" variant="outline" size="icon" title="Turunkan adegan" aria-label="Turunkan adegan" disabled={selectedSceneIndex >= project.scenes.length - 1} onClick={() => moveScene(selectedSceneIndex, selectedSceneIndex + 1)}><ArrowDown className="size-4" aria-hidden="true" /></Button>
                      </div>
                    </div>
                    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
                      <div className="space-y-5">
                        <div>
                          <Label htmlFor="visual-prompt">Arahan visual</Label>
                          <Textarea id="visual-prompt" value={activeScene.visualPrompt} onChange={(event) => updateScene(activeScene.id, { visualPrompt: event.target.value })} rows={5} className="mt-2 resize-y" />
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <div>
                            <Label>Gaya animasi</Label>
                            <Select value={activeScene.animationStyle} onValueChange={(value) => updateScene(activeScene.id, { animationStyle: value as StudioScene["animationStyle"] })}>
                              <SelectTrigger className="mt-2"><SelectValue /></SelectTrigger>
                              <SelectContent><SelectItem value="2d">2D</SelectItem><SelectItem value="3d">3D</SelectItem><SelectItem value="hybrid">Hibrida 2D + 3D</SelectItem></SelectContent>
                            </Select>
                          </div>
                          <div>
                            <Label>Transisi</Label>
                            <Select value={activeScene.transition} onValueChange={(value) => updateScene(activeScene.id, { transition: value as StudioScene["transition"] })}>
                              <SelectTrigger className="mt-2"><SelectValue /></SelectTrigger>
                              <SelectContent><SelectItem value="cut">Potong</SelectItem><SelectItem value="fade">Fade</SelectItem><SelectItem value="dissolve">Dissolve</SelectItem></SelectContent>
                            </Select>
                          </div>
                        </div>
                        <div>
                          <Label htmlFor="camera-motion">Gerak kamera</Label>
                          <Input id="camera-motion" value={activeScene.cameraMotion} onChange={(event) => updateScene(activeScene.id, { cameraMotion: event.target.value })} className="mt-2" />
                        </div>
                        <div>
                          <Label>Sumber halaman PDF</Label>
                          <Select value={activeScene.sourcePage === null ? "none" : String(activeScene.sourcePage)} onValueChange={(value) => updateScene(activeScene.id, { sourcePage: value === "none" ? null : Number(value) })}>
                            <SelectTrigger className="mt-2"><SelectValue placeholder="Tidak ada halaman sumber" /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">Tidak ada halaman sumber</SelectItem>
                              {project.sourcePages.map((page) => <SelectItem key={page.page} value={String(page.page)}>Halaman {page.page}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <aside className="border-t border-border pt-4 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
                        <p className="text-xs font-semibold uppercase text-muted-foreground">Rujukan materi</p>
                        {activeScene.sourcePage ? (
                          <div className="mt-3">
                            {project.sourcePages.find((page) => page.page === activeScene.sourcePage) ? (
                              <img src={project.sourcePages.find((page) => page.page === activeScene.sourcePage)?.previewDataUrl} alt={`Rujukan halaman ${activeScene.sourcePage}`} className="w-full rounded-md border border-border bg-card object-contain" />
                            ) : <p className="mt-2 text-sm text-muted-foreground">Halaman sumber tidak tersedia.</p>}
                            <p className="mt-2 text-xs text-muted-foreground">Halaman {activeScene.sourcePage} · {project.sourcePdfName || "PDF sumber"}</p>
                          </div>
                        ) : (
                          <div className="mt-3 flex aspect-[4/3] flex-col items-center justify-center border border-dashed border-border bg-muted/50 px-4 text-center">
                            <BookOpen className="size-6 text-muted-foreground" aria-hidden="true" />
                            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">Pilih halaman PDF bila adegan ini merujuk materi tertentu.</p>
                          </div>
                        )}
                        <div className="mt-5 border-t border-border pt-4">
                          <p className="text-xs font-semibold uppercase text-muted-foreground">Teks layar</p>
                          <p className="mt-2 text-sm leading-relaxed">{activeScene.onScreenText || "Belum ada teks layar."}</p>
                        </div>
                      </aside>
                    </div>
                    <div className="flex flex-wrap justify-between gap-3 border-t border-border pt-4">
                      <Button type="button" variant="outline" onClick={() => changeStage("script")}><ArrowLeft className="size-4" aria-hidden="true" />Kembali ke naskah</Button>
                      <Button type="button" onClick={() => changeStage("editor")}>Lanjut ke editor<ArrowRight className="size-4" aria-hidden="true" /></Button>
                    </div>
                  </>
                ) : (
                  <div className="py-10 text-center"><PanelsTopLeft className="mx-auto size-8 text-muted-foreground" aria-hidden="true" /><h2 className="mt-3 font-semibold">Storyboard belum memiliki adegan</h2><p className="mt-1 text-sm text-muted-foreground">Susun naskah atau tambahkan adegan terlebih dahulu.</p></div>
                )}
              </div>
            </section>
          ) : null}

          {activeStage === "editor" ? (
            <section className="studio-enter grid gap-8 xl:grid-cols-[minmax(0,1fr)_340px]">
              <div className="min-w-0 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                  <div><p className="text-xs text-muted-foreground">Pratinjau adegan</p><h2 className="mt-1 font-semibold">{activeScene?.title ?? "Belum ada adegan"}</h2></div>
                  <span className="rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">{project.ratio}</span>
                </div>
                <div className={`studio-grid relative mx-auto flex w-full max-w-3xl items-center justify-center overflow-hidden border border-border bg-studio-soft ${RATIO_CLASSES[project.ratio]}`}>
                  {activeScene?.sourcePage ? (
                    <img src={project.sourcePages.find((page) => page.page === activeScene.sourcePage)?.previewDataUrl} alt={`Materi visual halaman ${activeScene.sourcePage}`} className="absolute inset-0 size-full object-contain" />
                  ) : null}
                  <div className="relative z-10 mx-5 max-w-xl text-center">
                    <p className="text-xs font-semibold uppercase text-secondary-foreground">{activeScene ? PEDAGOGY_LABELS[activeScene.pedagogyPhase] : "Pratinjau"}</p>
                    <p className="mt-3 font-display text-2xl font-semibold leading-tight sm:text-4xl">{activeScene?.onScreenText || activeScene?.title || "Tambahkan adegan untuk melihat pratinjau"}</p>
                    {activeScene?.visualDescription ? <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-muted-foreground">{activeScene.visualDescription}</p> : null}
                  </div>
                  {activeScene ? <span className="absolute bottom-3 right-3 rounded-full bg-background/90 px-2.5 py-1 text-[11px] tabular-nums">{formatDuration(activeScene.durationSeconds)}</span> : null}
                </div>
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <div><p className="text-xs text-muted-foreground">Timeline</p><p className="mt-1 text-sm font-medium">{project.scenes.length} adegan · {formatDuration(totalDuration)}</p></div>
                  <Button type="button" variant="outline" onClick={() => changeStage("storyboard")}><ArrowLeft className="size-4" aria-hidden="true" />Storyboard</Button>
                </div>
                <div className="flex gap-2 overflow-x-auto pb-2">
                  {project.scenes.map((scene, index) => (
                    <Button key={scene.id} type="button" variant={selectedSceneIndex === index ? "secondary" : "outline"} aria-pressed={selectedSceneIndex === index} onClick={() => setSelectedSceneIndex(index)} className="h-auto min-w-40 max-w-56 shrink-0 justify-start gap-2 px-3 py-3 text-left">
                      <span className="font-mono text-xs text-muted-foreground">{String(scene.number).padStart(2, "0")}</span>
                      <span className="min-w-0 flex-1"><span className="block truncate text-xs font-medium">{scene.title}</span><span className="mt-1 block text-[10px] text-muted-foreground">{formatDuration(scene.durationSeconds)}</span></span>
                    </Button>
                  ))}
                  <Button type="button" variant="ghost" onClick={addScene} className="shrink-0"><Plus className="size-4" aria-hidden="true" />Tambah adegan</Button>
                </div>
                {activeScene ? <div className="border-t border-border pt-4"><Label htmlFor="editor-narration">Narasi adegan terpilih</Label><Textarea id="editor-narration" value={activeScene.narration} onChange={(event) => updateScene(activeScene.id, { narration: event.target.value })} rows={3} className="mt-2 resize-y" /></div> : null}
              </div>

              <aside className="space-y-5 border-t border-border pt-5 xl:border-l xl:border-t-0 xl:pl-7 xl:pt-0">
                <div>
                  <div className="flex items-center gap-2"><AudioLines className="size-4 text-primary" aria-hidden="true" /><h2 className="font-semibold">Studio suara</h2></div>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Rancang karakter narator, lalu rekam atau unggah narasi untuk proyek ini.</p>
                </div>
                <div className="grid grid-cols-3 gap-1 border-b border-border pb-4">
                  {VOICE_MODES.map((mode) => (
                    <Button key={mode.id} type="button" variant={project.voiceMode === mode.id ? "secondary" : "ghost"} aria-pressed={project.voiceMode === mode.id} onClick={() => updateProject({ voiceMode: mode.id })} className="px-2 text-xs">{mode.label}</Button>
                  ))}
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">{VOICE_MODES.find((mode) => mode.id === project.voiceMode)?.detail}</p>
                <div>
                  <Label htmlFor="voice-description">Karakter suara</Label>
                  <Textarea id="voice-description" value={project.voiceDescription} onChange={(event) => updateProject({ voiceDescription: event.target.value })} maxLength={800} rows={3} className="mt-2 resize-y" placeholder="Contoh: hangat, jelas, dan penuh energi." />
                </div>
                <div className="border-y border-border py-4">
                  <div className="flex items-start gap-3">
                    <WandSparkles className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-medium">Pemrosesan suara AI belum terhubung</p>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Kode model VoiceStudio sudah disertakan; kloning, desain, dan pengeditan suara otomatis menunggu layanan GPU terpisah.</p>
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <input ref={audioInputRef} type="file" accept="audio/*" onChange={(event) => void handleAudioSelected(event)} className="sr-only" aria-label="Pilih berkas audio" />
                  <Button type="button" variant="outline" disabled={uploadingNarration} onClick={() => audioInputRef.current?.click()} className="w-full justify-start">
                    {uploadingNarration ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Upload className="size-4" aria-hidden="true" />}
                    {uploadingNarration ? "Menyimpan rekaman…" : "Unggah audio"}
                  </Button>
                  <Button type="button" variant={recording ? "destructive" : "outline"} disabled={uploadingNarration} onClick={() => void toggleRecording()} className="w-full justify-start">
                    {recording ? <X className="size-4" aria-hidden="true" /> : <Mic className="size-4" aria-hidden="true" />}
                    {recording ? "Hentikan rekaman" : "Rekam dari mikrofon"}
                  </Button>
                  <p className="text-xs leading-relaxed text-muted-foreground">Berkas audio maksimal 25 MB. Rekaman dapat diputar dan disimpan bersama proyek.</p>
                </div>
                {narrationUrl ? (
                  <div className="border-t border-border pt-4">
                    <div className="mb-2 flex items-center gap-2"><Headphones className="size-4 text-secondary-foreground" aria-hidden="true" /><p className="truncate text-sm font-medium">{project.narrationLabel || "Narasi proyek"}</p></div>
                    <audio controls src={narrationUrl} className="w-full" aria-label="Putar narasi proyek" />
                    {project.narrationDurationSeconds ? <p className="mt-1 text-xs text-muted-foreground">{formatDuration(project.narrationDurationSeconds)}</p> : null}
                  </div>
                ) : null}
              </aside>
            </section>
          ) : null}

          {activeStage === "export" ? (
            <section className="studio-enter grid gap-9 xl:grid-cols-[minmax(0,1fr)_350px]">
              <div className="space-y-6">
                <div className="border-b border-border pb-5">
                  <p className="text-xs font-semibold uppercase text-primary">Ringkasan proyek</p>
                  <h2 className="mt-2 font-display text-2xl font-semibold">{project.title}</h2>
                  <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{project.logline || project.idea || "Tambahkan ide dan naskah untuk melengkapi ringkasan."}</p>
                </div>
                <div className="grid gap-5 sm:grid-cols-3">
                  <div className="border-b border-border pb-4"><p className="text-xs text-muted-foreground">Mata pelajaran</p><p className="mt-1 font-medium">{subjectPreset?.label || "Umum"}</p></div>
                  <div className="border-b border-border pb-4"><p className="text-xs text-muted-foreground">Durasi storyboard</p><p className="mt-1 font-medium">{formatDuration(totalDuration)}</p></div>
                  <div className="border-b border-border pb-4"><p className="text-xs text-muted-foreground">Jumlah adegan</p><p className="mt-1 font-medium">{project.scenes.length} adegan</p></div>
                </div>
                <div className="space-y-4 border-t border-border pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div><div className="flex items-center gap-2"><FileText className="size-4 text-primary" aria-hidden="true" /><h3 className="font-semibold">Naskah lengkap</h3></div><p className="mt-1 text-sm text-muted-foreground">Tujuan belajar, narasi, teks layar, dan deskripsi visual.</p></div>
                    <Button type="button" onClick={() => void exportPdf("script")}><Download className="size-4" aria-hidden="true" />Unduh PDF</Button>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                    <div><div className="flex items-center gap-2"><PanelsTopLeft className="size-4 text-secondary-foreground" aria-hidden="true" /><h3 className="font-semibold">Storyboard 2 × 2</h3></div><p className="mt-1 text-sm text-muted-foreground">Maksimal empat adegan pada setiap halaman PDF.</p></div>
                    <Button type="button" variant="outline" onClick={() => void exportPdf("storyboard")}><Download className="size-4" aria-hidden="true" />Unduh PDF</Button>
                  </div>
                </div>
              </div>
              <aside className="space-y-5 border-t border-border pt-5 xl:border-l xl:border-t-0 xl:pl-7 xl:pt-0">
                <div className="flex items-start gap-3">
                  <Video className="mt-0.5 size-5 shrink-0 text-secondary-foreground" aria-hidden="true" />
                  <div><h3 className="font-semibold">Studio Video</h3><p className="mt-1 text-sm leading-relaxed text-muted-foreground">Pratinjau animasi edukasi, gabungkan narasi, lalu unduh hasil WebM.</p></div>
                </div>
                <Button type="button" onClick={() => changeStage("video")} className="w-full"><Video className="size-4" aria-hidden="true" />Buka Studio Video</Button>
                <p className="text-xs leading-relaxed text-muted-foreground">MP4 dan pembuatan video AI belum tersedia.</p>
                <div className="border-y border-border py-4">
                  <p className="text-sm font-medium">Periksa sebelum mengunduh</p>
                  <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                    <li className="flex items-center gap-2"><Check className="size-4 text-secondary-foreground" aria-hidden="true" />Urutan adegan sudah ditinjau</li>
                    <li className="flex items-center gap-2"><Check className="size-4 text-secondary-foreground" aria-hidden="true" />Storyboard dibagi empat panel per halaman</li>
                    <li className="flex items-center gap-2"><AudioLines className="size-4 text-secondary-foreground" aria-hidden="true" />{project.narrationLabel ? "Narasi proyek tersedia" : "Narasi belum ditambahkan"}</li>
                  </ul>
                </div>
                <Button type="button" variant="ghost" onClick={() => changeStage("editor")}><ArrowLeft className="size-4" aria-hidden="true" />Kembali ke editor</Button>
              </aside>
            </section>
          ) : null}

          {activeStage === "video" ? (
            <VideoStudio
              project={project}
              selectedSceneIndex={selectedSceneIndex}
              userId={user?.id ?? null}
              narrationUrl={narrationUrl}
              onSelectScene={setSelectedSceneIndex}
              onUpdateProject={updateProject}
              onRequestSignIn={() => {
                setAuthPanelOpen(true);
                setAuthNotice("Masuk untuk mengunggah video privat bersama proyek Anda.");
              }}
              onBackToEditor={() => changeStage("editor")}
            />
          ) : null}

          <footer className="mt-14 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted-foreground">
            <span>{project.isDemo ? "Contoh materi · perubahan ini belum disimpan" : user ? saveLabel : "Masuk untuk menyimpan perubahan"}</span>
            <span className="inline-flex items-center gap-1.5"><FileAudio className="size-3.5" aria-hidden="true" />Narasi dapat direkam atau diunggah</span>
          </footer>
        </main>
      </div>
    </div>
  );
}