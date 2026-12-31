import { renderPage, type Images } from "./render";
import type { ReelDoc } from "./types";

const FADE = 0.45;

export function sceneAt(doc: ReelDoc, time: number) {
  let start = 0;
  for (let i = 0; i < doc.scenes.length; i++) {
    const d = doc.scenes[i].duration;
    if (time < start + d || i === doc.scenes.length - 1) return { index: i, local: Math.max(0, time - start), start };
    start += d;
  }
  return { index: 0, local: 0, start: 0 };
}

let scratch: HTMLCanvasElement | null = null;

/** Draws the reel at `time`, including the transition from the previous scene. */
export function drawReelFrame(ctx: CanvasRenderingContext2D, doc: ReelDoc, time: number, get: Images) {
  const { index, local } = sceneAt(doc, time);
  const { width, height } = doc;
  const k = ctx.canvas.width / width;
  const page = (i: number) => {
    const { background, layers } = doc.scenes[i];
    if (k === 1) return { width, height, background, layers };
    return {
      width,
      height,
      background: { ...background, blur: background.blur * k },
      layers: layers.map((l) => (l.type === "text" ? { ...l, shadow: l.shadow * k } : l)),
    };
  };
  const motion = (i: number, t: number) => ({ t, duration: doc.scenes[i].duration, animation: doc.animation });
  const p = index > 0 && doc.transition !== "none" ? Math.min(1, local / FADE) : 1;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  if (p >= 1) return renderPage(ctx, page(index), get, motion(index, local));

  scratch ??= document.createElement("canvas");
  if (scratch.width !== ctx.canvas.width) scratch.width = ctx.canvas.width;
  if (scratch.height !== ctx.canvas.height) scratch.height = ctx.canvas.height;
  const other = scratch.getContext("2d")!;
  other.setTransform(k, 0, 0, k, 0, 0);
  renderPage(ctx, page(index - 1), get, motion(index - 1, doc.scenes[index - 1].duration));
  renderPage(other, page(index), get, motion(index, local));
  ctx.save();
  if (doc.transition === "slide") ctx.drawImage(scratch, -(1 - p) * width, 0, width, height);
  else {
    ctx.globalAlpha = p;
    const s = doc.transition === "zoom" ? 0.85 + 0.15 * p : 1;
    ctx.drawImage(scratch, (width - width * s) / 2, (height - height * s) / 2, width * s, height * s);
  }
  ctx.restore();
}
