import { SIZES, STOCK, UTHMANI_FONT } from "./catalog";
import type {
  Background,
  CameraMotion,
  ContentPayload,
  ImageDoc,
  Layer,
  PaletteTag,
  ReelDoc,
  Scene,
  ShapeLayer,
  TextLayer,
} from "./types";

export const uid = () => Math.random().toString(36).slice(2, 10);

export const solid = (color: string, color2 = color, angle = 0): Background => ({
  type: "gradient",
  color,
  color2,
  angle,
  dim: 0,
  blur: 0,
  filter: "none",
  pattern: "none",
  vignette: 0.25,
  scrim: 0,
  camera: "none",
});

export function stockBackground(id: string, dim = 0.38, camera: CameraMotion = "zoom-in"): Background {
  const s = STOCK.find((x) => x.id === id) ?? STOCK[0];
  if (s.kind === "motion") {
    const [c1, c2] = s.base ?? ["#0b2b27", "#06151a"];
    return {
      ...solid(c1, c2, 160),
      type: "motion",
      motion: s.motion,
      dim: Math.min(dim, 0.28),
      vignette: 0.3,
      scrim: 0.08,
      camera: "none",
      credit: s.source,
    };
  }
  return {
    ...solid("#0b2b27", "#06151a"),
    type: s.kind,
    src: s.src,
    motion: undefined,
    dim,
    vignette: 0.35,
    scrim: 0.1,
    camera: s.kind === "image" ? camera : "none",
    credit: s.source,
  };
}

export function textLayer(patch: Partial<TextLayer> & Pick<TextLayer, "x" | "y" | "w" | "h" | "text">): TextLayer {
  return {
    id: uid(),
    type: "text",
    role: "free",
    rotation: 0,
    opacity: 1,
    locked: false,
    font: "Amiri",
    size: 72,
    weight: 400,
    color: "#ffffff",
    gradient: null,
    align: "center",
    lineHeight: 1.85,
    shadow: 8,
    shadowColor: "#000000",
    stroke: 0,
    strokeColor: "#000000",
    ...patch,
  };
}

export function shapeLayer(shape: string, page: { width: number; height: number }, color = "#e3b554"): ShapeLayer {
  const { width: W, height: H } = page;
  const m = Math.min(W, H);
  const base = {
    id: uid(),
    type: "shape" as const,
    shape,
    color,
    rotation: 0,
    opacity: 0.92,
    locked: false,
    thickness: 4,
    x: W / 2,
    y: H / 2,
  };
  if (shape.startsWith("frame")) return { ...base, w: W - m * 0.1, h: H - m * 0.1 };
  if (shape.startsWith("divider")) return { ...base, w: m * 0.46, h: 46 };
  if (shape === "panel") return { ...base, w: W * 0.86, h: H * 0.5, color: "#000000", opacity: 0.35 };
  if (shape === "mosque") return { ...base, w: W * 0.9, h: m * 0.34, y: H - m * 0.17 };
  if (shape === "lantern") return { ...base, w: m * 0.14, h: m * 0.3, y: m * 0.17, x: W * 0.16 };
  return { ...base, w: m * 0.18, h: m * 0.18, y: H * 0.14 };
}

export type Style = {
  name: string;
  palette: PaletteTag;
  bg: Background;
  font: string;
  color: string;
  gradient: string | null;
  accent: string;
  ornaments: string[];
};

