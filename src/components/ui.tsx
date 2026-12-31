"use client";

import { X } from "lucide-react";
import { useEffect, type ReactNode } from "react";

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="card-glow max-h-[88vh] w-full max-w-lg overflow-y-auto p-4">
        <div className="mb-3 flex items-center justify-between border-b border-line pb-2.5">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" className="btn btn-sm" aria-label="إغلاق" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = "",
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (v: number) => void;
}) {
  const formatted = step < 1 ? value.toFixed(step < 0.1 ? 2 : 1) : String(Math.round(value));
  return (
    <label className="block">
      <span className="label">
        <span>{label}</span>
        <span className="tabular-nums font-mono text-[11px] text-gold" dir="ltr">
          {formatted}
          {suffix}
        </span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

export function Color({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="label">
        <span>{label}</span>
        <span className="font-mono text-[10px] uppercase opacity-75" dir="ltr">
          {value}
        </span>
      </span>
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}
