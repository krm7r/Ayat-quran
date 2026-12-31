"use client";

import { Dices, Loader2, Lock, Sparkles, Unlock, Wand2 } from "lucide-react";
import { PALETTE_LABELS, RECITERS, STOCK } from "@/lib/catalog";
import {
  QUICK_VIBES,
  type BgHarmonyMode,
  type BgPoolMode,
  type OrganizedRandomConfig,
  type QuickVibe,
  type RandomTheme,
} from "@/lib/organized-random";
import type { PaletteTag } from "@/lib/types";

const THEME_OPTIONS: { id: RandomTheme; label: string }[] = [
  { id: "general", label: "آيات منتقاة عامة" },
  { id: "surah-sequence", label: "سلسلة آيات متتالية من سورة" },
  { id: "patience", label: "الصبر والطمأنينة والفرج" },
  { id: "ramadan", label: "رمضان وليلة القدر" },
  { id: "friday", label: "الجمعة والصلاة على النبي" },
  { id: "dua", label: "أدعية مختارة" },
  { id: "quran-duas", label: "أدعية قرآنية متتالية" },
  { id: "adhkar", label: "أذكار وتسبيح" },
  { id: "eid", label: "العيد والفرح" },
  { id: "hadith", label: "أحاديث نبوية قصيرة صحيحة" },
];

const LOCK_LABELS: { key: keyof OrganizedRandomConfig["locks"]; label: string }[] = [
  { key: "content", label: "المحتوى" },
  { key: "bg", label: "الخلفية" },
  { key: "reciter", label: "القارئ" },
  { key: "motion", label: "الحركة" },
  { key: "style", label: "الخط والألوان" },
  { key: "ornaments", label: "الزخارف" },
];

type Props = {
  config: OrganizedRandomConfig;
  setConfig: (next: OrganizedRandomConfig) => void;
  onGenerateReel: (override?: Partial<QuickVibe>) => void;
  onDiceBackground: () => void;
  onDiceReciter: () => void;
  onDiceStyle: () => void;
  onDiceOrnaments: () => void;
  busy: boolean;
  lastSummary: string;
};

