"use client";

import { useEffect, useRef, useState } from "react";
import { getMedia, loadMedia, useMedia } from "@/lib/media";
import { renderPage } from "@/lib/render";
import type { Doc, Page } from "@/lib/types";

export const firstPage = (doc: Doc): Page =>
  doc.kind === "image"
    ? doc
    : { width: doc.width, height: doc.height, background: doc.scenes[0].background, layers: doc.scenes[0].layers };

function Canvas({ page, size }: { page: Page; size: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const still: Page =
    page.background.type === "video"
      ? { ...page, background: { ...page.background, type: "gradient", src: undefined, dim: 0 } }
      : page;
  const tick = useMedia([still]);
  useEffect(() => {
    const canvas = ref.current!;
    const scale = size / Math.max(page.width, page.height);
    canvas.width = Math.round(page.width * scale);
    canvas.height = Math.round(page.height * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.scale(scale, scale);
    const bg = { ...still.background, blur: still.background.blur * scale };
    const motion = still.background.type === "motion" ? { t: 1.4, duration: 8, animation: "none" as const } : undefined;
    renderPage(
      ctx,
      { ...still, background: bg },
      (s, k) => {
        if (k === "image") loadMedia(s, k).catch(() => {});
        return getMedia(s, k);
      },
      motion,
    );
  }, [page, tick, size]); // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} className="h-full w-full object-contain" />;
}

export function Thumb({ page, size = 360 }: { page: Page; size?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([e]) => e.isIntersecting && setVisible(true), { rootMargin: "200px" });
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);
  return <div ref={box} className="h-full w-full">{visible && <Canvas page={page} size={size} />}</div>;
}
