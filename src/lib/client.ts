"use client";

import { createContext, useContext } from "react";
import { getLocal } from "./media";
type BrandKit = { logo?: string; colors: string[]; font?: string };
import type { Doc } from "./types";

export async function api<T = Record<string, unknown>>(url: string, body?: unknown, method?: string): Promise<T> {
  const init: RequestInit =
    body instanceof FormData
      ? { method: method ?? "POST", body }
      : body !== undefined
      ? { method: method ?? "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }
      : { method: method ?? "GET" };
  const res = await fetch(url, init);
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? "تعذّر الاتصال بالخادم");
  return data as T;
}

export type User = { id: number; name: string; email: string; role: "user" | "admin"; brand: BrandKit | null };

export const AppContext = createContext<{
  user: User | null | undefined;
  refresh: () => void;
  toast: (message: string) => void;
  muted: boolean;
  setMuted: (muted: boolean) => void;
}>({ user: undefined, refresh: () => {}, toast: () => {}, muted: false, setMuted: () => {} });

export const useApp = () => useContext(AppContext);

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 8000);
}

export async function shareFile(blob: Blob, name: string) {
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] }).catch(() => {});
    return true;
  }
  return false;
}

/** Guest files live in the browser; move them to the account before saving on the server. */
export async function uploadLocalFiles<T extends Doc>(doc: T): Promise<T> {
  let json = JSON.stringify(doc);
  for (const src of new Set(json.match(/local:[0-9a-f-]{36}/g) ?? [])) {
    const blob = await getLocal(src);
    if (!blob) throw new Error("ملف مرفوع لم يعد موجوداً على هذا الجهاز");
    const form = new FormData();
    form.set("file", new File([blob], "upload", { type: blob.type }));
    const { url } = await api<{ url: string }>("/api/assets", form);
    json = json.replaceAll(src, url);
  }
  return JSON.parse(json) as T;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} كيلوبايت`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} ميجابايت`;
}