export function OrganizedRandomPanel({
  config,
  setConfig,
  onGenerateReel,
  onDiceBackground,
  onDiceReciter,
  onDiceStyle,
  onDiceOrnaments,
  busy,
  lastSummary,
}: Props) {
  const set = (patch: Partial<OrganizedRandomConfig>) => setConfig({ ...config, ...patch });
  const toggleLock = (key: keyof OrganizedRandomConfig["locks"]) =>
    setConfig({ ...config, locks: { ...config.locks, [key]: !config.locks[key] } });

  const poolCounts = {
    all: STOCK.length,
    motion: STOCK.filter((s) => s.kind === "motion").length,
    image: STOCK.filter((s) => s.kind === "image").length,
    video: STOCK.filter((s) => s.kind === "video").length,
  };

  return (
    <div className="space-y-4">
      {/* Quick One-Click Vibes */}
      <div>
        <span className="label">
          <span className="flex items-center gap-1.5 text-gold">
            <Sparkles size={13} /> إعدادات سريعة بنقرة واحدة (أجواء جاهزة)
          </span>
        </span>
        <div className="grid grid-cols-2 gap-2">
          {QUICK_VIBES.map((v) => (
            <button
              key={v.id}
              type="button"
              disabled={busy}
              onClick={() => onGenerateReel(v)}
              className="group flex flex-col items-start rounded-xl border border-line bg-bg-elev/60 p-2.5 text-right transition hover:border-gold hover:bg-card-alt disabled:opacity-50"
            >
              <div className="flex w-full items-center justify-between gap-1">
                <span className="text-xs font-bold text-ink group-hover:text-gold">{v.name}</span>
                <span className="badge-gold !px-1.5 !py-0 !text-[9px]">{v.badge}</span>
              </div>
              <span className="mt-1 text-[10px] leading-4 text-muted">{v.subtitle}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Structured Randomizer Controls */}
      <div className="rounded-2xl border border-lapis/35 bg-bg-elev/50 p-3 space-y-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-bold text-lapis">
            <Wand2 size={14} /> اقتراح تلقائي
          </span>
          <span className="text-[10px] text-muted">اقفل ما يعجبك وبدّل الباقي</span>
        </div>

        {/* Lock Matrix */}
        <div>
          <span className="label">أقفال التثبيت (لحماية العناصر التي أعجبتك)</span>
          <div className="flex flex-wrap gap-1.5">
            {LOCK_LABELS.map(({ key, label }) => {
              const locked = config.locks[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleLock(key)}
                  className={`chip !px-2.5 !py-1 !text-[11px] ${
                    locked ? "border-amber/70 bg-amber/15 text-amber font-bold" : "border-line text-muted"
                  }`}
                >
                  {locked ? <Lock size={11} /> : <Unlock size={11} />}
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Theme & Scene Count */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <label className="block">
            <span className="label">موضوع المحتوى</span>
            <select
              className="input !min-h-9 !text-xs"
              value={config.theme}
              onChange={(e) => set({ theme: e.target.value as RandomTheme })}
            >
              {THEME_OPTIONS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>

          <div>
            <span className="label">عدد المشاهد</span>
            <div className="grid grid-cols-4 gap-1">
              {([1, 3, 5, 7] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`btn btn-sm !px-0 ${config.sceneCount === n ? "btn-primary" : ""}`}
                  onClick={() => set({ sceneCount: n })}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Background Harmony Mode */}
        <div>
          <span className="label">نظام تناسق الخلفيات بين المشاهد</span>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ["harmonious", "لوحة متناسقة"],
                ["same", "خلفية موحدة"],
                ["varied", "متنوعة بلا تكرار"],
              ] as [BgHarmonyMode, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`chip justify-center !px-2 !text-[11px] ${config.bgMode === id ? "chip-on" : ""}`}
                onClick={() => set({ bgMode: id })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Background Media Pool */}
        <div>
          <span className="label">مصدر الخلفيات</span>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {(
              [
                ["all", `الكل (${poolCounts.all})`],
                ["motion", `متحركة (${poolCounts.motion})`],
                ["image", `صور (${poolCounts.image})`],
                ["video", `فيديو (${poolCounts.video})`],
              ] as [BgPoolMode, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`chip justify-center !px-2 !text-[11px] ${config.bgPool === id ? "chip-on" : ""}`}
                onClick={() => set({ bgPool: id })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Palette Filter + Reciter + Script */}
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="label">اللوحة اللونية</span>
            <select
              className="input !min-h-9 !text-xs"
              value={config.palette}
              onChange={(e) => set({ palette: e.target.value as PaletteTag | "auto" })}
            >
              <option value="auto">تلقائي ذكي</option>
              {(Object.entries(PALETTE_LABELS) as [PaletteTag, string][]).map(([tag, label]) => (
                <option key={tag} value={tag}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="label">الرسم القرآني</span>
            <select
              className="input !min-h-9 !text-xs"
              value={config.script}
              onChange={(e) => set({ script: e.target.value as "uthmani" | "imlai" })}
            >
              <option value="uthmani">عثماني (مصحف المدينة)</option>
              <option value="imlai">إملائي مشكول</option>
            </select>
          </label>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-line bg-card/60 px-3 py-2 text-xs">
          <span>إرفاق التلاوة تلقائياً للآيات ({RECITERS.length} قراء)</span>
          <button
            type="button"
            onClick={() => set({ autoRecite: !config.autoRecite })}
            className={`chip !py-1 !text-[11px] ${config.autoRecite ? "chip-on" : ""}`}
          >
            {config.autoRecite ? "مفعّل" : "صامت"}
          </button>
        </div>

        {/* Primary Organized Randomize Button */}
        <button type="button" disabled={busy} onClick={() => onGenerateReel()} className="btn btn-gold w-full !min-h-11 text-sm">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Dices size={16} />}
          {busy ? "جارٍ تجهيز الاقتراح…" : "اقترح ريلز الآن"}
        </button>

        {lastSummary && (
          <p className="rounded-xl border border-turquoise/30 bg-turquoise/10 px-3 py-1.5 text-center text-[11px] font-medium text-turquoise">
            آخر توليد: {lastSummary}
          </p>
        )}
      </div>

      {/* Single-Dimension Quick Dice Buttons */}
      <div>
        <span className="label">تبديل سريع لعنصر واحد فقط (دون تغيير الآيات)</span>
        <div className="grid grid-cols-2 gap-1.5">
          <button type="button" disabled={busy} className="btn btn-sm justify-start" onClick={onDiceBackground}>
            <Dices size={13} className="text-turquoise" /> بدّل الخلفية فقط
          </button>
          <button type="button" disabled={busy} className="btn btn-sm justify-start" onClick={onDiceStyle}>
            <Dices size={13} className="text-gold" /> بدّل الخط والألوان
          </button>
          <button type="button" disabled={busy} className="btn btn-sm justify-start" onClick={onDiceReciter}>
            <Dices size={13} className="text-lapis" /> اقترح قارئاً آخرً
          </button>
          <button type="button" disabled={busy} className="btn btn-sm justify-start" onClick={onDiceOrnaments}>
            <Dices size={13} className="text-rose" /> بدّل الإطارات والزخارف
          </button>
        </div>
      </div>
    </div>
  );
}
