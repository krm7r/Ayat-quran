import { CURATED, QURAN_DUAS, RECITERS, SEQUENTIAL_PASSAGES } from "../../src/lib/catalog";
import { normalizeArabic } from "../../src/lib/arabic";
import { SEED_CATEGORIES, SEED_HADITHS } from "../../src/lib/server/hadith-data";
import { auth, currentUser, fail, json, setup, type D1 } from "../../src/lib/server/account";
import { ayatList, getAyat, globalNumber, listSurahs, searchAyat } from "../../src/lib/server/quran";

type Env = { DB?: D1 };
type Row = { id: string; title: string; type: string; category: string; data: string };

function hadith(p: URLSearchParams) {
  if (p.has("id")) {
    const h = SEED_HADITHS.find((x) => x.id === Number(p.get("id")));
    if (!h) return fail("الحديث غير موجود", 404);
    const text = p.get("part") === "full" && h.intro ? `${h.intro} ${h.body}` : h.body;
    const meta = `${h.grade} · ${h.attribution || h.reference}`;
    return json({ ref: { t: "hadith", id: h.id, part: p.get("part") === "full" ? "full" : "matn" }, text, meta, words: text.split(" ").length });
  }
  const q = normalizeArabic((p.get("q") ?? "").slice(0, 100));
  const ids = p.get("ids")?.split(",").map(Number);
  const cat = p.get("category");
  const all = SEED_HADITHS.filter(
    (h) => (!ids || ids.includes(h.id)) && (!cat || (h.categories as string[]).includes(cat)) &&
      (!q || normalizeArabic(`${h.title} ${h.body} ${h.attribution}`).includes(q)),
  );
  const offset = Math.max(0, Number(p.get("offset")) || 0);
  return json({ count: all.length, importing: false, results: all.slice(offset, offset + 24), categories: SEED_CATEGORIES.filter((c) => !c.parentId) });
}

async function quran(p: URLSearchParams) {
  if (p.has("surahs")) return json({ surahs: await listSurahs(), passages: SEQUENTIAL_PASSAGES });
  if (p.has("q")) return json({ results: await searchAyat(p.get("q")!.slice(0, 100)) });
  if (p.has("duas")) return json({ results: await ayatList(QURAN_DUAS) });
  if (p.has("curated")) return json({ results: await ayatList(CURATED[p.get("curated")!] ?? CURATED.general) });
  const surah = Number(p.get("surah"));
  const from = Number(p.get("from") ?? 1);
  const to = Number(p.get("to") ?? from);
  const script = p.get("script") === "imlai" ? "imlai" : "uthmani";
  try {
    const content = await getAyat({ t: "ayah", surah, from, to, script });
    const ayahs = [];
    for (let n = from; n <= to; n++)
      ayahs.push({ ...(await getAyat({ t: "ayah", surah, from: n, to: n, script })), number: await globalNumber(surah, n) });
    return json({ ...content, ayahs });
  } catch {
    return fail("مرجع آية غير صحيح");
  }
}

