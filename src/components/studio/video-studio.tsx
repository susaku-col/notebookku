import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import type { Mesh } from "three";
import type { StudioProject, StudioScene, StudioVideoClip } from "@/lib/studio-types";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import { getStudioVideoUrl, removeStudioVideo, uploadStudioVideo } from "@/lib/studio-cloud";
import { isAllowedStudioUpload, MAX_STUDIO_VIDEO_UPLOAD_BYTES } from "@/lib/studio-upload";
import {
  getSceneAtTime,
  getVideoCanvasSize,
  getVideoTimelineDuration,
  safeVideoFileName,
  VIDEO_FRAME_RATE,
} from "@/lib/video-studio-utils";
import { ArrowLeft, ArrowRight, Download, Film, LoaderCircle, Pause, Play, Trash2, Upload, Volume2, X } from "lucide-react";
import { toast } from "sonner";

type ThreeRuntime = {
  canvas: HTMLCanvasElement;
  resize: (width: number, height: number) => void;
  draw: (seconds: number, style: StudioScene["animationStyle"], subjectKey: string) => void;
  dispose: () => void;
};

type VideoStudioProps = {
  project: StudioProject;
  selectedSceneIndex: number;
  userId: string | null;
  narrationUrl: string | null;
  onSelectScene: (index: number) => void;
  onUpdateProject: (changes: Partial<StudioProject>, forcedId?: string) => void;
  onRequestSignIn: () => void;
  onBackToEditor: () => void;
};

const RATIO_CLASSES: Record<StudioProject["ratio"], string> = {
  "16:9": "aspect-video",
  "9:16": "aspect-[9/16] mx-auto max-w-sm",
  "1:1": "aspect-square mx-auto max-w-2xl",
};
const MAX_VIDEO_UPLOAD_MB = Math.round(MAX_STUDIO_VIDEO_UPLOAD_BYTES / (1024 * 1024));

function readColorToken(name: string): string {
  const theme = document.documentElement.classList.contains("dark") ? "dark" : "light";
  const cacheKey = `${theme}:${name}`;
  const cached = colorTokenCache.get(cacheKey);
  if (cached) return cached;
  const probe = document.createElement("canvas").getContext("2d");
  const bodyColor = getComputedStyle(document.body).color;
  if (!probe) return bodyColor;
  probe.fillStyle = bodyColor;
  const token = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  if (token) probe.fillStyle = token;
  colorTokenCache.set(cacheKey, probe.fillStyle);
  return probe.fillStyle;
}

const colorTokenCache = new Map<string, string>();

async function createThreeRuntime(width: number, height: number): Promise<ThreeRuntime> {
  const THREE = await import("three");
  const canvas = document.createElement("canvas");
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setClearColor(0, 0);
  renderer.setSize(width, height, false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
  camera.position.set(0, 0, 7.5);
  scene.add(new THREE.AmbientLight(new THREE.Color(readColorToken("--foreground")), 1.8));
  const keyLight = new THREE.DirectionalLight(new THREE.Color(readColorToken("--primary")), 3.2);
  keyLight.position.set(-3, 5, 6);
  scene.add(keyLight);

  const material = (token: string, roughness: number, metalness: number) =>
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(readColorToken(token)),
      roughness,
      metalness,
    });

  const group = new THREE.Group();
  scene.add(group);
  const nucleusMaterial = material("--primary", 0.3, 0.1);
  const electronMaterial = material("--chart-2", 0.24, 0.28);
  const orbitMaterial = new THREE.MeshBasicMaterial({
    color: new THREE.Color(readColorToken("--chart-4")),
    transparent: true,
    opacity: 0.42,
  });
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.68, 36, 28), nucleusMaterial);
  group.add(core);

  const orbits: Mesh[] = [];
  const electrons: Mesh[] = [];
  for (let index = 0; index < 3; index += 1) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.018, 8, 84), orbitMaterial.clone());
    ring.rotation.set(index * 0.74, index * 0.88, index * 0.55);
    group.add(ring);
    orbits.push(ring);

    const electron = new THREE.Mesh(new THREE.SphereGeometry(0.14, 18, 14), electronMaterial.clone());
    group.add(electron);
    electrons.push(electron);
  }

  const satellites = [
    new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 16), material("--chart-3", 0.36, 0.08)),
    new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 16), material("--accent", 0.32, 0.12)),
  ];
  satellites[0]?.position.set(-2.2, -0.5, -0.8);
  satellites[1]?.position.set(2.2, 0.5, -0.4);
  satellites.forEach((satellite) => group.add(satellite));

  return {
    canvas,
    resize(nextWidth, nextHeight) {
      if (canvas.width === nextWidth && canvas.height === nextHeight) return;
      renderer.setSize(nextWidth, nextHeight, false);
      camera.aspect = nextWidth / nextHeight;
      camera.updateProjectionMatrix();
    },
    draw(seconds, style, subjectKey) {
      group.visible = style !== "2d";
      group.rotation.y = seconds * 0.34;
      group.rotation.x = Math.sin(seconds * 0.55) * 0.16;
      group.rotation.z = Math.cos(seconds * 0.32) * 0.08;
      const biological = subjectKey === "biology";
      const geometryOnly = subjectKey === "mathematics" || subjectKey === "technology";
      core.scale.setScalar(biological ? 1.28 : geometryOnly ? 0.78 : 1);
      orbits.forEach((ring) => {
        ring.visible = !biological;
      });
      electrons.forEach((electron, index) => {
        electron.visible = !biological;
        const phase = seconds * (0.8 + index * 0.16) + index * 2.1;
        const tilt = index * 0.74;
        electron.position.set(
          Math.cos(phase) * 1.7,
          Math.sin(phase) * Math.sin(tilt) * 1.7,
          Math.sin(phase) * Math.cos(tilt) * 1.7,
        );
      });
      satellites.forEach((satellite, index) => {
        satellite.rotation.y = seconds * (index ? -0.24 : 0.2);
        satellite.position.y = (index ? 0.5 : -0.5) + Math.sin(seconds + index) * 0.14;
      });
      renderer.render(scene, camera);
    },
    dispose() {
      group.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        object.geometry.dispose();
        if (Array.isArray(object.material)) object.material.forEach((item) => item.dispose());
        else object.material.dispose();
      });
      renderer.dispose();
    },
  };
}

