"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { RECITERS } from "@/lib/catalog";
import { DEFAULT_RECITER } from "@/lib/quick";

type Surah = { number: number; name: string; ayahs: number };
export function QuickPick({ onPick, onClose }: { onPick: (s: number, from: number, to: number, reciter: string) => void; onClose: () => void }) {
  const [list, setList] = useState<Surah[]>([]);
  const [surah, setSurah] = useState(2);
  const [from, setFrom] = useState(1);
  const [count, setCount] = useState(10);
  const [reciter, setReciter] = useState(DEFAULT_RECITER);
  useEffect(() => {
    api<{ surahs: Surah[] }>("/api/content/quran?surahs=1").then((r) => setList(r.surahs)).catch(() => {});
  }, []);
  const max = list.find((s) => s.number === surah)?.ayahs ?? 286;
  const start = Math.min(Math.max(1, from), max);
  const end = Math.min(max, start + Math.min(Math.max(1, count), 40) - 1);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onClick={onClose}>
      <div role="dialog" aria-label="اختيار الآيات" className="card w-full max-w-sm space-y-3 p-4" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-bold">اختار الآيات</h2>
        <label className="block text-sm">السورة
          <select className="input mt-1 w-full" value={surah} onChange={(e) => { setSurah(+e.target.value); setFrom(1); }}>
            {list.map((s) => <option key={s.number} value={s.number}>{s.number}. {s.name}</option>)}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-2 text-sm">
          <label>تبدأ من آية<input type="number" className="input mt-1 w-full" min={1} max={max} value={from} onChange={(e) => setFrom(+e.target.value)} /></label>
          <label>عدد الآيات<input type="number" className="input mt-1 w-full" min={1} max={40} value={count} onChange={(e) => setCount(+e.target.value)} /></label>
        </div>
        <label className="block text-sm">القارئ
          <select className="input mt-1 w-full" value={reciter} onChange={(e) => setReciter(e.target.value)}>
            {RECITERS.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </label>
        <button className="btn btn-gold w-full" disabled={!list.length} onClick={() => onPick(surah, start, end, reciter)}>
          اعمل الريلز (الآيات {start} إلى {end})
        </button>
      </div>
    </div>
  );
}
