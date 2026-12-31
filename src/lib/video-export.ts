"use client";

import {
  ALL_FORMATS,
  AudioBufferSource,
  BlobSource,
  BufferTarget,
  CanvasSink,
  CanvasSource,
  Input,
  Mp4OutputFormat,
  Output,
  UrlSource,
  WebMOutputFormat,
  canEncodeAudio,
  canEncodeVideo,
  type WrappedCanvas,
} from "mediabunny";
import { mixAudio, totalDuration } from "./audio";
import { VIDEO_RESOLUTIONS } from "./catalog";
import { getLocal, getMedia, prepare } from "./media";
import { drawReelFrame, sceneAt } from "./reel-frame";
import { renderPage, type Images } from "./render";
import type { ImageDoc, ImageExportOptions, ReelDoc, ReelExportOptions } from "./types";

const even = (n: number) => Math.max(240, Math.round(n / 2) * 2);

/** Computes exact output pixel dimensions preserving the document's aspect ratio. */
export function targetDimensions(width: number, height: number, resolution: ReelExportOptions["resolution"]) {
  const item = VIDEO_RESOLUTIONS.find((r) => r.id === resolution) ?? VIDEO_RESOLUTIONS[1];
  return {
    width: even(width * item.scale),
    height: even(height * item.scale),
  };
}

export type ExportEstimate = {
  width: number;
  height: number;
  fps: number;
  totalFrames: number;
  duration: number;
  estimatedBytes: number;
  codecLabel: string;
};

/** Pre-export live estimator shown before downloading. */
export function estimateReelExport(doc: ReelDoc, opts: ReelExportOptions): ExportEstimate {
  const { width, height } = targetDimensions(doc.width, doc.height, opts.resolution);
  const duration = totalDuration(doc);
  const totalFrames = Math.ceil(duration * opts.fps);
  const hasAudio = opts.includeAudio && doc.audio.type !== "none";
  const videoBits = opts.bitrateMbps * 1_000_000;
  const audioBits = hasAudio ? opts.audioBitrateKbps * 1000 : 0;
  const estimatedBytes = Math.round(((videoBits + audioBits) * duration) / 8);
  const codecLabel =
    opts.format === "mp4" ? "MP4 (H.264)" : opts.format === "webm" ? "WebM (VP9)" : "تلقائي (MP4 H.264 أو WebM)";
  return { width, height, fps: opts.fps, totalFrames, duration, estimatedBytes, codecLabel };
}

/** Checks what video codecs this browser can actually encode. */
export async function detectCodecSupport(width: number, height: number) {
  if (typeof VideoEncoder === "undefined") return { mp4: false, webm: false, aac: false };
  const [mp4, webm, aac] = await Promise.all([
    canEncodeVideo("avc", { width, height }).catch(() => false),
    canEncodeVideo("vp9", { width, height }).catch(() => false),
    canEncodeAudio("aac").catch(() => false),
  ]);
  return { mp4, webm, aac };
}

