export type Stmt = { bind(...v: unknown[]): Stmt; run(): Promise<unknown>; first<T>(): Promise<T | null>; all<T>(): Promise<{ results: T[] }> };
export type D1 = { prepare(q: string): Stmt };
export type User = { id: string; name: string; email: string; role: "user"; brand: unknown };

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff", ...headers } });
export const fail = (error: string, status = 400) => json({ error }, status);

const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const sha = async (s: string) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));

async function derive(password: string, salt: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  // 100000 هو الحد الأقصى المسموح في Workers
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: 100_000 }, key, 256));
}

export async function setup(db: D1) {
  for (const q of [
    "CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT UNIQUE, name TEXT, salt TEXT, hash TEXT, brand TEXT)",
    "CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user TEXT, expires INTEGER)",
    "CREATE TABLE IF NOT EXISTS designs (id TEXT PRIMARY KEY, owner TEXT, title TEXT, type TEXT, category TEXT, data TEXT, updated INTEGER)",
    "CREATE TABLE IF NOT EXISTS favorites (owner TEXT, kind TEXT, ref TEXT, PRIMARY KEY (owner, kind, ref))",
    "CREATE TABLE IF NOT EXISTS limits (k TEXT PRIMARY KEY, n INTEGER, until INTEGER)",
  ])
    await db.prepare(q).run();
}

const tokenOf = (req: Request) => /(?:^|; )session=([0-9a-f]{64})/.exec(req.headers.get("cookie") ?? "")?.[1];
const cookie = (value: string, age: number) => `session=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;

export async function currentUser(db: D1, req: Request): Promise<User | null> {
  const token = tokenOf(req);
  if (!token) return null;
  const row = await db
    .prepare("SELECT u.id, u.name, u.email, u.brand FROM sessions s JOIN users u ON u.id = s.user WHERE s.token = ? AND s.expires > ?")
    .bind(await sha(token), Date.now())
    .first<{ id: string; name: string; email: string; brand: string | null }>();
  return row ? { ...row, role: "user", brand: row.brand ? JSON.parse(row.brand) : null } : null;
}

export async function auth(db: D1, req: Request, action: string): Promise<Response> {
  if (action === "logout") {
    const token = tokenOf(req);
    if (token) await db.prepare("DELETE FROM sessions WHERE token = ?").bind(await sha(token)).run();
    return json({ ok: true }, 200, { "set-cookie": cookie("", 0) });
  }
  if (action !== "login" && action !== "register") return fail("غير موجود", 404);

  // 10 محاولات كل 10 دقائق لكل عنوان
  const k = await sha(`auth:${req.headers.get("cf-connecting-ip") ?? "local"}`);
  const now = Date.now();
  const hit = await db
    .prepare("INSERT INTO limits VALUES (?1, 1, ?2) ON CONFLICT(k) DO UPDATE SET n = CASE WHEN until < ?3 THEN 1 ELSE n + 1 END, until = CASE WHEN until < ?3 THEN ?2 ELSE until END RETURNING n")
    .bind(k, now + 600_000, now)
    .first<{ n: number }>();
  if ((hit?.n ?? 0) > 10) return fail("محاولات كثيرة، حاول بعد 10 دقائق", 429);

  const text = await req.text();
  if (text.length > 2000) return fail("طلب كبير", 413);
  let body: { email?: string; password?: string; name?: string };
  try { body = JSON.parse(text) ?? {}; } catch { return fail("بيانات غير صحيحة"); }
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return fail("البريد الإلكتروني غير صحيح");
  if (password.length < 8 || password.length > 200) return fail("كلمة المرور 8 أحرف على الأقل");

  const found = await db.prepare("SELECT id, salt, hash FROM users WHERE email = ?").bind(email).first<{ id: string; salt: string; hash: string }>();
  let id: string;
  if (action === "register") {
    if (found) return fail("هذا البريد مسجل بالفعل", 409);
    id = crypto.randomUUID();
    const salt = random();
    const name = String(body.name ?? "").trim().slice(0, 60) || email.split("@")[0];
    await db.prepare("INSERT INTO users VALUES (?, ?, ?, ?, ?, NULL)").bind(id, email, name, salt, await derive(password, salt)).run();
  } else {
    const hash = await derive(password, found?.salt ?? "none");
    if (!found || hash !== found.hash) return fail("البريد أو كلمة المرور غير صحيحة", 401);
    id = found.id;
  }

  // انقل التصاميم التي حُفظت على هذا الجهاز قبل إنشاء الحساب
  const device = /(?:^|; )device=([0-9a-f-]{36})/.exec(req.headers.get("cookie") ?? "")?.[1];
  if (device) await db.prepare("UPDATE designs SET owner = ? WHERE owner = ?").bind(id, device).run();

  const token = random();
  await db.prepare("DELETE FROM sessions WHERE expires < ?").bind(now).run();
  await db.prepare("INSERT INTO sessions VALUES (?, ?, ?)").bind(await sha(token), id, now + 30 * 86_400_000).run();
  return json({ ok: true }, 200, { "set-cookie": cookie(token, 30 * 86_400) });
}
