import { MOTION } from "./animated-bg";
import type { PaletteTag, ReelExportOptions } from "./types";

export const SIZES = [
  { id: "9:16", label: "ريلز / ستوري", width: 1080, height: 1920 },
  { id: "1:1", label: "مربع", width: 1080, height: 1080 },
  { id: "4:5", label: "منشور", width: 1080, height: 1350 },
  { id: "16:9", label: "يوتيوب أفقي", width: 1920, height: 1080 },
] as const;

export const UTHMANI_FONT = "KFGQPC Hafs";

export const FONTS = [
  { family: "Amiri", label: "أميري", license: "SIL OFL 1.1", source: "github.com/aliftype/amiri", pkg: "@fontsource/amiri" },
  { family: "Amiri Quran", label: "أميري قرآن", license: "SIL OFL 1.1", source: "github.com/aliftype/amiri", pkg: "@fontsource/amiri-quran" },
  { family: "Lateef", label: "لطيف", license: "SIL OFL 1.1", source: "software.sil.org/lateef", pkg: "@fontsource/lateef" },
  { family: "Scheherazade New", label: "شهرزاد", license: "SIL OFL 1.1", source: "software.sil.org/scheherazade", pkg: "@fontsource/scheherazade-new" },
  { family: "Noto Naskh Arabic", label: "نسخ", license: "SIL OFL 1.1", source: "github.com/notofonts", pkg: "@fontsource/noto-naskh-arabic" },
  { family: "Aref Ruqaa", label: "رقعة", license: "SIL OFL 1.1", source: "github.com/alif-type/aref-ruqaa", pkg: "@fontsource/aref-ruqaa" },
  { family: "Reem Kufi", label: "كوفي", license: "SIL OFL 1.1", source: "github.com/aliftype/reem-kufi", pkg: "@fontsource/reem-kufi" },
  { family: "Noto Nastaliq Urdu", label: "نستعليق", license: "SIL OFL 1.1", source: "github.com/notofonts", pkg: "@fontsource/noto-nastaliq-urdu" },
  { family: "El Messiri", label: "المسيري", license: "SIL OFL 1.1", source: "github.com/Gue3bara/El-Messiri", pkg: "@fontsource/el-messiri" },
  { family: "Cairo", label: "القاهرة", license: "SIL OFL 1.1", source: "github.com/Gue3bara/Cairo", pkg: "@fontsource/cairo" },
  { family: "Tajawal", label: "تجوال", license: "SIL OFL 1.1", source: "Boutros Fonts (Google Fonts)", pkg: "@fontsource/tajawal" },
  { family: "Lalezar", label: "لاله‌زار", license: "SIL OFL 1.1", source: "github.com/BornaIz/Lalezar", pkg: "@fontsource/lalezar" },
] as const;

export type StockBackground = {
  id: string;
  label: string;
  kind: "image" | "video" | "motion";
  src?: string;
  /** procedural animation id (kind === "motion") */
  motion?: string;
  base?: [string, string];
  group?: string;
  palette: PaletteTag;
  source: string;
  license: string;
  thumb?: string;
};

const GENERATED = { source: "صورة مولّدة بالذكاء الاصطناعي خصيصاً للمشروع (بلا أشخاص أو نصوص)", license: "ملك المشروع" };
const PROCEDURAL = { source: "رسم برمجي داخل التطبيق (Canvas) — يعمل دون إنترنت", license: "ملك المشروع" };

