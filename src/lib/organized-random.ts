"use client";

import { CURATED, QURAN_DUAS, RECITERS, SEQUENTIAL_PASSAGES, STOCK, UTHMANI_FONT } from "./catalog";
import { api } from "./client";
import { fitToClips } from "./audio";
import { contentLayers, designFrom, sceneFrom, shapeLayer, STYLES, stockBackground } from "./presets";
import type {
  Animation,
  Background,
  CameraMotion,
  ContentPayload,
  ImageDoc,
  PaletteTag,
  ReelDoc,
  Scene,
  Transition,
} from "./types";

export type RandomTheme =
  | "general"
  | "ramadan"
  | "friday"
  | "eid"
  | "adhkar"
  | "dua"
  | "patience"
  | "quran-duas"
  | "surah-sequence"
  | "hadith";

export type BgHarmonyMode = "same" | "harmonious" | "varied";
export type BgPoolMode = "all" | "motion" | "image" | "video";

export type RandomLocks = {
  content: boolean;
  bg: boolean;
  reciter: boolean;
  motion: boolean;
  style: boolean;
  ornaments: boolean;
};

export type OrganizedRandomConfig = {
  theme: RandomTheme;
  sceneCount: 1 | 3 | 5 | 7;
  bgMode: BgHarmonyMode;
  bgPool: BgPoolMode;
  palette: PaletteTag | "auto";
  script: "uthmani" | "imlai";
  autoRecite: boolean;
  locks: RandomLocks;
};

export type QuickVibe = {
  id: string;
  name: string;
  subtitle: string;
  badge: string;
  theme: RandomTheme;
  sceneCount: 1 | 3 | 5;
  bgPool: BgPoolMode;
  bgMode: BgHarmonyMode;
  palette: PaletteTag | "auto";
  reciter: string;
  transition: Transition;
  animation: Animation;
  camera: CameraMotion;
};

export const QUICK_VIBES: QuickVibe[] = [
  {
    id: "sakina",
    name: "سكينة الفجر",
    subtitle: "آيات الطمأنينة · الحصري · خلفيات هادئة",
    badge: "الأكثر طلباً",
    theme: "adhkar",
    sceneCount: 3,
    bgPool: "motion",
    bgMode: "harmonious",
    palette: "emerald",
    reciter: "ar.husary",
    transition: "fade",
    animation: "words",
    camera: "zoom-in",
  },
  {
    id: "ramadan",
    name: "ليالي رمضان",
    subtitle: "آيات رمضان والدعاء · العفاسي · فوانيس وأنوار",
    badge: "موسمي",
    theme: "ramadan",
    sceneCount: 3,
    bgPool: "all",
    bgMode: "harmonious",
    palette: "gold",
    reciter: "ar.alafasy",
    transition: "fade",
    animation: "glow",
    camera: "drift",
  },
  {
    id: "friday",
    name: "نفحة الجمعة",
    subtitle: "آيات الجمعة والصلاة على النبي · المعيقلي",
    badge: "أسبوعي",
    theme: "friday",
    sceneCount: 3,
    bgPool: "image",
    bgMode: "harmonious",
    palette: "lapis",
    reciter: "ar.mahermuaiqly",
    transition: "slide",
    animation: "rise",
    camera: "pan-right",
  },
  {
    id: "patience",
    name: "سلسلة الصبر والفرج",
    subtitle: "آيات متتالية من سورة الشرح · المنشاوي",
    badge: "سلسلة متتالية",
    theme: "surah-sequence",
    sceneCount: 5,
    bgPool: "all",
    bgMode: "same",
    palette: "night",
    reciter: "ar.minshawi",
    transition: "fade",
    animation: "words",
    camera: "zoom-out",
  },
  {
    id: "duas",
    name: "أدعية قرآنية",
    subtitle: "مختارات من جوامع الدعاء · عبد الباسط",
    badge: "روحاني",
    theme: "quran-duas",
    sceneCount: 3,
    bgPool: "motion",
    bgMode: "varied",
    palette: "lapis",
    reciter: "ar.abdulbasitmurattal",
    transition: "zoom",
    animation: "fade",
    camera: "pan-left",
  },
  {
    id: "hadith",
    name: "أحاديث قصيرة صحيحة",
    subtitle: "من الفضائل والآداب · بدون موسيقى",
    badge: "سنة نبوية",
    theme: "hadith",
    sceneCount: 1,
    bgPool: "image",
    bgMode: "harmonious",
    palette: "minimal",
    reciter: "ar.alafasy",
    transition: "fade",
    animation: "rise",
    camera: "zoom-in",
  },
];