export const STYLES: Style[] = [
  {
    name: "قبة اللازورد",
    palette: "lapis",
    bg: stockBackground("lapis-dome", 0.34, "zoom-in"),
    font: "Amiri Quran",
    color: "#fff9eb",
    gradient: "#f2d68a",
    accent: "#e3b554",
    ornaments: ["frame-corners"],
  },
  {
    name: "شفق زمردي",
    palette: "emerald",
    bg: stockBackground("emerald-cosmos", 0.25, "drift"),
    font: "Scheherazade New",
    color: "#f7fff9",
    gradient: "#9ef0d6",
    accent: "#e3b554",
    ornaments: ["frame-double"],
  },
  {
    name: "فناء الأندلس",
    palette: "gold",
    bg: stockBackground("golden-courtyard", 0.32, "pan-right"),
    font: "Amiri",
    color: "#fffaf0",
    gradient: "#f7cf78",
    accent: "#f5c96b",
    ornaments: ["frame-arch"],
  },
  {
    name: "ليل الصحراء",
    palette: "night",
    bg: stockBackground("dunes", 0.3, "zoom-in"),
    font: "Amiri Quran",
    color: "#fff8e6",
    gradient: "#f1d899",
    accent: "#e3b554",
    ornaments: ["frame-corners"],
  },
  {
    name: "زمرد",
    palette: "emerald",
    bg: stockBackground("geo", 0.42, "zoom-out"),
    font: "Scheherazade New",
    color: "#fdf3d4",
    gradient: "#e3c074",
    accent: "#e3c074",
    ornaments: ["frame-double"],
  },
  {
    name: "فجر",
    palette: "dawn",
    bg: stockBackground("dawn", 0.16, "pan-left"),
    font: "Amiri",
    color: "#142642",
    gradient: null,
    accent: "#8f542e",
    ornaments: ["frame-arch"],
  },
  {
    name: "مخطوطة",
    palette: "minimal",
    bg: stockBackground("paper", 0, "none"),
    font: "Amiri",
    color: "#2b2114",
    gradient: null,
    accent: "#9a742c",
    ornaments: ["frame-double"],
  },
  {
    name: "محراب",
    palette: "gold",
    bg: stockBackground("arches", 0.48, "zoom-in"),
    font: "Noto Naskh Arabic",
    color: "#ffffff",
    gradient: null,
    accent: "#f0d9a0",
    ornaments: ["frame-arch"],
  },
  {
    name: "فانوس",
    palette: "gold",
    bg: stockBackground("lantern", 0.32, "drift"),
    font: "Aref Ruqaa",
    color: "#ffe9b8",
    gradient: "#ffc96b",
    accent: "#f3c871",
    ornaments: ["crescent"],
  },
  {
    name: "سماء النجوم",
    palette: "night",
    bg: stockBackground("m-midnight-sky", 0.2, "none"),
    font: "Amiri Quran",
    color: "#f5f9ff",
    gradient: "#c6e2ff",
    accent: "#e3b554",
    ornaments: ["frame-corners"],
  },
  {
    name: "رخام زمردي",
    palette: "emerald",
    bg: stockBackground("marble", 0.38, "zoom-out"),
    font: "Amiri",
    color: "#fffbf2",
    gradient: "#e6c985",
    accent: "#e3b554",
    ornaments: ["frame-double"],
  },
  {
    name: "رملي أنيق",
    palette: "minimal",
    bg: { ...solid("#efe4cc", "#d9c39a"), pattern: "grid", vignette: 0.15, scrim: 0 },
    font: "Amiri",
    color: "#123830",
    gradient: null,
    accent: "#115e4c",
    ornaments: ["frame-double"],
  },
];

/** Religious layers for one quotation: the text plus its attribution. */
export function contentLayers(content: ContentPayload, W: number, H: number, styleIndex = 0): TextLayer[] {
  const style = STYLES[styleIndex % STYLES.length];
  const m = Math.min(W, H);
  const isAyah = content.ref.t === "ayah";
  const uthmani = content.ref.t === "ayah" && content.ref.script === "uthmani";
  const length = content.text.length;
  const size = Math.round(m * (length < 60 ? 0.092 : length < 140 ? 0.074 : length < 320 ? 0.058 : 0.045));
  return [
    textLayer({
      role: isAyah ? "ayah" : "hadith",
      ref: content.ref,
      text: content.text,
      x: W / 2,
      y: H * 0.47,
      w: W * 0.8,
      h: H * 0.56,
      font: uthmani ? UTHMANI_FONT : style.font,
      size,
      color: style.color,
      gradient: style.gradient,
      lineHeight: 1.9,
      shadow: style.color.startsWith("#f") ? 12 : 0,
    }),
    textLayer({
      role: "meta",
      ref: content.ref,
      text: content.meta,
      x: W / 2,
      y: H * 0.83,
      w: W * 0.8,
      h: m * 0.1,
      font: "Tajawal",
      size: Math.round(m * 0.031),
      color: style.accent,
      lineHeight: 1.6,
      shadow: 0,
    }),
  ];
}

export function designFrom(content: ContentPayload | null, styleIndex = 0, sizeId = "9:16"): ImageDoc {
  const { width, height } = SIZES.find((s) => s.id === sizeId) ?? SIZES[0];
  const style = STYLES[styleIndex % STYLES.length];
  const layers: Layer[] = style.ornaments.map((o) => shapeLayer(o, { width, height }, style.accent));
  if (content) {
    const [body, meta] = contentLayers(content, width, height, styleIndex);
    layers.push(body, { ...shapeLayer("divider-star", { width, height }, style.accent), y: height * 0.765 }, meta);
  }
  return { v: 1, kind: "image", width, height, background: { ...style.bg }, layers };
}

