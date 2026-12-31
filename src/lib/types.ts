export type Filter = "none" | "warm" | "cool" | "mono" | "sepia" | "vivid";

export type CameraMotion = "none" | "zoom-in" | "zoom-out" | "pan-right" | "pan-left" | "drift";

export type PaletteTag = "emerald" | "night" | "dawn" | "gold" | "lapis" | "minimal";

export type Background = {
  type: "color" | "gradient" | "image" | "video" | "motion";
  color: string;
  color2: string;
  angle: number;
  src?: string;
  dim: number; // 0..0.9
  blur: number; // px at 1080 wide
  filter: Filter;
  pattern: "none" | "stars" | "grid" | "dots";
  /** id of a procedural animated background (see lib/animated-bg.ts) */
  motion?: string;
  /** subtle radial darkening at frame edges for readable calligraphy */
  vignette?: number; // 0..0.85
  /** soft translucent backdrop behind text */
  scrim?: number; // 0..0.7
  /** smooth Ken Burns camera drift on photos/videos in reels */
  camera?: CameraMotion;
  credit?: string;
};

/** Points at verbatim religious text. The server regenerates the text from this. */
export type SourceRef =
  | { t: "ayah"; surah: number; from: number; to: number; script: "uthmani" | "imlai"; wordFrom?: number; wordTo?: number }
  | { t: "hadith"; id: number; part: "full" | "matn"; wordFrom?: number; wordTo?: number };

type Base = {
  id: string;
  /** centre point, in document pixels */
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  opacity: number;
  locked: boolean;
};

export type TextLayer = Base & {
  type: "text";
  role: "free" | "ayah" | "hadith" | "meta";
  ref?: SourceRef;
  text: string;
  font: string;
  size: number;
  weight: 400 | 700;
  color: string;
  gradient: string | null; // second colour of a vertical gradient
  align: "right" | "center" | "left";
  lineHeight: number;
  shadow: number;
  shadowColor: string;
  stroke: number;
  strokeColor: string;
};

export type ImageLayer = Base & { type: "image"; src: string; radius: number; tint?: string };
export type ShapeLayer = Base & { type: "shape"; shape: string; color: string; thickness: number };
export type Layer = TextLayer | ImageLayer | ShapeLayer;

export type Page = { width: number; height: number; background: Background; layers: Layer[] };

export type ImageDoc = Page & { v: 1; kind: "image" };

export type Transition = "none" | "fade" | "slide" | "zoom";
export type Animation = "none" | "fade" | "rise" | "words" | "zoom" | "glow";

export type Scene = {
  id: string;
  duration: number; // seconds
  background: Background;
  layers: Layer[];
  /** recitation clip for this scene, with the fraction of the file that it covers */
  clip?: { src: string; start: number; end: number };
};

export type AudioSettings = {
  type: "none" | "recitation" | "upload";
  reciter: string;
  src?: string;
  name?: string;
  volume?: number; // 0..1.5 (default 1)
  fadeIn?: number; // seconds 0..3
  fadeOut?: number; // seconds 0..3
};

export type ReelDoc = {
  v: 1;
  kind: "reel";
  width: number;
  height: number;
  scenes: Scene[];
  audio: AudioSettings;
  transition: Transition;
  animation: Animation;
};

export type Doc = ImageDoc | ReelDoc;

export type ContentPayload = {
  ref: SourceRef;
  text: string;
  meta: string;
  words: number;
};

/** Video export quality & encoding parameters chosen before download */
export type ReelExportOptions = {
  resolution: "4k" | "1080p" | "720p" | "480p";
  fps: 24 | 30 | 60;
  bitrateMbps: number; // 2..28
  format: "auto" | "mp4" | "webm";
  audioBitrateKbps: 96 | 128 | 192 | 256;
  includeAudio: boolean;
  coverSceneIndex: number;
};

/** Image export quality parameters chosen before download */
export type ImageExportOptions = {
  scale: 1 | 1.5 | 2;
  format: "png" | "jpeg" | "webp";
  quality: number; // 0.6..1
};