export const DEFAULT_RANDOM_CONFIG: OrganizedRandomConfig = {
  theme: "patience",
  sceneCount: 3,
  bgMode: "harmonious",
  bgPool: "all",
  palette: "auto",
  script: "uthmani",
  autoRecite: true,
  locks: {
    content: false,
    bg: false,
    reciter: false,
    motion: false,
    style: false,
    ornaments: false,
  },
};

const pickOne = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];

function shuffle<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Picks harmonious backgrounds without consecutive repetition, honoring lock/pool/palette rules. */
export function pickBackgrounds(
  count: number,
  pool: BgPoolMode,
  mode: BgHarmonyMode,
  paletteFilter: PaletteTag | "auto",
  currentBg?: Background,
  camera: CameraMotion = "zoom-in",
): Background[] {
  const poolItems = STOCK.filter((item) => {
    if (pool !== "all" && item.kind !== pool) return false;
    if (paletteFilter !== "auto" && item.palette !== paletteFilter) return false;
    return true;
  });
  const candidates = poolItems.length ? poolItems : STOCK.filter((s) => pool === "all" || s.kind === pool);
  const safeList = candidates.length ? candidates : STOCK;

  if (mode === "same" && currentBg) {
    return Array.from({ length: count }, () => ({ ...currentBg }));
  }

  const chosenPalette: PaletteTag =
    paletteFilter !== "auto"
      ? paletteFilter
      : pickOne(Array.from(new Set(safeList.map((s) => s.palette))));

  const harmonicPool = safeList.filter((s) => s.palette === chosenPalette);
  const ordered = shuffle(harmonicPool.length >= Math.min(count, 2) ? harmonicPool : safeList);

  const picked: Background[] = [];
  for (let i = 0; i < count; i++) {
    if (mode === "same") {
      picked.push({ ...stockBackground(ordered[0].id, 0.34, camera) });
    } else {
      const item = ordered[i % ordered.length];
      picked.push(stockBackground(item.id, item.kind === "motion" ? 0.22 : 0.34, camera));
    }
  }
  return picked;
}

/** Fetches authentic text items from Quran or seeded Hadiths according to theme and scene count. */
export async function fetchStructuredContent(
  theme: RandomTheme,
  sceneCount: number,
  script: "uthmani" | "imlai" = "uthmani",
): Promise<(ContentPayload & { number?: number })[]> {
  if (theme === "hadith") {
    const res = await api<{ results: { id: number; title: string; body: string; attribution: string; grade: string }[] }>(
      "/api/content/hadith?offset=" + Math.floor(Math.random() * 18),
    );
    if (res.results.length) {
      const picks = shuffle(res.results).slice(0, Math.min(sceneCount, 3));
      return Promise.all(
        picks.map((h) => api<ContentPayload>(`/api/content/hadith?id=${h.id}&part=matn`)),
      );
    }
  }

  if (theme === "surah-sequence") {
    const passage = pickOne(SEQUENTIAL_PASSAGES);
    const to = Math.min(passage.to, passage.from + Math.min(sceneCount, 6) - 1);
    const res = await api<{ ayahs: (ContentPayload & { number: number })[] }>(
      `/api/content/quran?surah=${passage.surah}&from=${passage.from}&to=${to}&script=${script}`,
    );
    return res.ayahs;
  }

  if (theme === "quran-duas") {
    const picked = shuffle(QURAN_DUAS).slice(0, sceneCount);
    return Promise.all(
      picked.map(async ([s, from, to]) => {
        const res = await api<{ ayahs: (ContentPayload & { number: number })[] }>(
          `/api/content/quran?surah=${s}&from=${from}&to=${to}&script=${script}`,
        );
        return res.ayahs[0];
      }),
    );
  }

  const [s, from] = pickOne(CURATED[theme] ?? CURATED.general);
  const { surahs } = await api<{ surahs: { number: number; ayahs: number }[] }>("/api/content/quran?surahs=1");
  const max = surahs.find((x) => x.number === s)!.ayahs;
  const start = Math.max(1, Math.min(from, max - sceneCount + 1));
  const res = await api<{ ayahs: (ContentPayload & { number: number })[] }>(
    `/api/content/quran?surah=${s}&from=${start}&to=${Math.min(max, start + sceneCount - 1)}&script=${script}`,
  );
  return res.ayahs;
}

