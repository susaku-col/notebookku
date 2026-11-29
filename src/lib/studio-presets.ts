import type { PedagogyPhase, StudioProject, StudioScene, SubjectPresetKey } from "@/lib/studio-types";

export type SubjectCategory = "Sains" | "Matematika" | "Bahasa" | "Sosial" | "Kreatif" | "Umum";

export interface SubjectPreset {
  key: SubjectPresetKey;
  label: string;
  category: SubjectCategory;
  topics: string[];
  visualLanguage: string;
  preferredAnimation: "2d" | "3d" | "hybrid";
}

export const SUBJECT_PRESETS: SubjectPreset[] = [
  {
    key: "chemistry",
    label: "Kimia",
    category: "Sains",
    topics: ["Ikatan ionik", "Asam dan basa", "Struktur atom"],
    visualLanguage: "model molekul dan partikel spasial, dipasangkan dengan rumus bergerak",
    preferredAnimation: "hybrid",
  },
  {
    key: "physics",
    label: "Fisika",
    category: "Sains",
    topics: ["Hukum Newton", "Rangkaian listrik", "Gelombang"],
    visualLanguage: "simulasi gaya, vektor, gelombang, dan diagram besaran",
    preferredAnimation: "hybrid",
  },
  {
    key: "biology",
    label: "Biologi",
    category: "Sains",
    topics: ["Fotosintesis", "Struktur sel", "Rantai makanan"],
    visualLanguage: "model sel/organisme dan diagram siklus yang diberi label",
    preferredAnimation: "hybrid",
  },
  {
    key: "astronomy",
    label: "Astronomi & Kebumian",
    category: "Sains",
    topics: ["Tata surya", "Lapisan bumi", "Gerhana"],
    visualLanguage: "model orbit, potongan lapisan, skala, dan gerak benda langit",
    preferredAnimation: "3d",
  },
  {
    key: "mathematics",
    label: "Matematika",
    category: "Matematika",
    topics: ["Teorema Pythagoras", "Persamaan linear", "Peluang"],
    visualLanguage: "grafik, bangun geometri, angka, dan penurunan langkah demi langkah",
    preferredAnimation: "hybrid",
  },
  {
    key: "language-id",
    label: "Bahasa Indonesia",
    category: "Bahasa",
    topics: ["Kalimat SPOK", "Kata baku", "Majas"],
    visualLanguage: "kartu kata, susunan kalimat, sorotan teks, dan perubahan kata",
    preferredAnimation: "2d",
  },
  {
    key: "language-en",
    label: "Bahasa Inggris",
    category: "Bahasa",
    topics: ["Passive voice", "Simple past", "Conditional sentences"],
    visualLanguage: "kartu dialog dan perubahan struktur kalimat yang terlihat bertahap",
    preferredAnimation: "2d",
  },
  {
    key: "history",
    label: "Sejarah",
    category: "Sosial",
    topics: ["Proklamasi", "Jalur rempah", "Revolusi industri"],
    visualLanguage: "garis waktu, peta periode, arsip, dan hubungan sebab-akibat",
    preferredAnimation: "2d",
  },
  {
    key: "geography",
    label: "Geografi",
    category: "Sosial",
    topics: ["Siklus air", "Tektonik lempeng", "Peta tematik"],
    visualLanguage: "peta, globe, lapisan bumi, dan perubahan proses dari waktu ke waktu",
    preferredAnimation: "hybrid",
  },
  {
    key: "economics",
    label: "Ekonomi",
    category: "Sosial",
    topics: ["Permintaan dan penawaran", "Inflasi", "Bunga majemuk"],
    visualLanguage: "grafik sebab-akibat, perbandingan nilai, dan alur transaksi",
    preferredAnimation: "2d",
  },
  {
    key: "social-studies",
    label: "Ilmu Sosial & PPKn",
    category: "Sosial",
    topics: ["Interaksi sosial", "Hak dan kewajiban", "Kegiatan ekonomi"],
    visualLanguage: "peta relasi, bagan peran, contoh keseharian, dan diagram alur",
    preferredAnimation: "2d",
  },
  {
    key: "arts",
    label: "Seni & Budaya",
    category: "Kreatif",
    topics: ["Warna komplementer", "Ritme musik", "Motif Nusantara"],
    visualLanguage: "komposisi visual, pola, ritme, dan demonstrasi karya yang bertahap",
    preferredAnimation: "hybrid",
  },
  {
    key: "technology",
    label: "Teknologi & Informatika",
    category: "Kreatif",
    topics: ["Algoritma dasar", "Jaringan komputer", "Keamanan digital"],
    visualLanguage: "alur data, diagram sistem, blok logika, dan simulasi proses",
    preferredAnimation: "hybrid",
  },
  {
    key: "general",
    label: "Topik umum",
    category: "Umum",
    topics: ["Kebiasaan sehat", "Literasi media", "Keterampilan hidup"],
    visualLanguage: "contoh konkret dan visual penjelas yang mengikuti topik, bukan dekorasi",
    preferredAnimation: "2d",
  },
];

