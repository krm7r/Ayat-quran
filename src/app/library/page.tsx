"use client";

import { BookOpen, Clapperboard, Heart, ImagePlus, Search } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, useApp } from "@/lib/client";

type Ayah = { surah: number; ayah: number; to?: number; surahName: string; text: string };
type Hadith = {
  id: number;
  title: string;
  body: string;
  intro: string;
  attribution: string;
  grade: string;
  reference: string;
  explanation: string;
};
type Surah = { number: number; name: string; ayahs: number };
type HadithData = { results: Hadith[]; count: number; importing: boolean; categories: { id: string; title: string }[] };
type Tab = "ayat" | "hadith" | "dua" | "fav";

export default function Library() {
  const { user, toast } = useApp();
  const [tab, setTab] = useState<Tab>("ayat");
  const [q, setQ] = useState("");
  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [surah, setSurah] = useState(0);
  const [page, setPage] = useState(1);
  const [ayat, setAyat] = useState<Ayah[]>([]);
  const [duas, setDuas] = useState<Ayah[]>([]);
  const [category, setCategory] = useState("");
  const [offset, setOffset] = useState(0);
  const [data, setData] = useState<HadithData | null>(null);
  const [favs, setFavs] = useState<{ kind: string; ref: string }[]>([]);
  const [favAyat, setFavAyat] = useState<Ayah[]>([]);
  const [favHadith, setFavHadith] = useState<Hadith[]>([]);
  const fail = useCallback((e: Error) => toast(e.message), [toast]);

  useEffect(() => {
    api<{ surahs: Surah[] }>("/api/content/quran?surahs=1")
      .then((r) => setSurahs(r.surahs))
      .catch(fail);
  }, [fail]);

  useEffect(() => {
    if (user) {
      api<{ favorites: { kind: string; ref: string }[] }>("/api/favorites")
        .then((r) => setFavs(r.favorites))
        .catch(fail);
    }
  }, [user, fail]);

  useEffect(() => {
    if (tab !== "ayat") return;
    const t = setTimeout(async () => {
      try {
        if (q.trim().length >= 2) {
          setAyat((await api<{ results: Ayah[] }>(`/api/content/quran?q=${encodeURIComponent(q)}`)).results);
        } else if (surah) {
          const s = surahs.find((x) => x.number === surah)!;
          const from = (page - 1) * 20 + 1,
            to = Math.min(s.ayahs, from + 19);
          const r = await api<{ ayahs: { text: string; ref: { from: number } }[] }>(
            `/api/content/quran?surah=${surah}&from=${from}&to=${to}&script=imlai`,
          );
          setAyat(r.ayahs.map((a) => ({ surah, ayah: a.ref.from, surahName: s.name, text: a.text })));
        } else {
          setAyat((await api<{ results: Ayah[] }>("/api/content/quran?curated=general")).results);
        }
      } catch (e) {
        fail(e as Error);
      }
    }, 220);
    return () => clearTimeout(t);
  }, [tab, q, surah, page, surahs, fail]);

  useEffect(() => {
    if (tab === "dua") {
      api<{ results: Ayah[] }>("/api/content/quran?duas=1")
        .then((r) => setDuas(r.results))
        .catch(fail);
    }
  }, [tab, fail]);

  useEffect(() => {
    if (tab !== "hadith") return;
    const load = () =>
      api<HadithData>(`/api/content/hadith?q=${encodeURIComponent(q)}&category=${category}&offset=${offset}`)
        .then(setData)
        .catch(fail);
    const t = setTimeout(load, 220);
    const poll = data?.importing ? setInterval(load, 8000) : undefined;
    return () => {
      clearTimeout(t);
      clearInterval(poll);
    };
  }, [tab, q, category, offset, data?.importing, fail]);

  useEffect(() => {
    if (tab !== "fav") return;
    const ids = favs.filter((f) => f.kind === "hadith").map((f) => f.ref);
    if (ids.length) {
      api<HadithData>(`/api/content/hadith?ids=${ids.join(",")}`)
        .then((r) => setFavHadith(r.results))
        .catch(fail);
    } else setFavHadith([]);

    Promise.all(
      favs
        .filter((f) => f.kind === "ayah")
        .slice(0, 40)
        .map(async (f) => {
          const [, s, from, to] = f.ref.match(/^(\d+):(\d+)-(\d+)$/)!;
          const r = await api<{ text: string; meta: string }>(`/api/content/quran?surah=${s}&from=${from}&to=${to}&script=imlai`);
          return { surah: +s, ayah: +from, to: +to, surahName: surahs.find((x) => x.number === +s)?.name ?? s, text: r.text };
        }),
    )
      .then(setFavAyat)
      .catch(fail);
  }, [tab, favs, surahs, fail]);

  const toggle = async (kind: "ayah" | "hadith", ref: string) => {
    if (!user) return toast("سجّل الدخول لحفظ المفضلة في حسابك");
    try {
      const { on } = await api<{ on: boolean }>("/api/favorites", { kind, ref });
      setFavs((f) => (on ? [{ kind, ref }, ...f] : f.filter((x) => !(x.kind === kind && x.ref === ref))));
    } catch (e) {
      fail(e as Error);
    }
  };

  const actions = (kind: "ayah" | "hadith", ref: string, param: string) => {
    const on = favs.some((f) => f.kind === kind && f.ref === ref);
    return (
      <div className="mt-3 flex flex-wrap gap-2">
        <Link className="btn btn-sm btn-primary" href={`/editor?${kind}=${param}`}>
          <ImagePlus size={14} /> صمّم صورة
        </Link>
        <Link className="btn btn-sm btn-gold" href={`/reels?${kind}=${param}`}>
          <Clapperboard size={14} /> اعمل ريلز
        </Link>
        <button className="btn btn-sm mr-auto" aria-pressed={on} aria-label="مفضلة" onClick={() => toggle(kind, ref)}>
          <Heart size={14} className={on ? "fill-rose-500 text-rose-500" : ""} />
        </button>
      </div>
    );
  };

  const ayahCard = (a: Ayah) => {
    const param = `${a.surah}:${a.ayah}-${a.to ?? a.ayah}`;
    return (
      <article key={param} className="card p-4 transition hover:border-gold/60">
        <div className="mb-2 flex items-center justify-between">
          <span className="badge-gold">
            <BookOpen size={11} /> سورة {a.surahName} · الآية {a.ayah}
            {a.to && a.to > a.ayah ? `–${a.to}` : ""}
          </span>
        </div>
        <p className="quran text-xl leading-loose">{a.text}</p>
        {actions("ayah", param, param)}
      </article>
    );
  };

  const hadithCard = (h: Hadith) => (
    <article key={h.id} className="card p-4 transition hover:border-gold/60">
      <div className="mb-1.5 flex flex-wrap items-center gap-2">
        <span className="badge-turquoise">{h.grade}</span>
        {h.title && <h3 className="text-sm font-bold">{h.title}</h3>}
      </div>
      {h.intro && <p className="text-xs text-muted">{h.intro}</p>}
      <p className="mt-1 text-base font-medium leading-8">{h.body}</p>
      <p className="mt-1.5 text-xs text-gold">{h.attribution || h.reference}</p>
      {actions("hadith", String(h.id), String(h.id))}
    </article>
  );

  const selectedSurah = surahs.find((s) => s.number === surah);
  const pages = selectedSurah ? Math.ceil(selectedSurah.ayahs / 20) : 1;

  return (
    <div className="mx-auto max-w-5xl p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">المكتبة الإسلامية الموثّقة</h1>
          <p className="text-xs text-muted">6,236 آية قرآنية و30 دعاءً قرآنياً وأحاديث صحيحة وحسنة — جاهزة للتصميم المباشر</p>
        </div>
        <Link href="/reels?vibe=sakina" className="btn btn-sm btn-gold">
          <Clapperboard size={14} /> ولّد ريلز تلقائياً من المكتبة
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ["ayat", "آيات قرآنية"],
            ["hadith", "الأحاديث الصحيحة"],
            ["dua", "أدعية القرآن"],
            ["fav", "المفضلة"],
          ] as [Tab, string][]
        ).map(([id, label]) => (
          <button key={id} className={`chip ${tab === id ? "chip-on" : ""}`} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>

      {(tab === "ayat" || tab === "hadith") && (
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="relative">
            <Search size={15} className="pointer-events-none absolute right-3 top-3 text-muted" />
            <input
              className="input pr-9"
              placeholder={tab === "ayat" ? "ابحث في القرآن بدون تشكيل (مثل: تطمئن القلوب)" : "ابحث في الأحاديث الصحيحة…"}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          {tab === "ayat" ? (
            <select
              className="input"
              value={surah}
              onChange={(e) => {
                setSurah(Number(e.target.value));
                setPage(1);
              }}
            >
              <option value={0}>الآيات المختارة</option>
              {surahs.map((s) => (
                <option key={s.number} value={s.number}>
                  {s.number}. سورة {s.name} ({s.ayahs} آية)
                </option>
              ))}
            </select>
          ) : (
            <select
              className="input"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setOffset(0);
              }}
            >
              <option value="">جميع الأبواب</option>
              {data?.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {tab === "ayat" && (
        <div className="space-y-3">
          {ayat.map(ayahCard)}
          {selectedSurah && !q && pages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <button className="btn btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                السابق
              </button>
              <span className="text-xs text-muted">
                صفحة {page} من {pages}
              </span>
              <button className="btn btn-sm" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
                التالي
              </button>
            </div>
          )}
        </div>
      )}

      {tab === "hadith" && (
        <div className="space-y-3">
          {data && (
            <p className="text-xs text-muted">
              إجمالي الأحاديث المتاحة: <strong className="text-gold">{data.count}</strong> حديث صحيح وحسن
              {data.importing ? " · جارٍ استيراد المزيد من HadeethEnc في الخلفية…" : ""}
            </p>
          )}
          {data?.results.map(hadithCard)}
          {data && data.count > 24 && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <button className="btn btn-sm" disabled={offset <= 0} onClick={() => setOffset((o) => Math.max(0, o - 24))}>
                السابق
              </button>
              <span className="text-xs text-muted">
                {offset + 1}–{Math.min(offset + 24, data.count)} من {data.count}
              </span>
              <button className="btn btn-sm" disabled={offset + 24 >= data.count} onClick={() => setOffset((o) => o + 24)}>
                التالي
              </button>
            </div>
          )}
        </div>
      )}

      {tab === "dua" && <div className="space-y-3">{duas.map(ayahCard)}</div>}

      {tab === "fav" && (
        <div className="space-y-3">
          {!user && (
            <div className="card p-6 text-center">
              <p className="mb-3 text-sm text-muted">سجّل الدخول لحفظ آياتك وأحاديثك المفضلة ومزامنتها.</p>
              <Link href="/login" className="btn btn-primary btn-sm">
                تسجيل الدخول
              </Link>
            </div>
          )}
          {user && !favAyat.length && !favHadith.length && (
            <p className="card p-6 text-center text-sm text-muted">لم تضف شيئاً للمفضلة بعد — اضغط القلب على أي آية أو حديث.</p>
          )}
          {favAyat.map(ayahCard)}
          {favHadith.map(hadithCard)}
        </div>
      )}
    </div>
  );
}
