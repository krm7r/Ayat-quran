import { drawMotion } from "./animated-bg";
import type { Animation, Background, CameraMotion, Layer, Page, ShapeLayer, TextLayer } from "./types";

export type Images = (src: string, kind: "image" | "video") => CanvasImageSource | null;
export type Motion = { t: number; duration: number; animation: Animation };
type Ctx = CanvasRenderingContext2D;

const FILTERS: Record<string, string> = {
  none: "",
  warm: "sepia(.3) saturate(1.3)",
  cool: "hue-rotate(15deg) saturate(.85) brightness(1.02)",
  mono: "grayscale(1)",
  sepia: "sepia(.85)",
  vivid: "saturate(1.55) contrast(1.08)",
};
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => 1 - (1 - clamp(v)) ** 3;

function sizeOf(img: CanvasImageSource): [number, number] {
  if (img instanceof HTMLVideoElement) return [img.videoWidth, img.videoHeight];
  if (img instanceof HTMLImageElement) return [img.naturalWidth, img.naturalHeight];
  const s = img as HTMLCanvasElement;
  return [s.width, s.height];
}

function cameraTransform(camera: CameraMotion | undefined, progress: number): { zoom: number; dx: number; dy: number } {
  const p = clamp(progress);
  switch (camera) {
    case "zoom-in":
      return { zoom: 1 + 0.1 * p, dx: 0, dy: 0 };
    case "zoom-out":
      return { zoom: 1.12 - 0.1 * p, dx: 0, dy: 0 };
    case "pan-right":
      return { zoom: 1.1, dx: (0.5 - p) * 0.08, dy: 0 };
    case "pan-left":
      return { zoom: 1.1, dx: (p - 0.5) * 0.08, dy: 0 };
    case "drift":
      return { zoom: 1.07 + 0.03 * Math.sin(p * Math.PI), dx: Math.sin(p * Math.PI * 2) * 0.025, dy: Math.cos(p * Math.PI) * 0.015 };
    default:
      return { zoom: 1, dx: 0, dy: 0 };
  }
}