export async function exportReel(
  doc: ReelDoc,
  opts: ReelExportOptions,
  onProgress: (p: number, label: string, meta?: { frame: number; frames: number }) => void,
  signal: AbortSignal,
) {
  if (typeof VideoEncoder === "undefined") {
    throw new Error("متصفحك لا يدعم تصدير الفيديو. استخدم إصداراً حديثاً من Chrome أو Edge أو Safari.");
  }
  const { width, height } = targetDimensions(doc.width, doc.height, opts.resolution);
  const fps = opts.fps;

  const avcOk = await canEncodeVideo("avc", { width, height }).catch(() => false);
  const vp9Ok = await canEncodeVideo("vp9", { width, height }).catch(() => false);

  let codec: "avc" | "vp9" | null = null;
  if (opts.format === "mp4") {
    if (!avcOk) throw new Error("متصفحك الحالي لا يدعم ترميز MP4/H.264 — اختر «تلقائي» أو «WebM».");
    codec = "avc";
  } else if (opts.format === "webm") {
    if (!vp9Ok) throw new Error("متصفحك الحالي لا يدعم ترميز WebM/VP9 — اختر «تلقائي» أو «MP4».");
    codec = "vp9";
  } else {
    codec = avcOk ? "avc" : vp9Ok ? "vp9" : null;
  }

  if (!codec) {
    throw new Error(`هذا الجهاز لا يستطيع ترميز فيديو بدقة ${width}×${height} — جرّب دقة 720p أو 1080p.`);
  }
  const extension = codec === "avc" ? "mp4" : "webm";

  onProgress(0, "تحميل الخطوط والخلفيات…");
  const missing = await prepare(
    doc.scenes.map((s) => ({ width: doc.width, height: doc.height, background: s.background, layers: s.layers })),
  );
  if (missing) throw new Error("تعذّر تحميل بعض ملفات التصميم. تحقق من الاتصال وحاول مجدداً.");

  onProgress(0.03, "تجهيز الصوت ومزجه…");
  const audio = opts.includeAudio ? await mixAudio(doc) : null;
  const total = totalDuration(doc);
  const frames = Math.ceil(total * fps);

  // Decode video backgrounds frame-accurately instead of relying on real-time playback.
  const current = new Map<string, CanvasImageSource>();
  const sources = new Map<string, AsyncGenerator<WrappedCanvas | null, void, unknown>>();
  const inputs: Input[] = [];
  const videoSrcs = new Set(
    doc.scenes.filter((s) => s.background.type === "video" && s.background.src).map((s) => s.background.src!),
  );
  for (const src of videoSrcs) {
    const local = src.startsWith("local:") ? await getLocal(src) : null;
    const input = new Input({
      formats: ALL_FORMATS,
      source: local ? new BlobSource(local) : new UrlSource(new URL(src, location.href)),
    });
    inputs.push(input);
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error("ملف الخلفية لا يحتوي على فيديو");
    const length = await track.computeDuration();
    const first = await track.getFirstTimestamp();
    const sink = new CanvasSink(track, { width, height, fit: "cover", poolSize: 3 });
    const timestamps = (function* () {
      for (let f = 0; f < frames; f++) {
        if (doc.scenes[sceneAt(doc, f / fps).index].background.src === src) {
          yield first + ((f / fps) % Math.max(0.1, length - first - 0.05));
        }
      }
    })();
    sources.set(src, sink.canvasesAtTimestamps(timestamps));
  }
  const get: Images = (src, kind) => (kind === "video" ? current.get(src) ?? null : getMedia(src, kind));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  const target = new BufferTarget();
  const format = codec === "avc" ? new Mp4OutputFormat({ fastStart: "in-memory" }) : new WebMOutputFormat();
  const output = new Output({ format, target });

  const bitrate = Math.round(Math.max(2, Math.min(28, opts.bitrateMbps)) * 1_000_000);
  const video = new CanvasSource(canvas, { codec, bitrate, keyFrameInterval: 2 });
  output.addVideoTrack(video, { frameRate: fps });

  let audioSource: AudioBufferSource | null = null;
  if (audio) {
    if (!(await canEncodeAudio("aac"))) (await import("@mediabunny/aac-encoder")).registerAacEncoder();
    audioSource = new AudioBufferSource({ codec: "aac", bitrate: opts.audioBitrateKbps * 1000 });
    output.addAudioTrack(audioSource);
  }

  const scaledDoc: ReelDoc = { ...doc, width, height };

  try {
    await output.start();
    if (audio && audioSource) await audioSource.add(audio);
    for (let f = 0; f < frames; f++) {
      if (signal.aborted) throw new DOMException("أُلغي التصدير", "AbortError");
      const src = doc.scenes[sceneAt(doc, f / fps).index].background.src;
      const generator = src ? sources.get(src) : undefined;
      if (generator) {
        const next = await generator.next();
        if (next.value) current.set(src!, next.value.canvas);
      }
      drawReelFrame(ctx, scaledDoc, f / fps, get);
      await video.add(f / fps, 1 / fps);
      if (f % 8 === 0 || f === frames - 1) {
        onProgress(0.05 + (f / frames) * 0.93, `تصدير الإطارات (${width}×${height} · ${fps}fps)…`, { frame: f + 1, frames });
        await new Promise((r) => setTimeout(r));
      }
    }
    onProgress(0.99, "إنهاء الملف وكتابته…", { frame: frames, frames });
    await output.finalize();
  } catch (error) {
    await output.cancel().catch(() => {});
    throw error;
  } finally {
    for (const g of sources.values()) await g.return();
    inputs.forEach((i) => i.dispose());
  }
  return {
    blob: new Blob([target.buffer!], { type: codec === "avc" ? "video/mp4" : "video/webm" }),
    extension,
    width,
    height,
    codec,
  };
}

/** Exports a single cover/poster frame from the Reel as PNG or JPG. */
export async function exportReelCover(doc: ReelDoc, sceneIndex: number, format: "png" | "jpeg" = "png") {
  const scene = doc.scenes[Math.max(0, Math.min(doc.scenes.length - 1, sceneIndex))];
  const page = { width: doc.width, height: doc.height, background: scene.background, layers: scene.layers };
  await prepare([page]);
  const canvas = document.createElement("canvas");
  canvas.width = doc.width;
  canvas.height = doc.height;
  const ctx = canvas.getContext("2d")!;
  renderPage(ctx, page, getMedia, { t: 1.2, duration: scene.duration, animation: "none" });
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("تعذّر إنشاء صورة الغلاف"))),
      `image/${format}`,
      format === "jpeg" ? 0.94 : undefined,
    );
  });
}

/** Exports an image document with chosen scale (1x / 1.5x / 2x), format (PNG / JPG / WebP), and quality. */
export async function exportImageWithOptions(doc: ImageDoc, opts: ImageExportOptions): Promise<Blob> {
  await prepare([doc]);
  const w = Math.round(doc.width * opts.scale);
  const h = Math.round(doc.height * opts.scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const k = w / doc.width;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  const scaled = {
    ...doc,
    background: { ...doc.background, blur: doc.background.blur * k },
    layers: doc.layers.map((l) => (l.type === "text" ? { ...l, shadow: l.shadow * k } : l)),
  };
  renderPage(ctx, scaled, getMedia, { t: 1.6, duration: 8, animation: "none" });
  const mime = opts.format === "png" ? "image/png" : opts.format === "webp" ? "image/webp" : "image/jpeg";
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("تعذّر تصدير الصورة"))),
      mime,
      opts.format === "png" ? undefined : Math.max(0.6, Math.min(1, opts.quality)),
    );
  });
}