function coverVideoFrame(context: CanvasRenderingContext2D, video: HTMLVideoElement, width: number, height: number) {
  if (!video.videoWidth || !video.videoHeight || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
  const scale = Math.max(width / video.videoWidth, height / video.videoHeight);
  const drawWidth = video.videoWidth * scale;
  const drawHeight = video.videoHeight * scale;
  context.drawImage(video, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
}

function drawFlatDiagram(context: CanvasRenderingContext2D, width: number, height: number, seconds: number, subjectKey: string) {
  const primary = readColorToken("--primary");
  const secondary = readColorToken("--secondary-foreground");
  const accent = readColorToken("--chart-3");
  const border = readColorToken("--border");
  const centerX = width * 0.5;
  const centerY = height * 0.48;
  const radius = Math.min(width, height) * 0.17;

  if (subjectKey === "mathematics") {
    context.save();
    context.strokeStyle = border;
    context.lineWidth = Math.max(2, width * 0.003);
    context.beginPath();
    context.moveTo(width * 0.2, height * 0.58);
    context.lineTo(width * 0.8, height * 0.58);
    context.moveTo(width * 0.5, height * 0.25);
    context.lineTo(width * 0.5, height * 0.78);
    context.stroke();
    context.strokeStyle = primary;
    context.lineWidth = Math.max(4, width * 0.006);
    context.beginPath();
    for (let step = 0; step <= 60; step += 1) {
      const x = width * 0.22 + (width * 0.56 * step) / 60;
      const y = height * 0.52 - Math.sin(step / 8 + seconds) * height * 0.14;
      if (step === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.stroke();
    context.restore();
    return;
  }

  if (subjectKey === "technology") {
    const nodes: Array<[number, number]> = [
      [0.26, 0.42], [0.5, 0.32], [0.73, 0.45], [0.38, 0.68], [0.64, 0.7],
    ];
    const links: Array<[number, number]> = [[0, 1], [1, 2], [0, 3], [3, 4], [4, 2], [1, 4]];
    context.save();
    context.strokeStyle = secondary;
    context.lineWidth = Math.max(2, width * 0.003);
    links.forEach(([from, to]) => {
      const first = nodes[from];
      const second = nodes[to];
      if (!first || !second) return;
      context.beginPath();
      context.moveTo(width * first[0], height * first[1]);
      context.lineTo(width * second[0], height * second[1]);
      context.stroke();
    });
    nodes.forEach(([x, y], index) => {
      context.fillStyle = index % 2 ? accent : primary;
      context.beginPath();
      context.arc(width * x, height * y + Math.sin(seconds * 1.4 + index) * height * 0.012, radius * 0.2, 0, Math.PI * 2);
      context.fill();
    });
    context.restore();
    return;
  }

  if (subjectKey === "biology") {
    context.save();
    context.strokeStyle = secondary;
    context.lineWidth = Math.max(3, width * 0.004);
    context.beginPath();
    context.ellipse(centerX, centerY, radius * 1.8, radius * 1.25, 0, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = primary;
    context.beginPath();
    context.arc(centerX, centerY, radius * 0.48, 0, Math.PI * 2);
    context.fill();
    for (let index = 0; index < 5; index += 1) {
      const angle = seconds * 0.1 + (index * Math.PI * 2) / 5;
      context.fillStyle = index % 2 ? accent : secondary;
      context.beginPath();
      context.arc(centerX + Math.cos(angle) * radius * 1.2, centerY + Math.sin(angle) * radius * 0.78, radius * 0.16, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
    return;
  }

  context.save();
  context.globalAlpha = 0.42;
  context.strokeStyle = border;
  context.lineWidth = Math.max(1, width * 0.0015);
  for (let index = 1; index <= 5; index += 1) {
    const y = (height / 6) * index;
    context.beginPath();
    context.moveTo(width * 0.08, y);
    context.lineTo(width * 0.92, y);
    context.stroke();
  }
  context.restore();

  context.save();
  context.strokeStyle = secondary;
  context.lineWidth = Math.max(2, width * 0.003);
  context.beginPath();
  context.ellipse(centerX, centerY, radius * 1.55, radius * 0.58, seconds * 0.12, 0, Math.PI * 2);
  context.stroke();
  context.beginPath();
  context.ellipse(centerX, centerY, radius * 0.72, radius * 1.7, -seconds * 0.08, 0, Math.PI * 2);
  context.stroke();
  context.fillStyle = primary;
  context.beginPath();
  context.arc(centerX, centerY, radius * 0.5, 0, Math.PI * 2);
  context.fill();

  const orbit = seconds * 1.35;
  context.fillStyle = accent;
  context.beginPath();
  context.arc(centerX + Math.cos(orbit) * radius * 1.55, centerY + Math.sin(orbit) * radius * 0.58, radius * 0.12, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = secondary;
  context.beginPath();
  context.arc(centerX + Math.cos(-orbit * 0.8) * radius * 0.72, centerY + Math.sin(-orbit * 0.8) * radius * 1.7, radius * 0.1, 0, Math.PI * 2);
  context.fill();

  context.strokeStyle = accent;
  context.lineWidth = Math.max(3, width * 0.004);
  context.beginPath();
  context.moveTo(width * 0.22, centerY + radius * 2.1);
  context.lineTo(width * 0.38, centerY + radius * 2.1);
  context.lineTo(width * 0.43, centerY + radius * 1.9);
  context.stroke();
  context.restore();
}

function wrapText(context: CanvasRenderingContext2D, value: string, width: number, maxLines: number): string[] {
  const words = value.trim().split(/\s+/u).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && context.measureText(candidate).width > width) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const visible = lines.slice(0, maxLines);
  const last = visible[maxLines - 1] ?? "";
  visible[maxLines - 1] = `${last.replace(/[.…]+$/u, "")}…`;
  return visible;
}

function drawOutlinedText(
  context: CanvasRenderingContext2D,
  value: string,
  y: number,
  fontSize: number,
  maxWidth: number,
  colors: { foreground: string; background: string; primary: string },
  maxLines: number,
  isMain = false,
) {
  if (!value.trim()) return;
  const fontFamily = getComputedStyle(document.body).fontFamily;
  context.save();
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineJoin = "round";
  context.font = `${isMain ? 700 : 600} ${fontSize}px ${fontFamily}`;
  const lines = wrapText(context, value, maxWidth, maxLines);
  const lineHeight = fontSize * 1.16;
  const startY = y - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, index) => {
    const lineY = startY + index * lineHeight;
    context.strokeStyle = colors.background;
    context.lineWidth = Math.max(3, fontSize * 0.16);
    context.strokeText(line, 0, lineY, maxWidth);
    context.fillStyle = isMain ? colors.primary : colors.foreground;
    context.shadowColor = colors.background;
    context.shadowBlur = fontSize * 0.35;
    context.fillText(line, 0, lineY, maxWidth);
  });
  context.restore();
}

function drawVideoFrame(
  canvas: HTMLCanvasElement,
  scene: StudioScene,
  seconds: number,
  subjectKey: string,
  runtime: ThreeRuntime | null,
  media: HTMLVideoElement | null,
) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const { width, height } = canvas;
  const colors = {
    background: readColorToken("--studio-soft"),
    foreground: readColorToken("--foreground"),
    primary: readColorToken("--primary"),
    secondary: readColorToken("--secondary"),
  };
  context.fillStyle = colors.background;
  context.fillRect(0, 0, width, height);

  if (media) coverVideoFrame(context, media, width, height);
  else if (scene.animationStyle !== "3d" || !runtime) drawFlatDiagram(context, width, height, seconds, subjectKey);

  if (runtime) {
    runtime.resize(width, height);
    if (scene.animationStyle !== "2d") {
      runtime.draw(seconds, scene.animationStyle, subjectKey);
      context.drawImage(runtime.canvas, 0, 0, width, height);
    }
  }

  context.save();
  context.translate(width / 2, 0);
  drawOutlinedText(context, scene.title, height * 0.12, height * 0.045, width * 0.82, colors, 2);
  drawOutlinedText(
    context,
    scene.onScreenText || scene.visualDescription || scene.title,
    height * 0.72,
    height * 0.072,
    width * 0.84,
    colors,
    2,
    true,
  );
  drawOutlinedText(context, scene.narration, height * 0.89, height * 0.032, width * 0.8, colors, 2);
  context.restore();
}

function measureVideoDuration(file: File, fallbackDurationSeconds: number): Promise<number> {
  const source = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.preload = "metadata";
  return new Promise((resolve, reject) => {
    video.onloadedmetadata = () => {
      const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : fallbackDurationSeconds;
      URL.revokeObjectURL(source);
      resolve(duration);
    };
    video.onerror = () => {
      URL.revokeObjectURL(source);
      reject(new Error("Durasi video belum dapat dibaca."));
    };
    video.src = source;
  });
}

function waitForVideoReady(video: HTMLVideoElement, url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const onReady = () => {
      video.removeEventListener("loadeddata", onReady);
      video.removeEventListener("error", onError);
      resolve();
    };
    const onError = () => {
      video.removeEventListener("loadeddata", onReady);
      video.removeEventListener("error", onError);
      reject(new Error("Salah satu video adegan belum dapat dibuka."));
    };
    video.addEventListener("loadeddata", onReady, { once: true });
    video.addEventListener("error", onError, { once: true });
    video.crossOrigin = "anonymous";
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.src = url;
    video.load();
    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) onReady();
  });
}

function waitForAudioMetadata(audio: HTMLAudioElement): Promise<void> {
  return new Promise((resolve, reject) => {
    const onReady = () => {
      audio.removeEventListener("loadedmetadata", onReady);
      audio.removeEventListener("error", onError);
      resolve();
    };
    const onError = () => {
      audio.removeEventListener("loadedmetadata", onReady);
      audio.removeEventListener("error", onError);
      reject(new Error("Narasi proyek belum dapat dibuka untuk ekspor."));
    };
    audio.addEventListener("loadedmetadata", onReady, { once: true });
    audio.addEventListener("error", onError, { once: true });
    audio.preload = "auto";
    audio.crossOrigin = "anonymous";
    audio.load();
    if (audio.readyState >= HTMLMediaElement.HAVE_METADATA) onReady();
  });
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

function formatClock(seconds: number): string {
  const totalSeconds = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(totalSeconds / 60)).padStart(2, "0")}:${String(totalSeconds % 60).padStart(2, "0")}`;
}

export function VideoStudio({
  project,
  selectedSceneIndex,
  userId,
  narrationUrl,
  onSelectScene,
  onUpdateProject,
  onRequestSignIn,
  onBackToEditor,
}: VideoStudioProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const runtimeRef = useRef<ThreeRuntime | null>(null);
  const projectRef = useRef(project);
  const urlsRef = useRef<Record<string, string>>({});
  const playingRef = useRef(false);
  const playheadRef = useRef(0);
  const exportingRef = useRef(false);
  const cancelExportRef = useRef(false);
  const onSelectSceneRef = useRef(onSelectScene);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const lastSceneIndexRef = useRef(-1);
  const [videoUrls, setVideoUrls] = useState<Record<string, string>>({});
  const [playhead, setPlayhead] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportMessage, setExportMessage] = useState("");
  const [threeReady, setThreeReady] = useState(false);

  projectRef.current = project;
  urlsRef.current = videoUrls;
  playingRef.current = isPlaying;
  onSelectSceneRef.current = onSelectScene;

  const totalDuration = getVideoTimelineDuration(project.scenes, project.narrationDurationSeconds);
  const selectedScene = project.scenes[selectedSceneIndex] ?? null;
  const selectedClip = selectedScene
    ? project.videoClips.find((clip) => clip.sceneId === selectedScene.id) ?? null
    : null;
  const previewPosition = getSceneAtTime(project.scenes, playhead);
  const formatLabel = project.ratio;
  const clipCount = project.videoClips.length;
  const uploadPathKey = useMemo(
    () => project.videoClips.map((clip) => `${clip.id}:${clip.path}`).join("|"),
    [project.videoClips],
  );

  useEffect(() => {
    let active = true;
    const widthHeight = getVideoCanvasSize(project.ratio);
    void createThreeRuntime(widthHeight.width, widthHeight.height)
      .then((runtime) => {
        if (!active) {
          runtime.dispose();
          return;
        }
        runtimeRef.current = runtime;
        setThreeReady(true);
      })
      .catch(() => {
        if (active) setThreeReady(false);
      });
    return () => {
      active = false;
      runtimeRef.current?.dispose();
      runtimeRef.current = null;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const nextUrls: Record<string, string> = {};
    void Promise.all(project.videoClips.map(async (clip) => [clip.path, await getStudioVideoUrl(clip.path)] as const))
      .then((entries) => {
        if (!active) return;
        entries.forEach(([path, url]) => {
          nextUrls[path] = url;
        });
        setVideoUrls(nextUrls);
      })
      .catch(() => {
        if (active) toast.error("Sebagian video proyek belum dapat dibuka.");
      });
    return () => {
      active = false;
    };
  }, [project.id, uploadPathKey]);

  useEffect(() => {
    if (playingRef.current) return;
    let start = 0;
    for (let index = 0; index < selectedSceneIndex; index += 1) {
      start += project.scenes[index]?.durationSeconds ?? 0;
    }
    playheadRef.current = start;
    setPlayhead(start);
  }, [selectedSceneIndex, project.scenes]);

  useEffect(() => {
    let frame = 0;
    let lastFrameTime = performance.now();
    let lastUiUpdate = 0;
    const render = (now: number) => {
      const currentProject = projectRef.current;
      const canvas = canvasRef.current;
      if (canvas && !exportingRef.current) {
        const dimensions = getVideoCanvasSize(currentProject.ratio);
        if (canvas.width !== dimensions.width || canvas.height !== dimensions.height) {
          canvas.width = dimensions.width;
          canvas.height = dimensions.height;
        }

        if (playingRef.current) {
          const elapsed = Math.min(0.12, Math.max(0, (now - lastFrameTime) / 1000));
          const nextTime = playheadRef.current + elapsed;
          if (nextTime >= totalDuration) {
            playheadRef.current = totalDuration;
            playingRef.current = false;
            setIsPlaying(false);
            audioRef.current?.pause();
            previewVideoRef.current?.pause();
          } else {
            playheadRef.current = nextTime;
            if (now - lastUiUpdate > 90) {
              setPlayhead(nextTime);
              lastUiUpdate = now;
            }
          }
        }

        const position = getSceneAtTime(currentProject.scenes, playheadRef.current);
        if (position) {
          if (position.index !== lastSceneIndexRef.current) {
            lastSceneIndexRef.current = position.index;
            onSelectSceneRef.current(position.index);
          }
          const videoClip = currentProject.videoClips.find((clip) => clip.sceneId === position.scene.id);
          const signedUrl = videoClip ? urlsRef.current[videoClip.path] : undefined;
          const video = signedUrl && previewVideoRef.current?.currentSrc === signedUrl ? previewVideoRef.current : null;
          drawVideoFrame(canvas, position.scene, position.localSeconds, currentProject.subjectKey, runtimeRef.current, video);
        } else {
          const context = canvas.getContext("2d");
          if (context) {
            context.fillStyle = readColorToken("--studio-soft");
            context.fillRect(0, 0, canvas.width, canvas.height);
          }
        }
      }
      lastFrameTime = now;
      frame = requestAnimationFrame(render);
    };
    frame = requestAnimationFrame(render);
    return () => cancelAnimationFrame(frame);
  }, [totalDuration]);

  const previewScene = project.scenes[previewPosition?.index ?? selectedSceneIndex] ?? null;
  const previewClip = previewScene
    ? project.videoClips.find((clip) => clip.sceneId === previewScene.id) ?? null
    : null;
  const previewUrl = previewClip ? videoUrls[previewClip.path] : undefined;

  useEffect(() => {
    const video = previewVideoRef.current;
    if (!video) return;
    video.pause();
    if (!previewUrl) {
      video.removeAttribute("src");
      video.load();
      return;
    }
    video.crossOrigin = "anonymous";
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.src = previewUrl;
    video.load();
    const start = () => {
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      if (duration > 0) video.currentTime = playheadRef.current % duration;
      if (playingRef.current) void video.play().catch(() => undefined);
    };
    video.addEventListener("loadedmetadata", start, { once: true });
    return () => video.removeEventListener("loadedmetadata", start);
  }, [previewUrl, previewClip?.id]);

  useEffect(() => {
    const video = previewVideoRef.current;
    if (!video || !previewUrl) return;
    if (isPlaying) void video.play().catch(() => undefined);
    else video.pause();
  }, [isPlaying, previewUrl]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !narrationUrl) return;
    if (isPlaying) void audio.play().catch(() => undefined);
    else audio.pause();
  }, [isPlaying, narrationUrl]);

  useEffect(() => () => {
    previewVideoRef.current?.pause();
    audioRef.current?.pause();
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }, []);

  const selectScene = useCallback((index: number) => {
    let start = 0;
    for (let cursor = 0; cursor < index; cursor += 1) start += project.scenes[cursor]?.durationSeconds ?? 0;
    playheadRef.current = start;
    setPlayhead(start);
    onSelectScene(index);
  }, [onSelectScene, project.scenes]);

  function seekTimeline(value: number[]) {
    const nextTime = value[0] ?? 0;
    playheadRef.current = nextTime;
    setPlayhead(nextTime);
    if (audioRef.current && narrationUrl) audioRef.current.currentTime = Math.min(nextTime, audioRef.current.duration || nextTime);
    const position = getSceneAtTime(project.scenes, nextTime);
    if (position) onSelectScene(position.index);
  }

  async function togglePlayback() {
    if (!project.scenes.length) return;
    if (isPlaying) {
      playingRef.current = false;
      setIsPlaying(false);
      audioRef.current?.pause();
      previewVideoRef.current?.pause();
      return;
    }
    const startAt = playheadRef.current >= totalDuration ? 0 : playheadRef.current;
    playheadRef.current = startAt;
    setPlayhead(startAt);
    if (audioRef.current && narrationUrl) {
      audioRef.current.currentTime = Math.min(startAt, audioRef.current.duration || startAt);
      await audioRef.current.play().catch(() => undefined);
    }
    playingRef.current = true;
    setIsPlaying(true);
  }

  function updateAnimationStyle(style: StudioScene["animationStyle"]) {
    if (!selectedScene) return;
    const scenes = project.scenes.map((scene) =>
      scene.id === selectedScene.id ? { ...scene, animationStyle: style } : scene,
    );
    onUpdateProject({ scenes });
  }

  async function handleVideoSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !selectedScene) return;
    if (!userId) {
      onRequestSignIn();
      return;
    }
    if (!isAllowedStudioUpload("video", file.type, file.size)) {
      toast.error(`Pilih MP4, WebM, atau MOV berukuran maksimal ${MAX_VIDEO_UPLOAD_MB} MB.`);
      return;
    }

    setUploading(true);
    let savedPath: string | null = null;
    try {
      const durationSeconds = await measureVideoDuration(file, selectedScene.durationSeconds);
      if (durationSeconds <= 0) throw new Error("Durasi video belum dapat dibaca.");
      const projectId = project.isDemo ? crypto.randomUUID() : project.id;
      const uploadedPath = await uploadStudioVideo(userId, projectId, file);
      savedPath = uploadedPath;
      const signedUrl = await getStudioVideoUrl(uploadedPath);
      const replacement: StudioVideoClip = {
        id: crypto.randomUUID(),
        sceneId: selectedScene.id,
        path: uploadedPath,
        fileName: file.name,
        durationSeconds,
      };
      const previous = project.videoClips.find((clip) => clip.sceneId === selectedScene.id);
      const videoClips = [...project.videoClips.filter((clip) => clip.sceneId !== selectedScene.id), replacement];
      onUpdateProject({ videoClips }, project.isDemo ? projectId : undefined);
      setVideoUrls((current) => ({ ...current, [uploadedPath]: signedUrl }));
      if (previous) {
        try {
          await removeStudioVideo(previous.path);
        } catch {
          toast.warning("Video baru tersimpan, tetapi berkas video lama belum dapat dibersihkan.");
        }
      }
      toast.success(`Video untuk adegan ${selectedScene.number} siap diputar.`);
    } catch (error) {
      if (savedPath) await removeStudioVideo(savedPath).catch(() => undefined);
      toast.error(error instanceof Error ? error.message : "Video belum berhasil disimpan.");
    } finally {
      setUploading(false);
    }
  }

  async function removeSelectedVideo() {
    if (!selectedClip) return;
    const nextClips = project.videoClips.filter((clip) => clip.id !== selectedClip.id);
    onUpdateProject({ videoClips: nextClips });
    setVideoUrls((current) => {
      const next = { ...current };
      delete next[selectedClip.path];
      return next;
    });
    try {
      await removeStudioVideo(selectedClip.path);
      toast.success("Video adegan dihapus.");
    } catch {
      toast.warning("Video dihapus dari proyek, tetapi berkasnya belum dapat dibersihkan.");
    }
  }

  function cancelExport() {
    cancelExportRef.current = true;
    setExportMessage("Membatalkan ekspor…");
  }

  async function exportWebm() {
    const canvas = canvasRef.current;
    if (!canvas || !project.scenes.length) return;
    if (!narrationUrl) {
      toast.error("Tambahkan narasi di Editor sebelum mengunduh video.");
      return;
    }
    if (typeof MediaRecorder === "undefined" || !canvas.captureStream) {
      toast.error("Ekspor video tidak didukung oleh peramban ini.");
      return;
    }

    const mimeType = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"]
      .find((candidate) => MediaRecorder.isTypeSupported(candidate));
    if (!mimeType) {
      toast.error("Peramban ini belum mendukung ekspor WebM.");
      return;
    }

    let audioContext: AudioContext | null = null;
    let exportAudio: HTMLAudioElement | null = null;
    let exportVideo: HTMLVideoElement | null = null;
    let stream: MediaStream | null = null;
    let recorder: MediaRecorder | null = null;
    let chunks: Blob[] = [];
    let recordingDone: Promise<Blob> | null = null;
    let cancelled = false;
    exportingRef.current = true;
    cancelExportRef.current = false;
    setExporting(true);
    setExportProgress(0);
    setExportMessage("Menyiapkan adegan…");
    playingRef.current = false;
    setIsPlaying(false);
    audioRef.current?.pause();
    previewVideoRef.current?.pause();

    try {
      const dimensions = getVideoCanvasSize(project.ratio);
      canvas.width = dimensions.width;
      canvas.height = dimensions.height;
      stream = canvas.captureStream(VIDEO_FRAME_RATE);

      audioContext = new AudioContext();
      const audioDestination = audioContext.createMediaStreamDestination();
      const renderAudio = new Audio();
      exportAudio = renderAudio;
      renderAudio.crossOrigin = "anonymous";
      renderAudio.src = narrationUrl;
      await waitForAudioMetadata(renderAudio);
      const audioSource = audioContext.createMediaElementSource(renderAudio);
      audioSource.connect(audioDestination);
      audioDestination.stream.getAudioTracks().forEach((track) => stream?.addTrack(track));
      await audioContext.resume();

      recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 1_800_000 });
      recorderRef.current = recorder;
      recordingDone = new Promise<Blob>((resolve, reject) => {
        recorder?.addEventListener("dataavailable", (event) => {
          if (event.data.size > 0) chunks.push(event.data);
        });
        recorder?.addEventListener("stop", () => resolve(new Blob(chunks, { type: mimeType })), { once: true });
        recorder?.addEventListener("error", () => reject(new Error("WebM belum berhasil dibuat.")), { once: true });
      });
      recorder.start(1000);
      await renderAudio.play();

      exportVideo = document.createElement("video");
      exportVideo.preload = "auto";
      exportVideo.muted = true;
      exportVideo.loop = true;
      exportVideo.playsInline = true;
      const sceneTotal = project.scenes.reduce((total, scene) => total + scene.durationSeconds, 0);
      const finalDuration = Math.max(sceneTotal, project.narrationDurationSeconds ?? 0);
      let completed = 0;
      let lastProgressUpdate = 0;

      for (let index = 0; index < project.scenes.length; index += 1) {
        if (cancelExportRef.current) {
          cancelled = true;
          break;
        }
        const scene = project.scenes[index];
        if (!scene) continue;
        const isLastScene = index === project.scenes.length - 1;
        const sceneExtra = isLastScene ? Math.max(0, finalDuration - sceneTotal) : 0;
        const duration = scene.durationSeconds + sceneExtra;
        const videoClip = project.videoClips.find((clip) => clip.sceneId === scene.id);
        const mediaUrl = videoClip ? videoUrls[videoClip.path] : undefined;
        if (mediaUrl && exportVideo) {
          setExportMessage(`Memuat adegan ${index + 1} dari ${project.scenes.length}…`);
          await waitForVideoReady(exportVideo, mediaUrl);
          await exportVideo.play().catch(() => undefined);
        }

        setExportMessage(`Merangkai adegan ${index + 1} dari ${project.scenes.length}…`);
        const sceneStartedAt = performance.now();
        let sceneElapsed = 0;
        while (sceneElapsed < duration && !cancelExportRef.current) {
          sceneElapsed = (performance.now() - sceneStartedAt) / 1000;
          drawVideoFrame(canvas, scene, sceneElapsed, project.subjectKey, runtimeRef.current, mediaUrl ? exportVideo : null);
          if (performance.now() - lastProgressUpdate > 120) {
            setExportProgress(Math.min(99, Math.round(((completed + Math.min(sceneElapsed, duration)) / finalDuration) * 100)));
            lastProgressUpdate = performance.now();
          }
          await nextFrame();
        }
        if (cancelExportRef.current) cancelled = true;
        completed += duration;
        exportVideo?.pause();
        if (cancelled) break;
      }

      exportAudio.pause();
      if (recorder.state === "recording") recorder.stop();
      const webm = await recordingDone;
      if (cancelled || cancelExportRef.current) {
        toast.info("Ekspor video dibatalkan.");
      } else if (webm.size > 0) {
        const downloadUrl = URL.createObjectURL(webm);
        const link = document.createElement("a");
        link.href = downloadUrl;
        link.download = `${safeVideoFileName(project.title)}.webm`;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 60_000);
        setExportProgress(100);
        toast.success("Video WebM berhasil diunduh.");
      } else {
        throw new Error("Berkas video kosong. Coba ekspor sekali lagi.");
      }
    } catch (error) {
      if (recorder?.state === "recording") recorder.stop();
      await recordingDone?.catch(() => undefined);
      toast.error(error instanceof Error ? error.message : "Video belum berhasil diekspor.");
    } finally {
      exportAudio?.pause();
      exportVideo?.pause();
      stream?.getTracks().forEach((track) => track.stop());
      await audioContext?.close().catch(() => undefined);
      recorderRef.current = null;
      exportingRef.current = false;
      setExporting(false);
      setExportMessage("");
      cancelExportRef.current = false;
    }
  }

  const progressValue = totalDuration > 0 ? Math.min(100, (playhead / totalDuration) * 100) : 0;
  const activePosition = getSceneAtTime(project.scenes, playhead);
  const selectedStyle = selectedScene?.animationStyle ?? "hybrid";

  return (
    <section className="studio-enter space-y-7">
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase text-primary">Pratinjau video</p>
              <h2 className="mt-1 truncate font-semibold">{activePosition?.scene.title ?? "Adegan belum tersedia"}</h2>
            </div>
            <span className="font-mono text-xs text-muted-foreground">{formatLabel} · {project.scenes.length} adegan</span>
          </div>

          <canvas
            ref={canvasRef}
            width={1280}
            height={720}
            aria-label="Pratinjau animasi edukasi"
            className={`block w-full overflow-hidden bg-studio-ink ${RATIO_CLASSES[project.ratio]}`}
          />

          <div className="flex flex-wrap items-center gap-3 border-b border-border pb-4">
            <Button type="button" size="icon" aria-label={isPlaying ? "Jeda pratinjau" : "Putar pratinjau"} disabled={!project.scenes.length || exporting} onClick={() => void togglePlayback()}>
              {isPlaying ? <Pause className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
            </Button>
            <span className="min-w-20 font-mono text-xs tabular-nums">{formatClock(playhead)} / {formatClock(totalDuration)}</span>
            <Slider
              value={[playhead]}
              min={0}
              max={Math.max(totalDuration, 1)}
              step={0.1}
              aria-label="Posisi video"
              disabled={!project.scenes.length || exporting}
              onValueChange={seekTimeline}
              className="min-w-32 flex-1"
            />
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"><Volume2 className="size-4" aria-hidden="true" />Narasi</span>
          </div>

          {exporting ? (
            <div className="space-y-2 border-b border-border pb-4" role="status" aria-live="polite">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="truncate text-muted-foreground">{exportMessage || "Mengekspor video…"}</span>
                <span className="font-mono tabular-nums">{exportProgress}%</span>
              </div>
              <Progress value={exportProgress} />
              <Button type="button" variant="outline" size="sm" onClick={cancelExport}><X className="size-4" aria-hidden="true" />Batalkan ekspor</Button>
            </div>
          ) : null}

          {!threeReady ? <p className="text-xs text-muted-foreground">Animasi 3D tidak tersedia di peramban ini; adegan tetap ditampilkan dalam 2D.</p> : null}
        </div>

        <aside className="space-y-5 border-t border-border pt-5 xl:border-l xl:border-t-0 xl:pl-7 xl:pt-0">
          {selectedScene ? (
            <>
              <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
                <div className="min-w-0">
                  <p className="font-mono text-xs text-muted-foreground">ADEGAN {String(selectedScene.number).padStart(2, "0")}</p>
                  <h3 className="mt-1 font-display text-xl font-semibold">{selectedScene.title}</h3>
                </div>
                <Film className="size-5 shrink-0 text-primary" aria-hidden="true" />
              </div>

              <div className="space-y-2">
                <p className="text-sm font-semibold">Gaya animasi</p>
                <div className="grid grid-cols-3 gap-1">
                  {([
                    ["2d", "2D"],
                    ["3d", "3D"],
                    ["hybrid", "Hibrida"],
                  ] as const).map(([style, label]) => (
                    <Button
                      key={style}
                      type="button"
                      size="sm"
                      variant={selectedStyle === style ? "secondary" : "outline"}
                      aria-pressed={selectedStyle === style}
                      disabled={exporting}
                      onClick={() => updateAnimationStyle(style)}
                      className="px-2"
                    >
                      {label}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="space-y-3 border-y border-border py-4">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  onChange={(event) => void handleVideoSelected(event)}
                  className="sr-only"
                  aria-label={`Pilih video untuk adegan ${selectedScene.number}`}
                />
                {userId ? (
                  <Button type="button" variant="outline" disabled={uploading || exporting} onClick={() => fileInputRef.current?.click()} className="w-full justify-start">
                    {uploading ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Upload className="size-4" aria-hidden="true" />}
                    {uploading ? "Menyimpan video…" : selectedClip ? "Ganti video adegan" : "Tambahkan video adegan"}
                  </Button>
                ) : (
                  <Button type="button" variant="outline" onClick={onRequestSignIn} className="w-full justify-start">
                    <Upload className="size-4" aria-hidden="true" />Masuk untuk mengunggah video
                  </Button>
                )}
                <p className="text-xs leading-relaxed text-muted-foreground">MP4, WebM, atau MOV · maks. {MAX_VIDEO_UPLOAD_MB} MB</p>
                {selectedClip ? (
                  <div className="flex items-center gap-2 border-t border-border pt-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{selectedClip.fileName}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{formatClock(selectedClip.durationSeconds)} · video pribadi</p>
                    </div>
                    <Button type="button" variant="ghost" size="icon" aria-label="Hapus video adegan" title="Hapus video adegan" disabled={exporting} onClick={() => void removeSelectedVideo()}>
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">Animasi {selectedScene.animationStyle === "hybrid" ? "2D + 3D" : selectedScene.animationStyle.toUpperCase()} dibuat dari storyboard.</p>
                )}
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Volume2 className="size-4 text-secondary-foreground" aria-hidden="true" />
                  <h3 className="text-sm font-semibold">Narasi</h3>
                </div>
                {narrationUrl ? (
                  <audio ref={audioRef} controls src={narrationUrl} className="w-full" aria-label="Putar narasi proyek" />
                ) : (
                  <div className="space-y-3 border-t border-border pt-3">
                    <p className="text-sm leading-relaxed text-muted-foreground">Belum ada rekaman narasi untuk video ini.</p>
                    <Button type="button" variant="outline" onClick={onBackToEditor} className="w-full justify-start"><ArrowLeft className="size-4" aria-hidden="true" />Kembali ke Editor</Button>
                  </div>
                )}
              </div>

              <div className="space-y-3 border-t border-border pt-4">
                <Button type="button" onClick={() => void exportWebm()} disabled={!narrationUrl || !project.scenes.length || exporting || uploading} className="w-full">
                  {exporting ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Download className="size-4" aria-hidden="true" />}
                  {exporting ? "Mengekspor…" : "Unduh video WebM"}
                </Button>
                {!narrationUrl ? <p className="text-xs leading-relaxed text-muted-foreground">Rekam atau unggah narasi di Editor untuk mengekspor video bersuara.</p> : null}
                <p className="text-xs text-muted-foreground">MP4 dan generasi video AI belum tersedia.</p>
              </div>
            </>
          ) : (
            <div className="flex min-h-64 flex-col items-center justify-center border-t border-border px-6 text-center xl:border-l xl:border-t-0">
              <Film className="size-8 text-muted-foreground" aria-hidden="true" />
              <h3 className="mt-3 font-semibold">Belum ada adegan</h3>
              <Button type="button" variant="outline" onClick={onBackToEditor} className="mt-4"><ArrowLeft className="size-4" aria-hidden="true" />Kembali ke Editor</Button>
            </div>
          )}
        </aside>
      </div>

      <div className="border-t border-border pt-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase text-primary">Timeline video</p>
            <p className="mt-1 text-sm text-muted-foreground">{clipCount} video terpasang · {formatClock(totalDuration)} total</p>
          </div>
          <div className="flex gap-1">
            <Button type="button" variant="outline" size="icon" title="Adegan sebelumnya" aria-label="Adegan sebelumnya" disabled={selectedSceneIndex <= 0 || exporting} onClick={() => selectScene(Math.max(0, selectedSceneIndex - 1))}><ArrowLeft className="size-4" aria-hidden="true" /></Button>
            <Button type="button" variant="outline" size="icon" title="Adegan berikutnya" aria-label="Adegan berikutnya" disabled={selectedSceneIndex >= project.scenes.length - 1 || exporting} onClick={() => selectScene(Math.min(project.scenes.length - 1, selectedSceneIndex + 1))}><ArrowRight className="size-4" aria-hidden="true" /></Button>
          </div>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2">
          {project.scenes.map((scene, index) => {
            const sceneClip = project.videoClips.find((clip) => clip.sceneId === scene.id);
            return (
              <Button
                key={scene.id}
                type="button"
                variant={selectedSceneIndex === index ? "secondary" : "outline"}
                aria-pressed={selectedSceneIndex === index}
                onClick={() => selectScene(index)}
                disabled={exporting}
                className="h-auto min-w-48 max-w-64 shrink-0 justify-start gap-3 px-3 py-3 text-left"
              >
                <span className="font-mono text-xs text-muted-foreground">{String(scene.number).padStart(2, "0")}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-medium">{scene.title || "Adegan tanpa judul"}</span>
                  <span className="mt-1 block truncate text-[10px] text-muted-foreground">{sceneClip ? sceneClip.fileName : `Animasi ${scene.animationStyle.toUpperCase()}`} · {formatClock(scene.durationSeconds)}</span>
                </span>
              </Button>
            );
          })}
        </div>
      </div>

      <video ref={previewVideoRef} className="sr-only" aria-hidden="true" />
    </section>
  );
}