/** Generates a complete, aesthetically cohesive Reel respecting every lock and harmony rule. */
export async function generateOrganizedReel(
  config: OrganizedRandomConfig,
  current: ReelDoc,
  presetOverride?: Partial<{ reciter: string; transition: Transition; animation: Animation; camera: CameraMotion }>,
): Promise<{ doc: ReelDoc; summary: string }> {
  const nextReciter = config.locks.reciter
    ? current.audio.reciter
    : presetOverride?.reciter ?? pickOne(RECITERS).id;

  const nextAnimation: Animation = config.locks.motion
    ? current.animation
    : presetOverride?.animation ?? pickOne<Animation>(["fade", "rise", "words", "zoom", "glow"]);

  const nextTransition: Transition = config.locks.motion
    ? current.transition
    : presetOverride?.transition ?? pickOne<Transition>(["fade", "slide", "zoom"]);

  const nextCamera: CameraMotion = presetOverride?.camera ?? pickOne<CameraMotion>(["zoom-in", "zoom-out", "pan-right", "pan-left", "drift"]);

  // Pick a unified visual style (or respect locked style)
  const paletteStyles = config.palette === "auto"
    ? STYLES
    : STYLES.filter((s) => s.palette === config.palette);
  const styleIndex = config.locks.style
    ? Math.max(0, STYLES.findIndex((s) => s.bg.color === current.scenes[0]?.background.color))
    : STYLES.indexOf(pickOne(paletteStyles.length ? paletteStyles : STYLES));

  // Pick content
  let contents: (ContentPayload & { number?: number })[] = [];
  if (config.locks.content) {
    contents = current.scenes.map((sc) => {
      const body = sc.layers.find((l) => l.type === "text" && (l.role === "ayah" || l.role === "hadith"));
      const meta = sc.layers.find((l) => l.type === "text" && l.role === "meta");
      const clipNum = sc.clip ? Number(sc.clip.src.split("/").pop()) : undefined;
      return {
        ref: body && body.type === "text" && body.ref ? body.ref : { t: "ayah" as const, surah: 94, from: 5, to: 6, script: "uthmani" as const },
        text: body && body.type === "text" ? body.text : "",
        meta: meta && meta.type === "text" ? meta.text : "",
        words: body && body.type === "text" ? body.text.split(/\s+/).length : 0,
        number: clipNum,
      };
    });
  } else {
    contents = await fetchStructuredContent(config.theme, config.sceneCount, config.script);
  }

  const bgs = config.locks.bg
    ? contents.map((_, i) => ({ ...(current.scenes[i % current.scenes.length]?.background ?? current.scenes[0].background) }))
    : pickBackgrounds(contents.length, config.bgPool, config.bgMode, config.palette, current.scenes[0]?.background, nextCamera);

  let scenes: Scene[] = contents.map((item, i) => {
    const base = sceneFrom(item, styleIndex, item.number, nextReciter);
    const bg = bgs[i];
    const style = STYLES[styleIndex];
    // Harmonize ornament style with chosen palette unless locked
    const layers = base.layers.map((layer) => {
      if (layer.type === "shape" && !config.locks.ornaments) {
        return { ...layer, color: style.accent };
      }
      return layer;
    });
    return {
      ...base,
      background: bg,
      layers,
      duration: Math.max(4.5, base.duration),
    };
  });

  // Attempt to attach synced recitation clips when reciting Quran ayahs
  let audioType: ReelDoc["audio"]["type"] = "none";
  const allAyahs = contents.every((c) => c.ref.t === "ayah" && c.number);
  if (config.autoRecite && allAyahs && current.audio.type !== "upload") {
    try {
      scenes = await fitToClips(scenes);
      audioType = "recitation";
    } catch {
      // Fallback gracefully to silent timing if audio CDN is unreachable
      scenes = scenes.map((s) => ({ ...s, clip: undefined }));
    }
  }

  const doc: ReelDoc = {
    ...current,
    transition: nextTransition,
    animation: nextAnimation,
    scenes,
    audio: {
      ...current.audio,
      type: audioType,
      reciter: nextReciter,
    },
  };

  const reciterName = RECITERS.find((r) => r.id === nextReciter)?.name ?? nextReciter;
  const bgModeAr = config.bgMode === "same" ? "خلفية موحدة" : config.bgMode === "harmonious" ? "لوحة لونية متناسقة" : "خلفيات متنوعة";
  const summary = `${scenes.length} ${scenes.length === 1 ? "مشهد" : "مشاهد"} · ${bgModeAr}${audioType === "recitation" ? ` · ${reciterName}` : ""}`;

  return { doc, summary };
}

