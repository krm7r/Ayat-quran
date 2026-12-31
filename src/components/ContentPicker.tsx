"use client";

import { BookOpen, ListMusic, Loader2, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { SEQUENTIAL_PASSAGES } from "@/lib/catalog";
import { api } from "@/lib/client";
import type { ContentPayload } from "@/lib/types";
import { Modal } from "./ui";

export type Picked = ContentPayload & { ayahs?: (ContentPayload & { number: number })[] };
type Surah = { number: number; name: string; ayahs: number };

export const fetchAyat = (surah: number, from: number, to: number, script = "uthmani") =>
  api<Picked>(`/api/content/quran?surah=${surah}&from=${from}&to=${to}&script=${script}`);

export function ContentPicker({ onPick, onClose, many }: { onPick: (c: Picked) => void; onClose: () => void; many?: boolean }) {
  const [tab, setTab] = useState<"ayah" | "sequence" | "hadith">("ayah");
  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [surah, setSurah] = useState(1);
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(1);
  const [script, setScript] = useState("uthmani");
  const [q, setQ] = useState("");
  const [hadiths, setHadiths] = useState<{ id: number; title: string; grade: string }[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const count = surahs.find((s) => s.number === surah)?.ayahs ?? 7;

  useEffect(() => {
    api<{ surahs: Surah[] }>("/api/content/quran?surahs=1")
      .then((r) => setSurahs(r.surahs))
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (tab !== "hadith") return;
    const t = setTimeout(() => {
      api<{ results: { id: number; title: string; grade: string }[] }>(`/api/content/hadith?q=${encodeURIComponent(q)}`)
        .then((r) => setHadiths(r.results))
        .catch((e) => setError(e.message));
    }, 250);
    return () => clearTimeout(t);
  }, [tab, q]);

  const run = async (load: () => Promise<Picked>) => {
    setBusy(true);
    setError("");
    try {
      onPick(await load());
      onClose();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };
  const clamp = (v: number) => Math.max(1, Math.min(count, v || 1));

  return (
    <Modal title="اختر من المصادر الموثقة" onClose={onClose}>
      <div className="mb-4 flex flex-wrap gap-2">
        <button className={`chip ${tab === "ayah" ? "chip-on" : ""}`} onClick={() => setTab("ayah")}>
          <BookOpen size={13} /> آيات قرآنية
        </button>
        {many && (
          <button className={`chip ${tab === "sequence" ? "chip-on" : ""}`} onClick={() => setTab("sequence")}>
            <ListMusic size={13} /> مقاطع متتالية للريلز
          </button>
        )}
        <button className={`chip ${tab === "hadith" ? "chip-on" : ""}`} onClick={() => setTab("hadith")}>
          <Sparkles size={13} /> أحاديث صحيحة
        </button>
      </div>
      {error && <p className="mb-3 rounded-xl border border-rose/40 bg-rose/10 p-2.5 text-sm text-rose">{error}</p>}

      {tab === "ayah" && (
        <div className="space-y-3">
          <label className="block">
            <span className="label">السورة</span>
            <select
              className="input"
              value={surah}
              onChange={(e) => {
                setSurah(Number(e.target.value));
                setFrom(1);
                setTo(1);
              }}
            >
              {surahs.map((s) => (
                <option key={s.number} value={s.number}>
                  {s.number}. {s.name} ({s.ayahs} آية)
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className="label">من الآية</span>
              <input
                className="input"
                type="number"
                min={1}
                max={count}
                value={from}
                onChange={(e) => {
                  const v = clamp(Number(e.target.value));
                  setFrom(v);
                  setTo((t) => Math.max(v, Math.min(t, v + 29)));
                }}
              />
            </label>
            <label>
              <span className="label">إلى الآية (من {count})</span>
              <input
                className="input"
                type="number"
                min={from}
                max={count}
                value={to}
                onChange={(e) => setTo(Math.max(from, Math.min(from + 29, clamp(Number(e.target.value)))))}
              />
            </label>
          </div>
          <label className="block">
            <span className="label">نوع الرسم</span>
            <select className="input" value={script} onChange={(e) => setScript(e.target.value)}>
              <option value="uthmani">عثماني — مصحف المدينة (مجمع الملك فهد)</option>
              <option value="imlai">إملائي مشكول (Tanzil) — يقبل كل الخطوط</option>
            </select>
          </label>
          <button className="btn btn-primary w-full" disabled={busy} onClick={() => run(() => fetchAyat(surah, from, to, script))}>
            {busy && <Loader2 size={15} className="animate-spin" />} {many ? "أضف كمشاهد متتابعة" : "استخدم الآيات"}
          </button>
        </div>
      )}

      {tab === "sequence" && (
        <div className="space-y-2">
          <p className="text-xs text-muted">
            مقاطع قرآنية متتالية جاهزة — كل آية تتحول إلى مشهد مستقل بتوقيت متزامن مع التلاوة.
          </p>
          <div className="grid gap-2">
            {SEQUENTIAL_PASSAGES.map((p) => (
              <button
                key={p.label}
                disabled={busy}
                onClick={() => run(() => fetchAyat(p.surah, p.from, p.to, script))}
                className="flex items-center justify-between rounded-xl border border-line bg-bg-elev/60 p-3 text-right transition hover:border-gold hover:bg-card-alt"
              >
                <div>
                  <p className="text-sm font-bold">{p.label}</p>
                  <p className="text-xs text-muted">
                    سورة رقم {p.surah} · الآيات {p.from}–{p.to} ({p.to - p.from + 1} مشاهد)
                  </p>
                </div>
                <span className="badge-gold">إدراج</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {tab === "hadith" && (
        <div className="space-y-2">
          <input className="input" placeholder="ابحث في الأحاديث الصحيحة (بدون تشكيل)" value={q} onChange={(e) => setQ(e.target.value)} />
          {hadiths === null && <p className="text-sm text-muted">جارٍ التحميل…</p>}
          {hadiths?.length === 0 && <p className="text-sm text-muted">لا توجد نتائج مطابقة للبحث.</p>}
          <div className="max-h-72 space-y-1.5 overflow-y-auto pl-1">
            {hadiths?.map((h) => (
              <button
                key={h.id}
                disabled={busy}
                className="block w-full rounded-xl border border-line bg-bg-elev/50 p-3 text-right text-sm transition hover:border-gold hover:bg-card-alt"
                onClick={() => run(() => api<Picked>(`/api/content/hadith?id=${h.id}&part=matn`))}
              >
                <p className="font-bold">{h.title || "حديث شريف"}</p>
                <span className="badge-turquoise mt-1">{h.grade}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}
