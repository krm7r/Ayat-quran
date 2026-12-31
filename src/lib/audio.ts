"use client";

import { resolveUrl } from "./media";
import type { ReelDoc, Scene } from "./types";

export const SAMPLE_RATE = 48000;
const buffers = new Map<string, Promise<AudioBuffer>>();

export function loadAudio(src: string) {
  let task = buffers.get(src);
  if (!task) {
    task = resolveUrl(src)
      .then(async (url) => {
        const res = await fetch(url);
        if (!res.ok) {
          const body = await res.json().catch(() => null);
          throw new Error(body?.error ?? "تعذّر تحميل الصوت");
        }
        return new OfflineAudioContext(2, 1, SAMPLE_RATE).decodeAudioData(await res.arrayBuffer());
      });
    buffers.set(src, task);
    task.catch(() => buffers.delete(src));
  }
  return task;
}

/** Recitation scenes take their length from the audio, which keeps text and voice in step. */
export async function fitToClips(scenes: Scene[]) {
  return Promise.all(
    scenes.map(async (scene) => {
      if (!scene.clip) return scene;
      const buffer = await loadAudio(scene.clip.src);
      const duration = Math.round((buffer.duration * (scene.clip.end - scene.clip.start) + 0.2) * 100) / 100;
      return { ...scene, duration };
    }),
  );
}

export const totalDuration = (doc: ReelDoc) => doc.scenes.reduce((sum, s) => sum + s.duration, 0);

/** One buffer for the whole reel, used by both preview and export, with volume and fade envelope. */
export async function mixAudio(doc: ReelDoc): Promise<AudioBuffer | null> {
  const total = totalDuration(doc);
  const parts: { buffer: AudioBuffer; at: number; offset: number; length: number }[] = [];
  if (doc.audio.type === "upload" && doc.audio.src) {
    const buffer = await loadAudio(doc.audio.src);
    parts.push({ buffer, at: 0, offset: 0, length: Math.min(buffer.duration, total) });
  } else if (doc.audio.type === "recitation") {
    let at = 0;
    for (const scene of doc.scenes) {
      if (scene.clip) {
        const buffer = await loadAudio(scene.clip.src);
        const offset = scene.clip.start * buffer.duration;
        parts.push({
          buffer,
          at,
          offset,
          length: Math.min((scene.clip.end - scene.clip.start) * buffer.duration, scene.duration),
        });
      }
      at += scene.duration;
    }
  }
  if (!parts.length) return null;

  const volume = Math.max(0, Math.min(1.5, doc.audio.volume ?? 1));
  const fadeIn = Math.max(0, Math.min(3, doc.audio.fadeIn ?? 0.2));
  const fadeOut = Math.max(0, Math.min(3, doc.audio.fadeOut ?? 0.35));

  const ctx = new OfflineAudioContext(2, Math.ceil(total * SAMPLE_RATE), SAMPLE_RATE);
  const master = ctx.createGain();
  master.gain.setValueAtTime(volume, 0);
  if (fadeIn > 0.02) {
    master.gain.setValueAtTime(0.0001, 0);
    master.gain.linearRampToValueAtTime(Math.max(0.0001, volume), Math.min(fadeIn, total / 2));
  }
  if (fadeOut > 0.02) {
    const startFade = Math.max(fadeIn, total - fadeOut);
    master.gain.setValueAtTime(Math.max(0.0001, volume), startFade);
    master.gain.linearRampToValueAtTime(0.0001, total);
  }
  master.connect(ctx.destination);

  for (const p of parts) {
    if (p.length <= 0.01) continue;
    const node = ctx.createBufferSource();
    node.buffer = p.buffer;
    node.connect(master);
    node.start(p.at, p.offset, p.length);
  }
  return ctx.startRendering();
}
