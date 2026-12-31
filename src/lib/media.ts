"use client";

import { useEffect, useMemo, useState } from "react";
import type { Images } from "./render";
import type { Page } from "./types";

/* ---------- guest files: kept in this browser only (IndexedDB) ---------- */
function idb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("studio", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("files");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function idbOp<T>(mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest<T>) {
  const database = await idb();
  return new Promise<T>((resolve, reject) => {
    const req = op(database.transaction("files", mode).objectStore("files"));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
const localUrls = new Map<string, string>();

export async function putLocal(file: Blob) {
  const id = crypto.randomUUID();
  await idbOp("readwrite", (s) => s.put(file, id));
  return `local:${id}`;
}
export const getLocal = (src: string) =>
  idbOp<Blob | undefined>("readonly", (s) => s.get(src.slice(6)) as IDBRequest<Blob | undefined>);

export async function resolveUrl(src: string) {
  if (!src.startsWith("local:")) return src;
  let url = localUrls.get(src);
  if (!url) {
    const blob = await getLocal(src);
    if (!blob) throw new Error("الملف المحلي لم يعد موجوداً على هذا الجهاز");
    url = URL.createObjectURL(blob);
    localUrls.set(src, url);
  }
  return url;
}

/* ---------- images, videos and fonts ---------- */
const images = new Map<string, HTMLImageElement>();
const videos = new Map<string, HTMLVideoElement>();
const pending = new Map<string, Promise<void>>();

export function getVideo(src: string) {
  return videos.get(src);
}

export function loadMedia(src: string, kind: "image" | "video"): Promise<void> {
  const key = `${kind}:${src}`;
  let task = pending.get(key);
  if (!task) {
    task = resolveUrl(src).then(
      (url) =>
        new Promise<void>((resolve, reject) => {
          if (kind === "image") {
            const img = new Image();
            img.crossOrigin = "anonymous";
            img.onload = () => {
              images.set(src, img);
              resolve();
            };
            img.onerror = () => reject(new Error("تعذّر تحميل الصورة"));
            img.src = url;
          } else {
            const video = document.createElement("video");
            video.crossOrigin = "anonymous";
            video.muted = video.loop = video.playsInline = true;
            video.preload = "auto";
            video.onloadeddata = () => {
              videos.set(src, video);
              resolve();
            };
            video.onerror = () => reject(new Error("تعذّر تحميل الفيديو"));
            video.src = url;
          }
        }),
    );
    pending.set(key, task);
    task.catch(() => pending.delete(key));
  }
  return task;
}

export const getMedia: Images = (src, kind) => (kind === "video" ? videos.get(src) : images.get(src)) ?? null;

const SAMPLE = "بِسْمِ ٱللَّهِ abc ١٢٣";
const assetFonts = new Map<string, Promise<unknown>>();

export function loadFont(family: string, weight = 400) {
  if (family.startsWith("asset-")) {
    let task = assetFonts.get(family);
    if (!task) {
      task = new FontFace(family, `url(/api/assets/${family.slice(6)})`)
        .load()
        .then((f) => document.fonts.add(f))
        .catch(() => null);
      assetFonts.set(family, task);
    }
    return task;
  }
  return document.fonts.load(`${weight} 48px "${family}"`, SAMPLE).catch(() => null);
}

export async function prepare(pages: Page[]) {
  const tasks: Promise<unknown>[] = [];
  for (const page of pages) {
    if (page.background.src && (page.background.type === "image" || page.background.type === "video")) {
      tasks.push(loadMedia(page.background.src, page.background.type));
    }
    for (const l of page.layers) {
      if (l.type === "image") tasks.push(loadMedia(l.src, "image"));
      if (l.type === "text") tasks.push(loadFont(l.font, l.weight));
    }
  }
  return (await Promise.allSettled(tasks)).filter((r) => r.status === "rejected").length;
}

/** Loads what the pages need; `tick` changes whenever a redraw is due. */
export function useMedia(pages: Page[]) {
  const [tick, setTick] = useState(0);
  const key = useMemo(
    () =>
      JSON.stringify(
        pages.map((p) => [
          p.background.src,
          p.layers.map((l) => (l.type === "image" ? l.src : l.type === "text" ? [l.font, l.weight] : 0)),
        ]),
      ),
    [pages],
  );
  useEffect(() => {
    let live = true;
    prepare(pages).then(() => live && setTick((t) => t + 1));
    return () => {
      live = false;
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return tick;
}