/** 13 Photographic backgrounds shipped with the app, so nothing is fetched at design time. */
export const STOCK_IMAGES: StockBackground[] = [
  { id: "lapis-dome", label: "قبة اللازورد", src: "/backgrounds/mosque-arches.jpg", kind: "image", palette: "lapis", ...GENERATED },
  { id: "golden-courtyard", label: "فناء الأندلس الذهبي", src: "/backgrounds/dunes-night.jpg", kind: "image", palette: "gold", ...GENERATED },
  { id: "emerald-cosmos", label: "شفق زمردي", src: "/backgrounds/geometric-emerald.jpg", kind: "image", palette: "emerald", ...GENERATED },
  { id: "dunes", label: "ليل الصحراء", src: "/backgrounds/dunes-night.jpg", kind: "image", palette: "night", ...GENERATED },
  { id: "arches", label: "أروقة المسجد", src: "/backgrounds/mosque-arches.jpg", kind: "image", palette: "gold", ...GENERATED },
  { id: "lantern", label: "فانوس رمضان", src: "/backgrounds/lantern.jpg", kind: "image", palette: "gold", ...GENERATED },
  { id: "geo", label: "زخرفة زمردية", src: "/backgrounds/geometric-emerald.jpg", kind: "image", palette: "emerald", ...GENERATED },
  { id: "dawn", label: "غيوم الفجر", src: "/backgrounds/clouds-dawn.jpg", kind: "image", palette: "dawn", ...GENERATED },
  { id: "paper", label: "ورق مخطوطة", src: "/backgrounds/paper.jpg", kind: "image", palette: "minimal", ...GENERATED },
  { id: "sunrise", label: "شروق الجبال", src: "/backgrounds/sunrise-mountains.jpg", kind: "image", palette: "dawn", ...GENERATED },
  { id: "milky", label: "درب التبانة", src: "/backgrounds/milky-way.jpg", kind: "image", palette: "night", ...GENERATED },
  { id: "marble", label: "رخام زمردي", src: "/backgrounds/marble-emerald.jpg", kind: "image", palette: "emerald", ...GENERATED },
  { id: "bokeh", label: "أنوار ذهبية", src: "/backgrounds/bokeh-gold.jpg", kind: "image", palette: "gold", ...GENERATED },
];

export const STOCK_VIDEOS: StockBackground[] = (
  [
    [12356527, "سحب بيضاء", "Dmitry Marchenkov", "dawn"],
    [11325211, "سماء وغيوم", "Dmitry Marchenkov", "lapis"],
    [12160331, "غيوم زرقاء", "Dmitry Marchenkov", "lapis"],
  ] as const
).map(([id, label, by, palette]) => ({
  id: `v${id}`,
  label,
  kind: "video" as const,
  palette,
  src: `https://videos.pexels.com/video-files/${id}/${id}-hd_1080_1920_30fps.mp4`,
  thumb: `https://images.pexels.com/videos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=240&w=135`,
  source: `Pexels — ${by} (pexels.com/video/${id})`,
  license: "Pexels License",
}));

function inferMotionPalette(group: string, base: [string, string]): PaletteTag {
  const g = group.toLowerCase();
  if (g.includes("ماء") || g.includes("نور") && base[0].includes("0b")) return "emerald";
  const r = parseInt(base[0].slice(1, 3), 16) || 0;
  const gr = parseInt(base[0].slice(3, 5), 16) || 0;
  const b = parseInt(base[0].slice(5, 7), 16) || 0;
  if (r > 170 && gr > 155 && b > 120) return "minimal";
  if (r > 150 && b < 110) return "gold";
  if (r > 140 && gr > 110) return "dawn";
  if (gr > r + 15 && gr >= b) return "emerald";
  if (b > r + 20 && b > gr + 10) return "lapis";
  return "night";
}

/** 34 animated backgrounds drawn by the renderer itself. */
export const STOCK_MOTION: StockBackground[] = MOTION.map((m) => ({
  id: `m-${m.id}`,
  label: m.label,
  kind: "motion" as const,
  motion: m.id,
  base: m.base,
  group: m.group,
  palette: inferMotionPalette(m.group, m.base),
  ...PROCEDURAL,
}));

export const STOCK: StockBackground[] = [...STOCK_IMAGES, ...STOCK_MOTION, ...STOCK_VIDEOS];

export const PALETTE_LABELS: Record<PaletteTag, string> = {
  emerald: "زمردي إسلامي",
  gold: "ذهبي دافئ",
  lapis: "لازوردي ملكي",
  night: "ليلي هادئ",
  dawn: "فجري مشرق",
  minimal: "ورقي ومخطوط",
};