export function drawBackground(ctx: Ctx, bg: Background, W: number, H: number, get: Images, motion?: Motion) {
  ctx.save();
  if (bg.type === "color") ctx.fillStyle = bg.color;
  else {
    const a = (bg.angle * Math.PI) / 180;
    const r = (Math.abs(Math.sin(a)) * W + Math.abs(Math.cos(a)) * H) / 2;
    const g = ctx.createLinearGradient(
      W / 2 - Math.sin(a) * r,
      H / 2 - Math.cos(a) * r,
      W / 2 + Math.sin(a) * r,
      H / 2 + Math.cos(a) * r,
    );
    g.addColorStop(0, bg.color);
    g.addColorStop(1, bg.color2);
    ctx.fillStyle = g;
  }
  ctx.fillRect(0, 0, W, H);

  // Animated backgrounds are drawn from the clock, so PNG and MP4 frames match the preview.
  if (bg.type === "motion") drawMotion(ctx, bg.motion, W, H, motion?.t ?? 0);

  if ((bg.type === "image" || bg.type === "video") && bg.src) {
    const img = get(bg.src, bg.type);
    const [iw, ih] = img ? sizeOf(img) : [0, 0];
    if (img && iw && ih) {
      const progress = motion ? motion.t / Math.max(0.5, motion.duration) : 0;
      const cam = motion ? cameraTransform(bg.camera ?? (bg.type === "image" ? "zoom-in" : "none"), progress) : { zoom: 1, dx: 0, dy: 0 };
      const pad = bg.blur * 2.5 + Math.max(W, H) * 0.06;
      const scale = Math.max((W + pad * 2) / iw, (H + pad * 2) / ih) * cam.zoom;
      const filter = `${bg.blur ? `blur(${bg.blur}px)` : ""} ${FILTERS[bg.filter] ?? ""}`.trim();
      if (filter) ctx.filter = filter;
      ctx.drawImage(
        img,
        (W - iw * scale) / 2 + cam.dx * W,
        (H - ih * scale) / 2 + cam.dy * H,
        iw * scale,
        ih * scale,
      );
      ctx.filter = "none";
    }
  }

  if (bg.dim > 0) {
    ctx.fillStyle = `rgba(3,10,14,${bg.dim})`;
    ctx.fillRect(0, 0, W, H);
  }

  if (bg.vignette && bg.vignette > 0) {
    const maxR = Math.hypot(W / 2, H / 2);
    const vg = ctx.createRadialGradient(W / 2, H / 2, maxR * 0.25, W / 2, H / 2, maxR);
    vg.addColorStop(0, "rgba(3,10,14,0)");
    vg.addColorStop(1, `rgba(3,10,14,${Math.min(0.85, bg.vignette)})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  }

  if (bg.scrim && bg.scrim > 0) {
    const m = Math.min(W, H);
    const sg = ctx.createRadialGradient(W / 2, H * 0.49, m * 0.08, W / 2, H * 0.49, Math.max(W, H) * 0.48);
    sg.addColorStop(0, `rgba(4,12,16,${Math.min(0.7, bg.scrim)})`);
    sg.addColorStop(0.68, `rgba(4,12,16,${Math.min(0.4, bg.scrim * 0.5)})`);
    sg.addColorStop(1, "rgba(4,12,16,0)");
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, W, H);
  }

  if (bg.pattern !== "none") drawPattern(ctx, bg.pattern, W, H);
  ctx.restore();
}

function star(ctx: Ctx, x: number, y: number, r: number) {
  for (const turn of [0, Math.PI / 4]) {
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = turn + (i * Math.PI) / 2;
      ctx[i ? "lineTo" : "moveTo"](x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.stroke();
  }
}

function drawPattern(ctx: Ctx, pattern: Background["pattern"], W: number, H: number) {
  ctx.strokeStyle = ctx.fillStyle = "rgba(231,205,140,.14)";
  ctx.lineWidth = 2;
  if (pattern === "stars") {
    for (let y = 0; y <= H; y += 180) for (let x = 0; x <= W; x += 180) star(ctx, x, y, 70);
  } else if (pattern === "grid") {
    for (let d = -H; d < W + H; d += 110) {
      ctx.beginPath();
      ctx.moveTo(d, 0);
      ctx.lineTo(d + H, H);
      ctx.moveTo(d, 0);
      ctx.lineTo(d - H, H);
      ctx.stroke();
    }
  } else {
    for (let i = 0; i < 90; i++) {
      ctx.beginPath();
      ctx.arc((((i * 173 + 49) % 991) / 991) * W, (((i * 263 + 31) % 997) / 997) * H, 2 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function wrapWords(measure: (s: string) => number, text: string, width: number): string[][] {
  const lines: string[][] = [];
  for (const paragraph of text.split("\n")) {
    let line: string[] = [];
    for (const word of paragraph.split(/ +/).filter(Boolean)) {
      if (line.length && measure([...line, word].join(" ")) > width) {
        lines.push(line);
        line = [word];
      } else line.push(word);
    }
    lines.push(line);
  }
  return lines;
}

/** Lines are drawn whole, so letter joining and tashkeel are shaped by the browser. */
function drawText(ctx: Ctx, l: TextLayer, motion?: Motion) {
  if (!l.text) return;
  let size = l.size;
  let lines: string[][] = [];
  const measure = (s: string) => ctx.measureText(s).width;
  for (;;) {
    ctx.font = `${l.weight} ${size}px "${l.font}", "Amiri", serif`;
    lines = wrapWords(measure, l.text, l.w);
    const fits = lines.length * size * l.lineHeight <= l.h && lines.every((line) => measure(line.join(" ")) <= l.w);
    if (fits || size <= 12) break;
    size *= 0.95;
  }
  const lh = size * l.lineHeight;
  const top = -(lines.length * lh) / 2;
  ctx.direction = "rtl";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  if (l.gradient) {
    const g = ctx.createLinearGradient(0, top, 0, -top);
    g.addColorStop(0, l.color);
    g.addColorStop(1, l.gradient);
    ctx.fillStyle = g;
  } else ctx.fillStyle = l.color;

  const glowPulse =
    motion?.animation === "glow" && l.role !== "meta"
      ? 10 + 24 * (0.5 + 0.5 * Math.sin(motion.t * 3.1))
      : 0;

  const paint = (text: string, x: number, y: number) => {
    if (l.stroke > 0) {
      ctx.strokeStyle = l.strokeColor;
      ctx.lineWidth = l.stroke * 2;
      ctx.strokeText(text, x, y);
    }
    const effectiveShadow = Math.max(l.shadow, glowPulse);
    ctx.shadowColor = effectiveShadow ? (glowPulse > 0 ? l.gradient ?? l.color : l.shadowColor) : "transparent";
    ctx.shadowBlur = effectiveShadow;
    ctx.shadowOffsetY = glowPulse > 0 ? 0 : l.shadow / 4;
    ctx.fillText(text, x, y);
    ctx.shadowColor = "transparent";
  };

  const reveal = motion?.animation === "words" && l.role !== "meta";
  const total = lines.reduce((n, line) => n + line.length, 0);
  const shown = reveal ? (motion.t / Math.max(0.4, motion.duration * 0.82)) * total : total;
  let index = 0;
  const baseAlpha = ctx.globalAlpha;
  lines.forEach((words, i) => {
    const y = top + lh * (i + 0.5);
    const line = words.join(" ");
    const width = measure(line);
    const center = l.align === "center" ? 0 : l.align === "right" ? (l.w - width) / 2 : -(l.w - width) / 2;
    if (!reveal) {
      ctx.textAlign = "center";
      paint(line, center, y);
      return;
    }
    ctx.textAlign = "right";
    let cursor = center + width / 2;
    for (const word of words) {
      const alpha = clamp((shown - index++) * 1.5 + 0.2);
      ctx.globalAlpha = baseAlpha * Math.max(alpha, 0.04);
      paint(word, cursor, y);
      cursor -= measure(`${word} `);
    }
    ctx.globalAlpha = baseAlpha;
  });
}

function drawShape(ctx: Ctx, l: ShapeLayer) {
  const { w, h, thickness: t } = l;
  const x = -w / 2,
    y = -h / 2,
    r = Math.min(w, h) / 2;
  ctx.strokeStyle = ctx.fillStyle = l.color;
  ctx.lineWidth = t;
  const line = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  const circle = (cx: number, cy: number, rad: number, fill = false) => {
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx[fill ? "fill" : "stroke"]();
  };

  switch (l.shape) {
    case "panel":
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, Math.min(48, r));
      ctx.fill();
      break;
    case "frame-double":
      ctx.strokeRect(x, y, w, h);
      ctx.lineWidth = t / 2.5;
      ctx.strokeRect(x + t * 4, y + t * 4, w - t * 8, h - t * 8);
      for (const [cx, cy] of [
        [x, y],
        [-x, y],
        [x, -y],
        [-x, -y],
      ])
        star(ctx, cx, cy, t * 6);
      break;
    case "frame-arch": {
      const shoulder = y + Math.min(h * 0.28, w * 0.5);
      for (const inset of [0, t * 5]) {
        ctx.beginPath();
        ctx.moveTo(x + inset, -y - inset);
        ctx.lineTo(x + inset, shoulder);
        ctx.bezierCurveTo(x + inset, y + (shoulder - y) * 0.35, -w * 0.18, y + inset + (shoulder - y) * 0.35, 0, y + inset);
        ctx.bezierCurveTo(w * 0.18, y + inset + (shoulder - y) * 0.35, -x - inset, y + (shoulder - y) * 0.35, -x - inset, shoulder);
        ctx.lineTo(-x - inset, -y - inset);
        ctx.closePath();
        ctx.stroke();
      }
      break;
    }
    case "frame-corners": {
      const s = Math.min(w, h) * 0.16;
      for (const [sx, sy] of [
        [1, 1],
        [-1, 1],
        [1, -1],
        [-1, -1],
      ]) {
        ctx.save();
        ctx.scale(sx, sy);
        line(x, y, x + s, y);
        line(x, y, x, y + s);
        line(x + t * 4, y + t * 4, x + s * 0.6, y + t * 4);
        line(x + t * 4, y + t * 4, x + t * 4, y + s * 0.6);
        star(ctx, x + t * 10, y + t * 10, t * 3.5);
        ctx.restore();
      }
      break;
    }
    case "divider-star":
      line(x, 0, -h, 0);
      line(h, 0, -x, 0);
      star(ctx, 0, 0, h / 2);
      circle(x, 0, t * 1.5, true);
      circle(-x, 0, t * 1.5, true);
      break;
    case "divider-dots":
      for (let i = -3; i <= 3; i++) circle((i * w) / 7, 0, (h / 4) * (1 - Math.abs(i) / 5), true);
      break;
    case "divider-wave":
      ctx.beginPath();
      for (let px = 0; px <= w; px += 4) ctx[px ? "lineTo" : "moveTo"](x + px, Math.sin((px / w) * Math.PI * 10) * (h / 3));
      ctx.stroke();
      break;
    case "star8":
      star(ctx, 0, 0, r);
      star(ctx, 0, 0, r * 0.62);
      circle(0, 0, r * 0.25);
      break;
    case "rosette":
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        circle(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45, r * 0.45);
      }
      circle(0, 0, r);
      break;
    case "crescent":
      ctx.beginPath();
      ctx.arc(0, 0, r, Math.PI * 0.32, Math.PI * 1.68);
      ctx.bezierCurveTo(-r * 0.35, -r * 0.6, -r * 0.35, r * 0.6, Math.cos(Math.PI * 0.32) * r, Math.sin(Math.PI * 0.32) * r);
      ctx.fill();
      star(ctx, r * 0.45, 0, r * 0.2);
      break;
    case "lantern":
      line(0, y, 0, y + h * 0.16);
      circle(0, y + h * 0.19, h * 0.03);
      ctx.beginPath();
      ctx.moveTo(-w * 0.22, y + h * 0.36);
      ctx.quadraticCurveTo(0, y + h * 0.14, w * 0.22, y + h * 0.36);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-w * 0.3, y + h * 0.39);
      ctx.lineTo(w * 0.3, y + h * 0.39);
      ctx.lineTo(w * 0.42, y + h * 0.58);
      ctx.lineTo(w * 0.22, y + h * 0.84);
      ctx.lineTo(-w * 0.22, y + h * 0.84);
      ctx.lineTo(-w * 0.42, y + h * 0.58);
      ctx.closePath();
      ctx.stroke();
      line(0, y + h * 0.39, 0, y + h * 0.84);
      line(-w * 0.15, y + h * 0.39, -w * 0.2, y + h * 0.58);
      line(w * 0.15, y + h * 0.39, w * 0.2, y + h * 0.58);
      ctx.fillRect(-w * 0.26, y + h * 0.86, w * 0.52, h * 0.05);
      circle(0, y + h * 0.95, h * 0.03, true);
      break;
    case "mosque": {
      const base = -y;
      ctx.beginPath();
      ctx.moveTo(-w * 0.28, base);
      ctx.lineTo(-w * 0.28, base - h * 0.32);
      ctx.bezierCurveTo(-w * 0.34, base - h * 0.62, -w * 0.02, base - h * 0.68, 0, base - h * 0.86);
      ctx.bezierCurveTo(w * 0.02, base - h * 0.68, w * 0.34, base - h * 0.62, w * 0.28, base - h * 0.32);
      ctx.lineTo(w * 0.28, base);
      ctx.closePath();
      ctx.fill();
      for (const mx of [-w * 0.44, w * 0.38]) {
        ctx.fillRect(mx, base - h * 0.72, w * 0.06, h * 0.72);
        ctx.beginPath();
        ctx.moveTo(mx - w * 0.01, base - h * 0.72);
        ctx.lineTo(mx + w * 0.03, base - h * 0.94);
        ctx.lineTo(mx + w * 0.07, base - h * 0.72);
        ctx.fill();
      }
      ctx.fillRect(x, base - h * 0.06, w, h * 0.06);
      break;
    }
  }
}

export function drawLayer(ctx: Ctx, l: Layer, get: Images, motion?: Motion) {
  ctx.save();
  let alpha = l.opacity,
    dy = 0,
    scale = 1;
  if (motion && l.type === "text") {
    const p = ease(motion.t / 0.9);
    if (motion.animation === "fade" || motion.animation === "glow") alpha *= p;
    if (motion.animation === "rise") {
      alpha *= p;
      dy = (1 - p) * 80;
    }
    if (motion.animation === "zoom") {
      alpha *= p;
      scale = 0.86 + 0.14 * p;
    }
  }
  ctx.translate(l.x, l.y + dy);
  ctx.rotate((l.rotation * Math.PI) / 180);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;
  if (l.type === "text") drawText(ctx, l, motion);
  else if (l.type === "shape") drawShape(ctx, l);
  else {
    const img = get(l.src, "image");
    const [iw, ih] = img ? sizeOf(img) : [0, 0];
    if (img && iw) {
      ctx.beginPath();
      ctx.roundRect(-l.w / 2, -l.h / 2, l.w, l.h, (l.radius / 100) * Math.min(l.w, l.h));
      ctx.clip();
      const s = Math.max(l.w / iw, l.h / ih);
      ctx.drawImage(img, (-iw * s) / 2, (-ih * s) / 2, iw * s, ih * s);
    }
  }
  ctx.restore();
}

/** الإطارات والزخارف لا تخرج عن حدود الصفحة */
function inside<T extends Layer>(l: T, page: Page): T {
  const w = Math.min(l.w, page.width * 0.96);
  const h = Math.min(l.h, page.height * 0.96);
  const clamp = (v: number, size: number, max: number) => Math.min(max - size / 2, Math.max(size / 2, v));
  return { ...l, w, h, x: clamp(l.x, w, page.width), y: clamp(l.y, h, page.height) };
}

export function renderPage(ctx: Ctx, page: Page, get: Images, motion?: Motion) {
  drawBackground(ctx, page.background, page.width, page.height, get, motion);
  for (const layer of page.layers) drawLayer(ctx, layer.type === "shape" ? inside(layer, page) : layer, get, motion);
}
