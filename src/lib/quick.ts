import { fitToClips } from "./audio";
import { api } from "./client";
import { designFrom, emptyReel, sceneFrom, uid } from "./presets";
import type { ContentPayload, ImageDoc, ReelDoc, TextLayer } from "./types";

export const DEFAULT_RECITER = "ar.abdulbasitmurattal";

/** ريلز من آيات متتالية، مدة كل مشهد حسب التلاوة الفعلية */
export async function buildReel(surah: number, from: number, to: number, reciter = DEFAULT_RECITER, style = 0): Promise<ReelDoc> {
  const res = await api<{ ayahs: (ContentPayload & { number: number })[] }>(
    `/api/content/quran?surah=${surah}&from=${from}&to=${to}&script=uthmani`,
  );
  let scenes = res.ayahs.map((a) => sceneFrom(a, style, a.number, reciter));
  let type: ReelDoc["audio"]["type"] = "recitation";
  try {
    scenes = await fitToClips(scenes);
  } catch {
    type = "none";
    scenes = scenes.map((s) => ({ ...s, clip: undefined }));
  }
  const base = emptyReel(style);
  return { ...base, scenes, animation: "words", audio: { ...base.audio, type, reciter } };
}

export const DHIKR = ["صلِّ على محمد ﷺ", "سبحان الله", "الحمد لله", "لا إله إلا الله", "الله أكبر", "أستغفر الله", "سبحان الله وبحمده", "لا حول ولا قوة إلا بالله"];
const LOOKS = [
  ["Aref Ruqaa", 0], ["Reem Kufi", 1], ["Amiri", 6], ["Lalezar", 2], ["Noto Nastaliq Urdu", 9], ["El Messiri", 8],
] as const;
export const LOOK_COUNT = LOOKS.length;

export function dhikrDesign(i: number, look: number): ImageDoc {
  const text = DHIKR[i] ?? DHIKR[0];
  const [font, style] = LOOKS[look] ?? LOOKS[0];
  const page = designFrom({ ref: { t: "ayah", surah: 1, from: 1, to: 1, script: "uthmani" }, text, meta: "", words: 0 }, style, "1:1");
  const body = page.layers.find((l): l is TextLayer => l.type === "text" && l.role === "ayah")!;
  return {
    ...page,
    layers: [
      ...page.layers.filter((l) => l.type === "shape" && l.shape !== "divider-star"),
      { ...body, id: uid(), role: "free", ref: undefined, font, size: text.length > 18 ? 100 : 140, y: page.height / 2, h: page.height * 0.6 },
    ],
  };
}
