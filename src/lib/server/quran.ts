import hafs from "./hafs.json";
import tanzil from "./tanzil-simple.json";
import { normalizeArabic, toArabicDigits } from "@/lib/arabic";
import type { ContentPayload, SourceRef } from "@/lib/types";

type AyahRef = Extract<SourceRef, { t: "ayah" }>;

type HafsMarkType = { kind: string; side: "before" | "after"; sign: string };
type HafsSurah = { number: number; name_ar: string; name_en: string; ayah_count: number; first_ayah: number };
type HafsDoc = {
  words: string[];
  ayah_starts: number[];
  surahs: HafsSurah[];
  mark_types: HafsMarkType[];
  marks: [number, number][];
};

const simple = tanzil as unknown as string[]; // 6236 verbatim Tanzil ayahs in mushaf order

const AYAH_MARK = "۝";
const ALL_MARK_KINDS = new Set(["waqf", "division", "sajdah", "sajdah_line", "sah", "raised_dot"]);

type LoadedMushaf = {
  doc: HafsDoc;
  offsets: number[]; // word start offsets per surah (1..114)
  globalAyahOffsets: number[]; // ayah start offsets per surah (1..114)
  marksAt: Map<number, HafsMarkType[]>;
  index: string[];
};

let cached: LoadedMushaf | null = null;

function getMushaf(): LoadedMushaf {
  if (cached) return cached;
  const doc = hafs as unknown as HafsDoc;

  const offsets = [0];
  const globalAyahOffsets = [0];
  for (let i = 0; i < doc.surahs.length; i++) {
    const s = doc.surahs[i];
    offsets[s.number] = s.first_ayah;
    globalAyahOffsets[s.number] = globalAyahOffsets[s.number - 1] + (i === 0 ? 0 : doc.surahs[i - 1].ayah_count);
  }

  const marksAt = new Map<number, HafsMarkType[]>();
  for (const [position, typeIdx] of doc.marks) {
    const mark = doc.mark_types[typeIdx];
    if (!mark) continue;
    let list = marksAt.get(position);
    if (!list) {
      list = [];
      marksAt.set(position, list);
    }
    list.push(mark);
  }

  cached = {
    doc,
    offsets,
    globalAyahOffsets,
    marksAt,
    index: simple.map(normalizeArabic),
  };
  return cached;
}

export async function listSurahs() {
  const { doc } = getMushaf();
  return doc.surahs.map((s) => ({
    number: s.number,
    name: s.name_ar,
    ayahs: s.ayah_count,
  }));
}

/** Position of an ayah in the whole mushaf, 1..6236 (used for recitation files). */
export async function globalNumber(surah: number, ayah: number) {
  const { globalAyahOffsets } = getMushaf();
  return globalAyahOffsets[surah] + ayah;
}

export async function validAyahRange(surah: number, from: number, to: number) {
  if (![surah, from, to].every(Number.isInteger) || surah < 1 || surah > 114) return false;
  const { doc } = getMushaf();
  const s = doc.surahs[surah - 1];
  return from >= 1 && to >= from && to <= s.ayah_count && to - from < 30;
}

function renderUthmaniAyah(mushaf: LoadedMushaf, globalIndex: number): string {
  const start = mushaf.doc.ayah_starts[globalIndex];
  const end = globalIndex + 1 < mushaf.doc.ayah_starts.length ? mushaf.doc.ayah_starts[globalIndex + 1] : mushaf.doc.words.length;
  let out = "";
  for (let pos = start; pos < end; pos++) {
    if (pos !== start) out += " ";
    let token = mushaf.doc.words[pos];
    const marksHere = mushaf.marksAt.get(pos);
    if (marksHere) {
      for (const mk of marksHere) {
        if (!ALL_MARK_KINDS.has(mk.kind)) continue;
        token = mk.side === "before" ? `${mk.sign} ${token}` : `${token}${mk.sign}`;
      }
    }
    out += token;
  }
  return out;
}

function ayahMarker(ayahNum: number) {
  return AYAH_MARK + toArabicDigits(ayahNum);
}

export async function getAyat(ref: AyahRef): Promise<ContentPayload> {
  if (!(await validAyahRange(ref.surah, ref.from, ref.to))) throw new Error("مرجع آية غير صحيح");
  const mushaf = getMushaf();
  const surah = mushaf.doc.surahs[ref.surah - 1];
  const multi = ref.to > ref.from;
  const parts: string[] = [];
  for (let n = ref.from; n <= ref.to; n++) {
    const gIdx = mushaf.globalAyahOffsets[ref.surah] + (n - 1);
    const text = ref.script === "imlai" ? simple[gIdx] : renderUthmaniAyah(mushaf, gIdx);
    if (!multi) parts.push(text);
    else parts.push(ref.script === "imlai" ? `${text} ﴿${toArabicDigits(n)}﴾` : `${text} ${ayahMarker(n)}`);
  }
  let words = parts.join(" ").split(" ");
  const total = words.length;
  if (ref.wordFrom !== undefined || ref.wordTo !== undefined) words = words.slice(ref.wordFrom ?? 0, ref.wordTo);
  const range = multi ? `${toArabicDigits(ref.from)}–${toArabicDigits(ref.to)}` : toArabicDigits(ref.from);
  return {
    ref,
    text: words.join(" "),
    meta: `سورة ${surah.name_ar} · الآية ${range}`,
    words: total,
  };
}

export async function searchAyat(query: string, limit = 30) {
  const q = normalizeArabic(query);
  if (q.length < 2) return [];
  const mushaf = getMushaf();
  const { globalAyahOffsets, index } = mushaf;
  const out: { surah: number; ayah: number; surahName: string; text: string }[] = [];
  for (let i = 0; i < index.length && out.length < limit; i++) {
    if (!index[i].includes(q)) continue;
    const surahIdx = globalAyahOffsets.findIndex((o) => o > i);
    const surahNum = surahIdx > 0 ? surahIdx - 1 : 114;
    const ayahNum = i - globalAyahOffsets[surahNum] + 1;
    out.push({
      surah: surahNum,
      ayah: ayahNum,
      surahName: mushaf.doc.surahs[surahNum - 1].name_ar,
      text: simple[i],
    });
  }
  return out;
}

export async function ayatList(refs: [number, number, number][]) {
  const mushaf = getMushaf();
  return refs.map(([s, from, to]) => ({
    surah: s,
    ayah: from,
    to,
    surahName: mushaf.doc.surahs[s - 1].name_ar,
    text: simple.slice(mushaf.globalAyahOffsets[s] + from - 1, mushaf.globalAyahOffsets[s] + to).join(" ۝ "),
  }));
}