export const PEDAGOGY_LABELS: Record<PedagogyPhase, string> = {
  hook: "Pemantik",
  concept: "Konsep inti",
  steps: "Langkah bertahap",
  example: "Contoh nyata",
  quiz: "Kuis & rangkuman",
};

const DEMO_SCENES: StudioScene[] = [
  {
    id: "demo-scene-01",
    number: 1,
    pedagogyPhase: "hook",
    title: "Apa yang membuat garam terbentuk?",
    durationSeconds: 6,
    narration: "Bagaimana atom yang berbeda bisa saling mengikat dan membentuk kristal garam?",
    visualDescription: "Kristal garam terbuka menjadi susunan bola ion natrium dan klorida.",
    onScreenText: "Dari atom menjadi garam",
    visualPrompt: "Model konseptual kisi kristal natrium klorida, bola ion berwarna kontras, kamera bergerak mendekat, diagram muatan 2D tetap terbaca.",
    animationStyle: "hybrid",
    cameraMotion: "Dolly-in menuju kisi kristal",
    transition: "cut",
    sourcePage: null,
  },
  {
    id: "demo-scene-02",
    number: 2,
    pedagogyPhase: "concept",
    title: "Mengenali ion",
    durationSeconds: 12,
    narration: "Ion adalah atom yang memiliki muatan listrik karena melepas atau menerima elektron.",
    visualDescription: "Model atom sederhana memperlihatkan elektron valensi dan tanda muatan.",
    onScreenText: "Atom melepas / menerima elektron",
    visualPrompt: "Model atom 3D bersih dengan elektron valensi yang jelas; label 2D menunjukkan perubahan muatan, tanpa dekorasi yang tidak relevan.",
    animationStyle: "hybrid",
    cameraMotion: "Orbit perlahan mengitari atom",
    transition: "dissolve",
    sourcePage: null,
  },
  {
    id: "demo-scene-03",
    number: 3,
    pedagogyPhase: "steps",
    title: "Elektron berpindah",
    durationSeconds: 16,
    narration: "Natrium melepas satu elektron sehingga menjadi ion positif. Klor menerima elektron itu dan menjadi ion negatif.",
    visualDescription: "Satu elektron berpindah dari natrium ke klor; tanda muatan berubah setelah perpindahan.",
    onScreenText: "Na → Na⁺   |   Cl → Cl⁻",
    visualPrompt: "Perpindahan satu elektron dari atom natrium ke atom klor, dua model spasial dipisahkan dan dilabeli, sorotan 2D mengikuti lintasan elektron.",
    animationStyle: "hybrid",
    cameraMotion: "Pan dari natrium menuju klor",
    transition: "cut",
    sourcePage: null,
  },
  {
    id: "demo-scene-04",
    number: 4,
    pedagogyPhase: "example",
    title: "Tarik-menarik membentuk ikatan",
    durationSeconds: 12,
    narration: "Muatan positif dan negatif saling menarik. Banyak ion tersusun berulang menjadi kristal natrium klorida.",
    visualDescription: "Ion Na⁺ dan Cl⁻ saling mendekat lalu tersusun menjadi kisi kristal kubus.",
    onScreenText: "Na⁺ + Cl⁻ → NaCl",
    visualPrompt: "Visualisasi 3D konseptual kisi kristal NaCl yang terbentuk dari pola ion bergantian; rumus 2D muncul setelah susunan terbentuk.",
    animationStyle: "hybrid",
    cameraMotion: "Orbit mengitari kisi kristal",
    transition: "dissolve",
    sourcePage: null,
  },
  {
    id: "demo-scene-05",
    number: 5,
    pedagogyPhase: "quiz",
    title: "Cek pemahaman",
    durationSeconds: 8,
    narration: "Jika satu atom melepas elektron, muatannya menjadi positif atau negatif? Ingat, kehilangan elektron membuat muatan positif.",
    visualDescription: "Pilihan tanda muatan muncul, lalu jawaban positif disorot.",
    onScreenText: "Lepas elektron = ?",
    visualPrompt: "Kartu kuis interaktif 2D di depan model ion, tanda positif tersorot setelah jeda untuk menjawab.",
    animationStyle: "2d",
    cameraMotion: "Fokus bergeser ke kartu jawaban",
    transition: "fade",
    sourcePage: null,
  },
];