export function sceneFrom(content: ContentPayload | null, styleIndex = 0, number?: number, reciter?: string): Scene {
  const page = designFrom(content, styleIndex, "9:16");
  return {
    id: uid(),
    duration: content ? Math.max(4, Math.min(20, Math.round((content.text.length / 11) * 10) / 10)) : 4.5,
    background: page.background,
    layers: page.layers,
    ...(number && reciter && { clip: { src: `/api/audio/${reciter}/${number}`, start: 0, end: 1 } }),
  };
}

export function emptyReel(styleIndex = 0): ReelDoc {
  return {
    v: 1,
    kind: "reel",
    width: 1080,
    height: 1920,
    scenes: [sceneFrom(null, styleIndex)],
    audio: { type: "none", reciter: "ar.abdulbasitmurattal", volume: 1, fadeIn: 0.25, fadeOut: 0.4 },
    transition: "fade",
    animation: "words",
  };
}

export const REEL_TEMPLATES = [
  { id: "calm", name: "قبة اللازورد", style: 0, transition: "fade", animation: "words" },
  { id: "emerald", name: "شفق زمردي", style: 1, transition: "zoom", animation: "words" },
  { id: "courtyard", name: "فناء الأندلس", style: 2, transition: "slide", animation: "words" },
  { id: "lantern", name: "ليالي رمضان", style: 8, transition: "fade", animation: "words" },
  { id: "paper", name: "مخطوطة نور", style: 6, transition: "fade", animation: "words" },
  { id: "stars", name: "سماء السكينة", style: 9, transition: "fade", animation: "words" },
] as const;

/** Official starter templates. They hold references only; the words are fetched from the source. */
export const TEMPLATES: {
  id: string;
  title: string;
  category: string;
  ref: [number, number, number];
  style: number;
  size: string;
  kind?: "image" | "reel";
}[] = [
  { id: "t-friday", title: "جمعة مباركة", category: "friday", ref: [62, 9, 9], style: 7, size: "4:5" },
  { id: "t-salawat", title: "الصلاة على النبي", category: "friday", ref: [33, 56, 56], style: 1, size: "1:1" },
  { id: "t-ramadan", title: "شهر القرآن", category: "ramadan", ref: [2, 185, 185], style: 8, size: "9:16" },
  { id: "t-qadr", title: "ليلة القدر", category: "ramadan", ref: [97, 1, 5], style: 0, size: "9:16", kind: "reel" },
  { id: "t-eid", title: "فرحة العيد", category: "eid", ref: [10, 58, 58], style: 2, size: "1:1" },
  { id: "t-dhikr", title: "طمأنينة الذكر", category: "adhkar", ref: [13, 28, 28], style: 9, size: "9:16", kind: "reel" },
  { id: "t-remember", title: "فاذكروني", category: "adhkar", ref: [2, 152, 152], style: 6, size: "4:5" },
  { id: "t-dua", title: "ربنا آتنا", category: "dua", ref: [2, 201, 201], style: 1, size: "9:16", kind: "reel" },
  { id: "t-ease", title: "مع العسر يسرا", category: "patience", ref: [94, 5, 6], style: 11, size: "1:1" },
  { id: "t-mercy", title: "لا تقنطوا", category: "patience", ref: [39, 53, 53], style: 3, size: "4:5" },
];

export function resizeLayers(layers: Layer[], oldW: number, oldH: number, width: number, height: number): Layer[] {
  const sx = width / oldW;
  const sy = height / oldH;
  const s = Math.min(width, height) / Math.min(oldW, oldH);
  return layers.map((l) => {
    const moved = { ...l, x: l.x * sx, y: l.y * sy };
    if (l.type === "shape" && l.shape.startsWith("frame")) {
      return { ...moved, w: Math.max(100, l.w + (width - oldW)), h: Math.max(100, l.h + (height - oldH)) };
    }
    if (l.type === "text") return { ...moved, w: l.w * sx, h: l.h * sy, size: Math.round(l.size * s) };
    return { ...moved, w: l.w * s, h: l.h * s };
  });
}

export function resizeDoc(doc: ImageDoc, width: number, height: number): ImageDoc {
  return {
    ...doc,
    width,
    height,
    layers: resizeLayers(doc.layers, doc.width, doc.height, width, height),
  };
}

export function resizeReelDoc(doc: ReelDoc, width: number, height: number): ReelDoc {
  if (doc.width === width && doc.height === height) return doc;
  return {
    ...doc,
    width,
    height,
    scenes: doc.scenes.map((scene) => ({
      ...scene,
      layers: resizeLayers(scene.layers, doc.width, doc.height, width, height),
    })),
  };
}