export async function onRequest({ request, env }: { request: Request; env: Env }) {
  const url = new URL(request.url);
  const [, area, a, b] = url.pathname.split("/").filter(Boolean);
  const method = request.method;

  if (area === "content" && a === "quran") return quran(url.searchParams);

  if (area === "content" && a === "hadith") return hadith(url.searchParams);
  if (area === "assets" && method === "GET") return json({ assets: [] });

  if (area === "generate") {
    const refs = CURATED[url.searchParams.get("theme") ?? "general"] ?? CURATED.general;
    const [surah, from, to] = refs[Math.floor(Math.random() * refs.length)];
    return json(await getAyat({ t: "ayah", surah, from, to, script: "uthmani" }));
  }

  if (area === "audio") {
    const r = RECITERS.find((x) => x.id === a);
    const n = Number(b);
    if (!r || !Number.isInteger(n) || n < 1 || n > 6236) return fail("تلاوة غير موجودة", 404);
    const up = await fetch(`https://cdn.islamic.network/quran/audio/${r.bitrate}/${r.id}/${n}.mp3`).catch(() => null);
    if (!up?.ok) return fail("تعذر جلب التلاوة", 502);
    return new Response(up.body, { headers: { "content-type": "audio/mpeg", "cache-control": "public, max-age=604800" } });
  }

  if (!env.DB) {
    if (area === "auth" && a === "me") return json({ user: null });
    return fail("قاعدة البيانات غير مربوطة: أضف D1 باسم DB ثم أعد النشر", 503);
  }
  if (method !== "GET" && request.headers.get("origin") !== url.origin) return fail("طلب مرفوض", 403);
  const db = env.DB;
  await setup(db);
  if (area === "auth") {
    if (method === "POST") return auth(db, request, a);
    return json({ user: await currentUser(db, request) });
  }
  const user = await currentUser(db, request);
  const owner = user?.id;

  if (area === "favorites") {
    if (!owner) return method === "GET" ? json({ favorites: [] }) : fail("سجّل الدخول أولاً", 401);
    if (method === "GET")
      return json({ favorites: (await db.prepare("SELECT kind, ref FROM favorites WHERE owner = ? LIMIT 500").bind(owner).all()).results });
    const f = (await request.json().catch(() => ({}))) as { kind?: string; ref?: string };
    const key = [owner, String(f.kind ?? "").slice(0, 20), String(f.ref ?? "").slice(0, 60)];
    const had = await db.prepare("SELECT 1 AS x FROM favorites WHERE owner = ? AND kind = ? AND ref = ?").bind(...key).first();
    await db.prepare(had ? "DELETE FROM favorites WHERE owner = ? AND kind = ? AND ref = ?" : "INSERT INTO favorites VALUES (?, ?, ?)").bind(...key).run();
    return json({ on: !had });
  }
  if (area === "brand" && method === "PUT") {
    if (!owner) return fail("سجّل الدخول أولاً", 401);
    const text = await request.text();
    if (text.length > 2000) return fail("البيانات كبيرة", 413);
    try { JSON.parse(text); } catch { return fail("بيانات غير صحيحة"); }
    await db.prepare("UPDATE users SET brand = ? WHERE id = ?").bind(text, owner).run();
    return json({ ok: true });
  }
  if (area !== "designs" || b) return fail("رفع الملفات والنشر العام غير متاحين في هذه النسخة", 501);
  if (!owner) return method === "GET" && !a ? json({ designs: [] }) : fail("سجّل الدخول لحفظ تصاميمك", 401);

  const shape = (r: Row) => ({ ...r, data: JSON.parse(r.data), status: "private", official: false, author: "أنت", likes: 0, liked: false, saved: false, reviewNote: null, mine: true });

  if (method === "GET" && !a) {
    const { results } = await db.prepare("SELECT * FROM designs WHERE owner = ? ORDER BY updated DESC LIMIT 48").bind(owner).all<Row>();
    return json({ designs: results.map(shape) });
  }
  if (method === "GET") {
    const row = await db.prepare("SELECT * FROM designs WHERE id = ? AND owner = ?").bind(a, owner).first<Row>();
    return row ? json(shape(row)) : fail("التصميم غير موجود", 404);
  }
  if (method === "DELETE" && a) {
    await db.prepare("DELETE FROM designs WHERE id = ? AND owner = ?").bind(a, owner).run();
    return json({ ok: true });
  }
  if ((method === "POST" && !a) || (method === "PUT" && a)) {
    const count = await db.prepare("SELECT COUNT(*) AS n FROM designs WHERE owner = ?").bind(owner).first<{ n: number }>();
    if (!a && (count?.n ?? 0) >= 300) return fail("وصلت للحد الأقصى من التصاميم");
    const text = await request.text();
    if (text.length > 500_000) return fail("التصميم كبير جداً", 413);
    let body: { title?: string; data?: { kind?: string } };
    try { body = JSON.parse(text); } catch { return fail("بيانات غير صحيحة"); }
    if (!body.data?.kind) return fail("بيانات غير صحيحة");
    const title = String(body.title ?? "").slice(0, 100) || "تصميم بلا عنوان";
    const data = JSON.stringify(body.data);
    const id = a ?? crypto.randomUUID();
    if (a) await db.prepare("UPDATE designs SET title = ?, data = ?, updated = ? WHERE id = ? AND owner = ?").bind(title, data, Date.now(), id, owner).run();
    else await db.prepare("INSERT INTO designs VALUES (?, ?, ?, ?, 'general', ?, ?)").bind(id, owner, title, body.data.kind, data, Date.now()).run();
    return json({ id });
  }
  return fail("طلب غير معروف", 405);
}