export function createDemoProject(): StudioProject {
  return {
    id: "5cfe6702-a44b-45d7-a24a-88d08b1b8c5c",
    title: "Dari atom ke ikatan ionik",
    idea: "Jelaskan bagaimana perpindahan elektron membentuk ion dan ikatan ionik menggunakan contoh natrium klorida.",
    subjectKey: "chemistry",
    grade: "SMA kelas 10",
    language: "Bahasa Indonesia",
    ratio: "16:9",
    targetSeconds: 60,
    visualStyle: "Animasi edukasi hibrida 2D + 3D",
    logline: "Satu elektron yang berpindah menjelaskan bagaimana ion membentuk kristal garam.",
    learningGoal: "Memahami perubahan muatan saat elektron berpindah dan menjelaskan terbentuknya ikatan ionik.",
    characterGuide: "Tutor edukasi yang ramah; model atom dan ion ditampilkan dengan bentuk sederhana serta tanda muatan yang konsisten.",
    sourceText: "",
    sourcePdfName: null,
    sourcePdfPath: null,
    sourcePageCount: 0,
    sourcePages: [],
    scenes: DEMO_SCENES,
    videoClips: [],
    lastStage: "idea",
    narrationPath: null,
    narrationDurationSeconds: null,
    narrationLabel: null,
    voiceMode: "design",
    voiceDescription: "Narator yang hangat, jelas, dan ramah untuk pelajar.",
    updatedAt: "2026-11-27T04:00:00.000Z",
    isDemo: true,
  };
}

export function createBlankProject(id: string): StudioProject {
  return {
    id,
    title: "Proyek pembelajaran baru",
    idea: "",
    subjectKey: "general",
    grade: "SMA",
    language: "Bahasa Indonesia",
    ratio: "16:9",
    targetSeconds: 60,
    visualStyle: "Animasi edukasi hibrida 2D + 3D",
    logline: "",
    learningGoal: "",
    characterGuide: "",
    sourceText: "",
    sourcePdfName: null,
    sourcePdfPath: null,
    sourcePageCount: 0,
    sourcePages: [],
    scenes: [],
    videoClips: [],
    lastStage: "idea",
    narrationPath: null,
    narrationDurationSeconds: null,
    narrationLabel: null,
    voiceMode: "design",
    voiceDescription: "Narator yang hangat, jelas, dan ramah untuk pelajar.",
    updatedAt: new Date().toISOString(),
    isDemo: false,
  };
}

export function getSubjectPreset(key: string): SubjectPreset {
  const selectedPreset = SUBJECT_PRESETS.find((preset) => preset.key === key);
  if (selectedPreset) return selectedPreset;
  const generalPreset = SUBJECT_PRESETS.find((preset) => preset.key === "general");
  if (!generalPreset) throw new Error("Preset umum tidak tersedia.");
  return generalPreset;
}