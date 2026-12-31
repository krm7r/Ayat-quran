"use client";

import { useEffect, useState } from "react";
import { fetchAyat } from "@/components/ContentPicker";
import { DesignCard, type DesignRow } from "@/components/DesignCard";
import { Thumb } from "@/components/Thumb";
import { designFrom, STYLES } from "@/lib/presets";
import { DHIKR, dhikrDesign, LOOK_COUNT } from "@/lib/quick";
import type { ContentPayload } from "@/lib/types";

const AYAT = [
  ["الفاتحة", "1:1-1"], ["آية الكرسي", "2:255-255"], ["الإخلاص", "112:1-4"], ["مع العسر يسرا", "94:5-6"],
  ["لا تقنطوا", "39:53-53"], ["ربنا آتنا", "2:201-201"], ["فاذكروني", "2:152-152"], ["طمأنينة الذكر", "13:28-28"],
];
const FILTERS = [["all", "الكل"], ["reels", "ريلز"], ["ayat", "صور آيات"], ["dhikr", "أذكار"]] as const;

function Card({ href, label, children }: { href: string; label: string; children: React.ReactNode }) {
  return (
    <a href={href} className="block overflow-hidden rounded-xl border border-line bg-card hover:border-gold">
      {children}
      <span className="block truncate p-2 text-center text-xs font-bold">{label}</span>
    </a>
  );
}

export default function Home() {
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>("all");
  const [ayat, setAyat] = useState<Record<string, ContentPayload>>({});
  const [designs, setDesigns] = useState<DesignRow[]>([]);

  useEffect(() => {
    for (const [, ref] of AYAT) {
      const [s, a, b] = ref.split(/[:-]/).map(Number);
      fetchAyat(s, a, b).then((c) => setAyat((m) => ({ ...m, [ref]: c }))).catch(() => {});
    }
    fetch("/api/designs")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setDesigns(d?.designs?.slice(0, 18) ?? []))
      .catch(() => {});
  }, []);

  const show = (id: string) => filter === "all" || filter === id;
  const grid = "grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6";

  /** كل آية في عدة أشكال */
  const cards = (kind: "reels" | "ayat") =>
    [0, 1, 2].flatMap((look) =>
      AYAT.map(([name, ref], i) => {
        const style = (i + look * 4) % STYLES.length;
        const content = ayat[ref];
        const size = kind === "reels" ? "9:16" : "1:1";
        const href = kind === "reels" ? `/reels?ayah=${ref === "1:1-1" ? "1:1-7" : ref}&style=${style}` : `/editor?ayah=${ref}&style=${style}&size=1:1`;
        return (
          <Card key={`${ref}-${look}`} href={href} label={name}>
            {content ? <Thumb page={designFrom(content, style, size)} /> : <div className={`animate-pulse bg-line ${kind === "reels" ? "aspect-[9/16]" : "aspect-square"}`} />}
          </Card>
        );
      }),
    );

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-5">
      <div>
        <h1 className="text-2xl font-bold">اختار تصميم وابدأ</h1>
        <div className="mt-3 flex flex-wrap gap-2">
          {FILTERS.map(([id, label]) => (
            <button key={id} className={`chip ${filter === id ? "chip-on" : ""}`} aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>
          ))}
        </div>
      </div>
      {show("reels") && (
        <section><h2 className="mb-2 font-bold">ريلز</h2><div className={grid}>{cards("reels").slice(0, filter === "all" ? 6 : 24)}</div></section>
      )}
      {show("ayat") && (
        <section><h2 className="mb-2 font-bold">صور آيات</h2><div className={grid}>{cards("ayat").slice(0, filter === "all" ? 12 : 24)}</div></section>
      )}
      {show("dhikr") && (
        <section>
          <h2 className="mb-2 font-bold">أذكار</h2>
          <div className={grid}>
            {Array.from({ length: LOOK_COUNT }, (_, look) =>
              DHIKR.map((text, i) => (
                <Card key={`${i}-${look}`} href={`/editor?dhikr=${i}-${look}`} label={text}><Thumb page={dhikrDesign(i, look)} /></Card>
              )),
            )}
          </div>
        </section>
      )}
      {filter === "all" && designs.length > 0 && (
        <section><h2 className="mb-2 font-bold">تصاميم المستخدمين</h2><div className={grid}>{designs.map((d) => <DesignCard key={d.id} d={d} />)}</div></section>
      )}
    </div>
  );
}
