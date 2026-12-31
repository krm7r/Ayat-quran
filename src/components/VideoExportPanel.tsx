"use client";
import { useRef, useState } from "react";
import { DEFAULT_EXPORT_OPTIONS } from "@/lib/catalog";
import { download, useApp } from "@/lib/client";
import type { ReelDoc, ReelExportOptions } from "@/lib/types";
import { estimateReelExport, exportReel } from "@/lib/video-export";

const QUALITY = [["1080p", "عالية", 10], ["720p", "متوسطة (أسرع)", 6], ["480p", "خفيفة", 3], ["4k", "4K", 24]] as const;

export function VideoExportPanel({ doc, onBeforeExport }: { doc: ReelDoc; onBeforeExport: () => void; onAfterAudioChange?: (p: Partial<ReelDoc["audio"]>) => void }) {
  const { toast } = useApp();
  const [res, setRes] = useState<ReelExportOptions["resolution"]>("1080p");
  const [progress, setProgress] = useState<number | null>(null);
  const abort = useRef<AbortController | null>(null);
  const options = (resolution: ReelExportOptions["resolution"]): ReelExportOptions => ({
    ...DEFAULT_EXPORT_OPTIONS, resolution, bitrateMbps: QUALITY.find((q) => q[0] === resolution)![2],
  });

  const run = async () => {
    onBeforeExport();
    abort.current = new AbortController();
    setProgress(0);
    try {
      const out = await exportReel(doc, options(res), (p) => setProgress(p), abort.current.signal);
      download(out.blob, `ayat-reel-${res}.${out.extension}`);
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast((e as Error).message);
    } finally {
      setProgress(null);
    }
  };

  return (
    <div className="card flex flex-wrap items-center gap-2 p-3">
      <select aria-label="الجودة" className="input flex-1" value={res} onChange={(e) => setRes(e.target.value as ReelExportOptions["resolution"])}>
        {QUALITY.map(([id, label]) => {
          const size = estimateReelExport(doc, options(id));
          return <option key={id} value={id}>{label} ({size.width}×{size.height})</option>;
        })}
      </select>
      {progress === null ? (
        <button className="btn btn-gold flex-1" onClick={run}>تنزيل الفيديو</button>
      ) : (
        <button className="btn flex-1" onClick={() => abort.current?.abort()}>{Math.round(progress * 100)}٪ (إلغاء)</button>
      )}
    </div>
  );
}