/** Verse-by-verse recitations served by the Islamic Network CDN (AlQuran.cloud). */
export const RECITERS = [
  { id: "ar.alafasy", name: "مشاري راشد العفاسي", bitrate: 128, style: "عذب ومؤثر", sampleAyah: 1 },
  { id: "ar.husary", name: "محمود خليل الحصري", bitrate: 128, style: "مرتل متقن", sampleAyah: 1 },
  { id: "ar.minshawi", name: "محمد صديق المنشاوي", bitrate: 128, style: "خاشع باكي", sampleAyah: 1 },
  { id: "ar.abdulbasitmurattal", name: "عبد الباسط عبد الصمد", bitrate: 192, style: "ذهبي مهيب", sampleAyah: 1 },
  { id: "ar.mahermuaiqly", name: "ماهر المعيقلي", bitrate: 128, style: "هادئ رقيق", sampleAyah: 1 },
  { id: "ar.hudhaify", name: "علي الحذيفي", bitrate: 128, style: "مدني خاشع", sampleAyah: 1 },
  { id: "ar.ahmedajamy", name: "أحمد بن علي العجمي", bitrate: 128, style: "سريع واضح", sampleAyah: 1 },
  { id: "ar.abdurrahmaansudais", name: "عبد الرحمن السديس", bitrate: 192, style: "حرم مكي", sampleAyah: 1 },
  { id: "ar.shaatree", name: "أبو بكر الشاطري", bitrate: 128, style: "هادئ", sampleAyah: 1 },
  { id: "ar.muhammadayyoub", name: "محمد أيوب", bitrate: 128, style: "مدني", sampleAyah: 1 },
  { id: "ar.muhammadjibreel", name: "محمد جبريل", bitrate: 128, style: "خاشع", sampleAyah: 1 },
  { id: "ar.hanirifai", name: "هاني الرفاعي", bitrate: 192, style: "مؤثر", sampleAyah: 1 },
  { id: "ar.abdullahbasfar", name: "عبد الله بصفر", bitrate: 192, style: "واضح", sampleAyah: 1 },
] as const;

export const AUDIO_LICENSE = "تلاوات Islamic Network (cdn.islamic.network) — للاستخدام الشخصي والتعليمي غير التجاري وفق شروط alquran.cloud";

export const CATEGORIES = [
  { id: "general", label: "عام" },
  { id: "ramadan", label: "رمضان" },
  { id: "friday", label: "الجمعة" },
  { id: "eid", label: "العيد" },
  { id: "adhkar", label: "أذكار" },
  { id: "dua", label: "أدعية قرآنية" },
  { id: "patience", label: "الصبر والطمأنينة" },
] as const;

/** References only. The words themselves always come from the Quran source files. */
export const CURATED: Record<string, [number, number, number][]> = {
  general: [
    [94, 5, 6], [13, 28, 28], [65, 3, 3], [2, 152, 152], [39, 53, 53], [3, 139, 139], [50, 16, 16],
    [2, 255, 255], [55, 13, 13], [14, 7, 7], [16, 97, 97], [29, 69, 69], [3, 159, 159],
  ],
  ramadan: [[2, 183, 183], [2, 185, 185], [97, 1, 5], [2, 186, 186], [2, 184, 184]],
  friday: [[62, 9, 10], [33, 56, 56], [62, 9, 9], [62, 10, 10], [17, 79, 79]],
  eid: [[2, 185, 185], [10, 58, 58], [14, 7, 7], [93, 5, 5]],
  adhkar: [[33, 41, 42], [13, 28, 28], [2, 152, 152], [63, 9, 9], [2, 286, 286], [20, 114, 114]],
  dua: [
    [2, 201, 201], [3, 8, 8], [14, 40, 41], [20, 25, 28], [25, 74, 74], [20, 114, 114], [23, 118, 118],
    [59, 10, 10], [7, 23, 23], [21, 87, 87], [28, 24, 24], [18, 10, 10],
  ],
  patience: [[2, 153, 153], [94, 5, 6], [39, 10, 10], [2, 286, 286], [65, 2, 3], [12, 87, 87], [11, 115, 115], [16, 127, 127]],
};