/** Generates a cohesive single ImageDoc with lock awareness. */
export async function generateOrganizedImage(
  theme: RandomTheme,
  current: ImageDoc,
  keepWords = false,
): Promise<ImageDoc> {
  const sizeId =
    current.width === 1080 && current.height === 1920
      ? "9:16"
      : current.width === 1080 && current.height === 1080
      ? "1:1"
      : current.width === 1080 && current.height === 1350
      ? "4:5"
      : "16:9";

  let content: ContentPayload | null = null;
  if (keepWords) {
    const body = current.layers.find((l) => l.type === "text" && (l.role === "ayah" || l.role === "hadith"));
    const meta = current.layers.find((l) => l.type === "text" && l.role === "meta");
    if (body && body.type === "text" && body.ref) {
      content = { ref: body.ref, text: body.text, meta: meta && meta.type === "text" ? meta.text : "", words: 0 };
    }
  }
  if (keepWords && !content) {
    const texts = current.layers.filter((l) => l.type === "text");
    if (texts.length) {
      const bare = designFrom(null, Math.floor(Math.random() * STYLES.length), sizeId);
      return { ...bare, layers: [...bare.layers, ...current.layers.filter((l) => l.type === "image"), ...texts] };
    }
  }
  if (!content) {
    const list = await fetchStructuredContent(theme, 1, "uthmani");
    content = list[0];
  }

  const nextStyle = Math.floor(Math.random() * STYLES.length);
  const fresh = designFrom(content, nextStyle, sizeId);
  const ownFree = current.layers.filter((l) => l.type === "image");
  return { ...fresh, layers: [...fresh.layers, ...ownFree] };
}

/** Re-applies random ornaments only while keeping text & background intact. */
export function randomizeOrnamentsOnly<T extends { width: number; height: number; layers: import("./types").Layer[] }>(page: T) {
  const accent = pickOne(["#e3b554", "#5eead4", "#f5c96b", "#f472b6", "#93c5fd", "#fbbf24"]);
  const frame = pickOne(["frame-double", "frame-arch", "frame-corners"]);
  const divider = pickOne(["divider-star", "divider-dots", "divider-wave"]);
  const top = pickOne(["star8", "rosette", "crescent", "lantern"]);
  const kept = page.layers.filter((l) => l.type === "text" || l.type === "image" || l.shape === "panel");
  return [
    shapeLayer(frame, { width: page.width, height: page.height }, accent),
    shapeLayer(top, { width: page.width, height: page.height }, accent),
    { ...shapeLayer(divider, { width: page.width, height: page.height }, accent), y: page.height * 0.765 },
    ...kept,
  ];
}

/** Applies a chosen font/accent style while preserving existing content & backgrounds. */
export function applyStyleToScenes(doc: ReelDoc, styleIndex: number): ReelDoc {
  const style = STYLES[styleIndex % STYLES.length];
  return {
    ...doc,
    scenes: doc.scenes.map((s) => ({
      ...s,
      background: { ...style.bg },
      layers: s.layers.map((l) => {
        if (l.type === "shape") return { ...l, color: style.accent };
        if (l.type !== "text") return l;
        if (l.role === "meta") return { ...l, color: style.accent };
        const uthmani = l.ref?.t === "ayah" && l.ref.script === "uthmani";
        return {
          ...l,
          color: style.color,
          gradient: style.gradient,
          font: uthmani ? UTHMANI_FONT : style.font,
          shadow: style.color.startsWith("#f") ? 12 : 0,
        };
      }),
    })),
  };
}

/** Re-harmonizes existing content layers with a given style index. */
export function restyleImageDoc(doc: ImageDoc, content: ContentPayload, styleIndex: number): ImageDoc {
  const sizeId =
    doc.width === 1080 && doc.height === 1920
      ? "9:16"
      : doc.width === 1080 && doc.height === 1080
      ? "1:1"
      : doc.width === 1080 && doc.height === 1350
      ? "4:5"
      : "16:9";
  const fresh = designFrom(content, styleIndex, sizeId);
  const [body, meta] = contentLayers(content, fresh.width, fresh.height, styleIndex);
  const own = doc.layers.filter((l) => l.type === "image" || (l.type === "text" && l.role === "free"));
  return { ...fresh, layers: [...fresh.layers.filter((l) => l.type === "shape" || l.id === fresh.layers[1]?.id), body, meta, ...own] };
}
