"use client";

import { RotateCw } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { getMedia, getVideo, useMedia } from "@/lib/media";
import { drawBackground, renderPage } from "@/lib/render";
import type { Layer, Page } from "@/lib/types";

type Props = {
  page: Page;
  selected: string | null;
  onSelect: (id: string | null) => void;
  onLayer: (id: string, patch: Partial<Layer>, key: string) => void;
  maxHeight?: string;
  showSafeZone?: boolean;
};

type Gesture = {
  kind: "move" | "scale" | "rotate" | "width" | "pinch";
  layer: Layer;
  x: number;
  y: number;
  dist: number;
  angle: number;
  key: string;
};

const rotate = (x: number, y: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
};

function hit(layer: Layer, x: number, y: number) {
  const [dx, dy] = rotate(x - layer.x, y - layer.y, -layer.rotation);
  const inside = Math.abs(dx) <= layer.w / 2 && Math.abs(dy) <= layer.h / 2;
  if (layer.type === "shape" && layer.shape.startsWith("frame")) {
    return inside && (Math.abs(dx) > layer.w / 2 - 50 || Math.abs(dy) > layer.h / 2 - 50);
  }
  return inside;
}

export function Stage({ page, selected, onSelect, onLayer, maxHeight = "66vh", showSafeZone = false }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const tick = useMedia([page]);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<Gesture | null>(null);
  const [guides, setGuides] = useState({ v: false, h: false });
  const layer = page.layers.find((l) => l.id === selected);

  useEffect(() => {
    const el = canvas.current!;
    const previewScale = Math.min(1, 1080 / Math.max(page.width, page.height));
    const cw = Math.round(page.width * previewScale);
    const ch = Math.round(page.height * previewScale);
    if (el.width !== cw) el.width = cw;
    if (el.height !== ch) el.height = ch;
    const ctx = el.getContext("2d")!;
    const bg = page.background;
    const animated = bg.type === "motion" || bg.type === "video";

    const scaledPage = (p: Page, t?: number): Page => {
      if (previewScale === 1) return p;
      return {
        ...p,
        background: { ...p.background, blur: p.background.blur * previewScale },
        layers: p.layers.map((l) => (l.type === "text" ? { ...l, shadow: l.shadow * previewScale } : l)),
      };
    };

    if (!animated) {
      ctx.setTransform(previewScale, 0, 0, previewScale, 0, 0);
      renderPage(ctx, scaledPage(page), getMedia);
      return;
    }

    const cache = document.createElement("canvas");
    cache.width = cw;
    cache.height = ch;
    const cctx = cache.getContext("2d")!;
    cctx.setTransform(previewScale, 0, 0, previewScale, 0, 0);
    renderPage(
      cctx,
      scaledPage({
        ...page,
        background: { ...bg, type: "color", color: "rgba(0,0,0,0)", src: undefined, dim: 0, vignette: 0, scrim: 0, pattern: "none" },
      }),
      getMedia,
    );
    const video = bg.type === "video" && bg.src ? getVideo(bg.src) : null;
    video?.play().catch(() => {});
    const start = performance.now();
    let frame = 0;
    let last = -1;
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (now - last < 32) return;
      last = now;
      const t = (now - start) / 1000;
      ctx.setTransform(previewScale, 0, 0, previewScale, 0, 0);
      drawBackground(ctx, bg, page.width, page.height, getMedia, { t, duration: 8, animation: "none" });
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(cache, 0, 0);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      video?.pause();
    };
  }, [page, tick]);

  const point = (e: { clientX: number; clientY: number }) => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * page.width, y: ((e.clientY - r.top) / r.height) * page.height };
  };
  const measure = (l: Layer, p: { x: number; y: number }) => ({
    dist: Math.hypot(p.x - l.x, p.y - l.y),
    angle: (Math.atan2(p.y - l.y, p.x - l.x) * 180) / Math.PI,
  });

  const down = (e: PointerEvent) => {
    const p = point(e);
    pointers.current.set(e.pointerId, p);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const key = `g${Date.now()}`;
    if (pointers.current.size === 2 && layer && !layer.locked) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = {
        kind: "pinch",
        layer,
        ...p,
        dist: Math.hypot(a.x - b.x, a.y - b.y),
        angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
        key,
      };
      return;
    }
    const handle = (e.target as HTMLElement).closest<HTMLElement>("[data-handle]")?.dataset.handle as Gesture["kind"] | undefined;
    const target = handle && layer ? layer : [...page.layers].reverse().find((l) => hit(l, p.x, p.y));
    onSelect(target?.id ?? null);
    gesture.current = target && !target.locked ? { kind: handle ?? "move", layer: target, ...p, ...measure(target, p), key } : null;
  };

  const move = (e: PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    const p = point(e);
    pointers.current.set(e.pointerId, p);
    const g = gesture.current;
    if (!g) return;
    const l = g.layer;
    const scaled = (f: number) => {
      const k = Math.max(0.15, Math.min(6, f));
      return { w: l.w * k, h: l.h * k, ...(l.type === "text" && { size: Math.round(l.size * k) }) };
    };
    let patch: Partial<Layer>;
    if (g.kind === "pinch") {
      const [a, b] = [...pointers.current.values()];
      if (!b) return;
      const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
      patch = { ...scaled(Math.hypot(a.x - b.x, a.y - b.y) / g.dist), rotation: Math.round(l.rotation + angle - g.angle) };
    } else if (g.kind === "scale") patch = scaled(measure(l, p).dist / Math.max(1, g.dist));
    else if (g.kind === "width") patch = { w: Math.max(60, Math.abs(rotate(p.x - l.x, p.y - l.y, -l.rotation)[0]) * 2) };
    else if (g.kind === "rotate") {
      const deg = Math.round(l.rotation + measure(l, p).angle - g.angle);
      patch = { rotation: Math.abs(deg % 90) < 4 ? Math.round(deg / 90) * 90 : deg };
    } else {
      let x = l.x + p.x - g.x,
        y = l.y + p.y - g.y;
      const v = Math.abs(x - page.width / 2) < 16,
        h = Math.abs(y - page.height / 2) < 16;
      if (v) x = page.width / 2;
      if (h) y = page.height / 2;
      setGuides({ v, h });
      patch = { x, y };
    }
    onLayer(l.id, patch, g.key);
  };

  const up = (e: PointerEvent) => {
    pointers.current.delete(e.pointerId);
    gesture.current = null;
    setGuides({ v: false, h: false });
  };

  const pct = (v: number, total: number) => `${(v / total) * 100}%`;
  return (
    <div className="flex justify-center" dir="ltr">
      <div
        className="relative touch-none select-none overflow-hidden rounded-xl shadow-2xl ring-1 ring-gold/25"
        style={{ aspectRatio: `${page.width}/${page.height}`, width: `min(100%, calc(${maxHeight} * ${page.width / page.height}))` }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        <canvas ref={canvas} className="block h-full w-full" aria-label="معاينة التصميم" />
        {guides.v && <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-amber-400" />}
        {guides.h && <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-amber-400" />}

        {/* Reels / TikTok / Shorts Safe Zone Guide Overlay */}
        {showSafeZone && (
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute inset-x-0 top-0 h-[11%] border-b border-dashed border-cyan-400/70 bg-cyan-950/25 flex items-end justify-center pb-1">
              <span className="rounded bg-black/70 px-2 py-0.5 text-[10px] text-cyan-300">منطقة واجهة التطبيق العليا</span>
            </div>
            <div className="absolute inset-x-0 bottom-0 h-[20%] border-t border-dashed border-rose-400/70 bg-rose-950/25 flex items-start justify-center pt-1">
              <span className="rounded bg-black/70 px-2 py-0.5 text-[10px] text-rose-200">منطقة الوصف واسم الحساب (ريلز / تيك توك)</span>
            </div>
            <div className="absolute bottom-[21%] left-2 flex flex-col gap-2 opacity-75">
              <div className="size-7 rounded-full border border-white/60 bg-black/40" />
              <div className="size-7 rounded-full border border-white/60 bg-black/40" />
              <div className="size-7 rounded-full border border-white/60 bg-black/40" />
            </div>
          </div>
        )}

        {layer && (
          <div
            className="pointer-events-none absolute border-2 border-dashed border-amber-400"
            style={{
              left: pct(layer.x - layer.w / 2, page.width),
              top: pct(layer.y - layer.h / 2, page.height),
              width: pct(layer.w, page.width),
              height: pct(layer.h, page.height),
              transform: `rotate(${layer.rotation}deg)`,
            }}
          >
            {!layer.locked && (
              <>
                <div data-handle="width" className="pointer-events-auto absolute inset-y-0 -left-2 w-4 cursor-ew-resize" />
                <div data-handle="width" className="pointer-events-auto absolute inset-y-0 -right-2 w-4 cursor-ew-resize" />
                <div
                  data-handle="scale"
                  className="pointer-events-auto absolute -bottom-3 -right-3 size-6 cursor-nwse-resize rounded-full border-2 border-white bg-amber-500 shadow"
                />
                <div
                  data-handle="rotate"
                  className="pointer-events-auto absolute -top-8 left-1/2 grid size-6 -translate-x-1/2 cursor-grab place-items-center rounded-full border-2 border-white bg-emerald-700 text-white shadow"
                >
                  <RotateCw size={12} />
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
