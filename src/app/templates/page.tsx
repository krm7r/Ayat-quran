"use client";

import { Clapperboard, ImagePlus, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchAyat } from "@/components/ContentPicker";
import { DesignCard, type DesignRow } from "@/components/DesignCard";
import { Thumb } from "@/components/Thumb";
import { CATEGORIES } from "@/lib/catalog";
import { api, useApp } from "@/lib/client";
import { designFrom, sceneFrom, TEMPLATES } from "@/lib/presets";
import type { Page } from "@/lib/types";

export default function Templates() {
  const { toast } = useApp();
  const [category, setCategory] = useState("");
  const [q, setQ] = useState("");
  const [designs, setDesigns] = useState<DesignRow[] | null>(null);
  const [starters, setStarters] = useState<Record<string, Page>>({});

  useEffect(() => {
    TEMPLATES.forEach(async (t) => {
      const content = await fetchAyat(...t.ref).catch(() => null);
      if (content) {
        const page: Page = t.kind === "reel" ? (() => {
          const s = sceneFrom(content, t.style);
          return { width: 1080, height: 1920, background: s.background, layers: s.layers };
        })() : designFrom(content, t.style, t.size);
        setStarters((s) => ({ ...s, [t.id]: page }));
      }
    });
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      api<{ designs: DesignRow[] }>(`/api/designs?q=${encodeURIComponent(q)}&category=${category}`)
        .then((r) => setDesigns(r.designs))
        .catch((e) => toast(e.message));
    }, 250);
    return () => clearTimeout(t);
  }, [q, category, toast]);

  const visible = TEMPLATES.filter((t) => (!category || t.category === category) && (!q || t.title.includes(q)));

  return (
    <div className="mx-auto max-w-6xl p-4 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">القوالب والمكتبة العامة</h1>
          <p className="text-xs text-muted">قوالب رسمية للصور والريلز جاهزة للتخصيص الفوري + إبداعات المجتمع</p>
        </div>
        <Link href="/reels?vibe=ramadan" className="btn btn-sm btn-gold">
          <Clapperboard size={14} /> جرّب قوالب الريلز الذكية
        </Link>
      </div>

      <div className="relative">
        <Search size={15} className="pointer-events-none absolute right-3 top-3 text-muted" />
        <input className="input pr-9" placeholder="ابحث في القوالب والتصاميم المنشورة…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        <button className={`chip ${!category ? "chip-on" : ""}`} onClick={() => setCategory("")}>
          الكل
        </button>
        {CATEGORIES.map((c) => (
          <button key={c.id} className={`chip ${category === c.id ? "chip-on" : ""}`} onClick={() => setCategory(c.id)}>
            {c.label}
          </button>
        ))}
      </div>

      {visible.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold">قوالب رسمية جاهزة</h2>
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
            {visible.map((t) => (
              <article key={t.id} className="card flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:border-gold">
                <div className="relative aspect-[4/5] bg-soft p-1">
                  {starters[t.id] && <Thumb page={starters[t.id]} />}
                  {t.kind === "reel" && <span className="badge-turquoise absolute right-2 top-2 bg-black/75">ريلز</span>}
                </div>
                <div className="flex flex-1 flex-col gap-2 p-2.5">
                  <p className="text-sm font-bold">{t.title}</p>
                  <div className="mt-auto flex gap-1.5">
                    <Link href={`/editor?template=${t.id}`} className="btn btn-sm flex-1">
                      <ImagePlus size={12} /> صورة
                    </Link>
                    <Link href={`/reels?ayah=${t.ref[0]}:${t.ref[1]}-${t.ref[2]}`} className="btn btn-sm btn-primary flex-1">
                      <Clapperboard size={12} /> ريلز
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-lg font-bold">تصاميم الاستوديو والمجتمع</h2>
        {designs?.length === 0 && (
          <p className="card p-6 text-center text-sm text-muted">
            لا توجد تصاميم مطابقة. صمّم أول عمل وانشره من المحرر!
          </p>
        )}
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
          {designs?.map((d) => (
            <DesignCard key={d.id} d={d} social />
          ))}
        </div>
      </section>
    </div>
  );
}