/** Curated consecutive verse passages for multi-scene narrative reels! */
export const SEQUENTIAL_PASSAGES: { label: string; surah: number; from: number; to: number; theme: string }[] = [
  { label: "سورة الشرح (الفرج واليسر)", surah: 94, from: 1, to: 6, theme: "patience" },
  { label: "سورة الضحى (الرحمة والأمل)", surah: 93, from: 1, to: 6, theme: "patience" },
  { label: "سورة القدر (ليلة القدر)", surah: 97, from: 1, to: 5, theme: "ramadan" },
  { label: "سورة العصر (قيمة الوقت)", surah: 103, from: 1, to: 3, theme: "general" },
  { label: "سورة الإخلاص", surah: 112, from: 1, to: 4, theme: "general" },
  { label: "آيات الصبر والتوكل (البقرة 152-156)", surah: 2, from: 152, to: 156, theme: "patience" },
  { label: "آيات الدعاء والاستجابة (البقرة 185-186)", surah: 2, from: 185, to: 186, theme: "ramadan" },
  { label: "آيات الجمعة (الجمعة 9-10)", surah: 62, from: 9, to: 10, theme: "friday" },
  { label: "آيات الفلاح (المؤمنون 1-5)", surah: 23, from: 1, to: 5, theme: "general" },
  { label: "آيات السكينة (الرعد 28-29)", surah: 13, from: 28, to: 29, theme: "adhkar" },
];

/** Supplications quoted directly from the Quran (references only). */
export const QURAN_DUAS: [number, number, number][] = [
  [2, 127, 128], [2, 201, 201], [2, 250, 250], [2, 286, 286], [3, 8, 8], [3, 16, 16], [3, 53, 53], [3, 193, 194],
  [7, 23, 23], [7, 126, 126], [10, 85, 86], [14, 40, 41], [17, 24, 24], [18, 10, 10], [20, 25, 28], [20, 114, 114],
  [21, 83, 83], [21, 87, 87], [21, 89, 89], [23, 97, 98], [23, 118, 118], [25, 74, 74], [26, 83, 85], [27, 19, 19],
  [28, 24, 24], [46, 15, 15], [59, 10, 10], [60, 4, 5], [66, 8, 8], [71, 28, 28],
];

export const ORNAMENTS = [
  { id: "frame-double", label: "إطار مزدوج", full: true },
  { id: "frame-arch", label: "محراب", full: true },
  { id: "frame-corners", label: "زوايا مذهّبة", full: true },
  { id: "divider-star", label: "فاصل نجمة", full: false },
  { id: "divider-dots", label: "فاصل نقاط", full: false },
  { id: "divider-wave", label: "فاصل مموج", full: false },
  { id: "star8", label: "نجمة ثمانية", full: false },
  { id: "rosette", label: "وردة هندسية", full: false },
  { id: "crescent", label: "هلال", full: false },
  { id: "lantern", label: "فانوس", full: false },
  { id: "mosque", label: "مسجد", full: false },
  { id: "panel", label: "لوحة خلفية", full: false },
] as const;

export const VIDEO_RESOLUTIONS = [
  { id: "4k" as const, label: "4K فائق", note: "أعلى دقة للأرشفة والشاشات", scale: 2 },
  { id: "1080p" as const, label: "1080p عالي", note: "مثالي لـ Reels وTikTok وShorts", scale: 1 },
  { id: "720p" as const, label: "720p متوازن", note: "تصدير سريع وحجم مناسب", scale: 2 / 3 },
  { id: "480p" as const, label: "480p خفيف", note: "مثالي لواتساب وتليجرام", scale: 4 / 9 },
];

export const VIDEO_QUALITY_PROFILES: {
  id: string;
  label: string;
  badge: string;
  desc: string;
  options: Partial<ReelExportOptions>;
}[] = [
  {
    id: "whatsapp",
    label: "خفيفة",
    badge: "720p",
    desc: "للواتساب، حجم صغير",
    options: { resolution: "720p", fps: 24, bitrateMbps: 4, audioBitrateKbps: 96, format: "auto" },
  },
  {
    id: "reels",
    label: "عالية",
    badge: "1080p",
    desc: "مناسبة للنشر (موصى بها)",
    options: { resolution: "1080p", fps: 30, bitrateMbps: 12, audioBitrateKbps: 192, format: "auto" },
  },
  {
    id: "archive4k",
    label: "فائقة",
    badge: "4K",
    desc: "أعلى دقة، ملف أكبر",
    options: { resolution: "4k", fps: 30, bitrateMbps: 24, audioBitrateKbps: 256, format: "auto" },
  },
];

export const DEFAULT_EXPORT_OPTIONS: ReelExportOptions = {
  resolution: "1080p",
  fps: 30,
  bitrateMbps: 12,
  format: "auto",
  audioBitrateKbps: 192,
  includeAudio: true,
  coverSceneIndex: 0,
};
