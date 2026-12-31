/**
 * Procedural animated backgrounds.
 *
 * Every background here is drawn with Canvas 2D as a pure function of time, so the
 * live preview, the PNG export and the frame-by-frame MP4 export all agree exactly,
 * there is nothing to download, and nothing can 404.
 */

export type Ctx = CanvasRenderingContext2D;

const TAU = Math.PI * 2;
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Small deterministic PRNG (mulberry32) so every device draws the same sky. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

type Speck = { x: number; y: number; r: number; p: number; s: number };

const store = new Map<string, unknown>();
function memo<T>(key: string, make: () => T): T {
  const hit = store.get(key);
  if (hit !== undefined) return hit as T;
  if (store.size > 500) store.clear();
  const made = make();
  store.set(key, made);
  return made;
}

/** Stable scatter of points in 0..1 space, cached per canvas size. */
function specks(W: number, H: number, seed: number, count: number): Speck[] {
  return memo(`sp:${W}:${H}:${seed}:${count}`, () => {
    const rand = rng(seed);
    return Array.from({ length: count }, () => ({
      x: rand(), y: rand(), r: rand(), p: rand() * TAU, s: 0.4 + rand() * 1.7,
    }));
  });
}

/** Soft radial light: the building block of glows, clouds, bokeh and smoke. */
function glow(c: Ctx, x: number, y: number, r: number, rgb: string, a: number) {
  if (r <= 0 || a <= 0.001) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${clamp01(a)})`);
  g.addColorStop(0.45, `rgba(${rgb},${clamp01(a) * 0.42})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}

function disc(c: Ctx, x: number, y: number, r: number, rgb: string, a: number) {
  c.fillStyle = `rgba(${rgb},${clamp01(a)})`;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}


/** Scratch canvas for shapes that need `destination-out`, so the main canvas is untouched. */
const scratchCanvases = new Map<number, { canvas: HTMLCanvasElement; ctx: Ctx }>();
function crescentLayer(size: number) {
  const key = Math.max(32, Math.min(2048, size));
  const hit = scratchCanvases.get(key);
  if (hit) return hit;
  const canvas = document.createElement("canvas");
  canvas.width = key;
  canvas.height = key;
  const made = { canvas, ctx: canvas.getContext("2d")! };
  if (scratchCanvases.size > 12) scratchCanvases.clear();
  scratchCanvases.set(key, made);
  return made;
}

export type MotionDef = {
  id: string;
  label: string;
  group: "سماء" | "ماء" | "جو" | "نور" | "هندسي" | "تجريدي";
  /** suggested gradient behind the animation */
  base: [string, string];
  draw: (c: Ctx, W: number, H: number, t: number) => void;
};

const SKY: [string, string] = ["#061726", "#0b2b3a"];
const NIGHT: [string, string] = ["#050f18", "#0a2030"];
const EMERALD: [string, string] = ["#0a2b26", "#061a1a"];
const DUSK: [string, string] = ["#2b1a2e", "#0d1220"];
const SEA: [string, string] = ["#07242f", "#04121c"];
const WARM: [string, string] = ["#3a2317", "#120a0a"];
const PAPER: [string, string] = ["#efe4cc", "#d9c39a"];
const OLIVE: [string, string] = ["#16281f", "#0a1512"];

export const MOTION: MotionDef[] = [
  /* ---------------------------------------------------------------- sky */
  {
    id: "stars-twinkle", label: "نجوم متلألئة", group: "سماء", base: NIGHT,
    draw(c, W, H, t) {
      const f = specks(W, H, 11, 240);
      const unit = W / 1080;
      for (const s of f) {
        const a = 0.18 + 0.82 * (0.5 + 0.5 * Math.sin(t * s.s + s.p));
        disc(c, s.x * W, s.y * H, (0.55 + s.r * 1.5) * unit, "255,250,236", a * 0.92);
      }
      for (let i = 0; i < 7; i++) {
        const s = f[i * 13];
        glow(c, s.x * W, s.y * H, 34 * unit, "255,244,214", 0.1 + 0.09 * Math.sin(t * 1.2 + i));
      }
    },
  },
  {
    id: "shooting-stars", label: "شهب", group: "سماء", base: NIGHT,
    draw(c, W, H, t) {
      const unit = W / 1080;
      const f = specks(W, H, 23, 170);
      for (const s of f) disc(c, s.x * W, s.y * H, (0.5 + s.r * 1.1) * unit, "235,240,255", 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(t * s.s + s.p)));
      for (let i = 0; i < 3; i++) {
        const cycle = 4.6;
        const local = ((t + i * 1.7) % cycle) / cycle;
        if (local > 0.34) continue;
        const k = local / 0.34;
        const sx = W * (0.95 - (i * 0.19)), sy = H * (0.05 + i * 0.13);
        const len = H * 0.34;
        const hx = sx - len * 0.42 * k, hy = sy + len * k;
        const tx = hx + len * 0.16, ty = hy - len * 0.38;
        const g = c.createLinearGradient(hx, hy, tx, ty);
        g.addColorStop(0, `rgba(255,255,255,${0.9 * (1 - k)})`);
        g.addColorStop(1, "rgba(255,255,255,0)");
        c.strokeStyle = g;
        c.lineWidth = 2.4 * unit;
        c.beginPath();
        c.moveTo(hx, hy);
        c.lineTo(tx, ty);
        c.stroke();
        glow(c, hx, hy, 22 * unit, "255,255,255", 0.75 * (1 - k));
      }
    },
  },
  {
    id: "crescent-glow", label: "هلال متوهج", group: "سماء", base: NIGHT,
    draw(c, W, H, t) {
      const unit = W / 1080;
      const f = specks(W, H, 37, 150);
      for (const s of f) disc(c, s.x * W, s.y * H, (0.5 + s.r) * unit, "232,240,255", 0.2 + 0.55 * (0.5 + 0.5 * Math.sin(t * s.s + s.p)));
      const cx = W * 0.66 + Math.sin(t * 0.15) * W * 0.01;
      const cy = H * 0.24;
      const r = W * 0.13;
      glow(c, cx, cy, r * 3.4, "255,240,205", 0.16 + 0.03 * Math.sin(t * 0.7));
      // The crescent is punched out on its own canvas: a composite op here would erase the sky.
      const crescent = crescentLayer(Math.ceil(r * 2.6));
      crescent.ctx.setTransform(1, 0, 0, 1, 0, 0);
      crescent.ctx.clearRect(0, 0, crescent.canvas.width, crescent.canvas.height);
      const k = crescent.canvas.width / (r * 2.6);
      const mx = crescent.canvas.width / 2, my = crescent.canvas.height / 2, rr = r * k;
      crescent.ctx.globalCompositeOperation = "source-over";
      crescent.ctx.beginPath();
      crescent.ctx.arc(mx, my, rr, 0, TAU);
      crescent.ctx.fillStyle = "rgba(255,247,225,.92)";
      crescent.ctx.fill();
      crescent.ctx.globalCompositeOperation = "destination-out";
      crescent.ctx.beginPath();
      crescent.ctx.arc(mx + rr * 0.44, my - rr * 0.24, rr * 0.94, 0, TAU);
      crescent.ctx.fill();
      crescent.ctx.globalCompositeOperation = "source-over";
      c.drawImage(crescent.canvas, cx - (r * 2.6) / 2, cy - (r * 2.6) / 2, r * 2.6, r * 2.6);
    },
  },
  {
    id: "milky-drift", label: "درب التبانة", group: "سماء", base: DUSK,
    draw(c, W, H, t) {
      const unit = W / 1080;
      for (let i = 0; i < 5; i++) {
        const x = W * (0.18 + i * 0.16) + Math.sin(t * 0.12 + i) * W * 0.03;
        const y = H * (0.5 - i * 0.06) + Math.cos(t * 0.1 + i * 1.7) * H * 0.02;
        glow(c, x, y, W * (0.34 - i * 0.03), i % 2 ? "108,96,168" : "92,120,176", 0.1);
      }
      const f = specks(W, H, 51, 420);
      for (const s of f) {
        const band = 1 - Math.abs(s.y - (0.28 + 0.4 * s.x)) * 2.2;
        if (band <= 0.05) continue;
        disc(c, s.x * W, s.y * H, (0.45 + s.r * 1.1) * unit, "245,240,255", 0.14 + 0.5 * band * (0.6 + 0.4 * Math.sin(t * s.s + s.p)));
      }
    },
  },
  {
    id: "clouds-drift", label: "سحاب منساب", group: "سماء", base: SKY,
    draw(c, W, H, t) {
      const clouds = specks(W, H, 67, 14);
      for (let i = 0; i < clouds.length; i++) {
        const s = clouds[i];
        const x = (((s.x + t * (0.008 + s.s * 0.006)) % 1.35) - 0.18) * W;
        const y = H * (0.08 + s.y * 0.6);
        const r = W * (0.18 + s.r * 0.3);
        glow(c, x, y, r, "208,226,240", 0.05 + s.r * 0.07);
      }
    },
  },
  {
    id: "clouds-night", label: "سحاب ليلي", group: "سماء", base: NIGHT,
    draw(c, W, H, t) {
      glow(c, W * 0.74, H * 0.18, W * 0.5, "180,205,235", 0.12);
      const clouds = specks(W, H, 83, 12);
      for (const s of clouds) {
        const x = (((s.x - t * (0.006 + s.s * 0.005)) % 1.35) - 0.18) * W;
        const y = H * (0.1 + s.y * 0.62);
        glow(c, x, y, W * (0.2 + s.r * 0.26), "120,150,180", 0.07 + s.r * 0.06);
      }
    },
  },
  {
    id: "dawn-shift", label: "فجر يتغير", group: "سماء", base: ["#f3c99a", "#7f9dc0"],
    draw(c, W, H, t) {
      const cycle = (t % 24) / 24;
      const k = 0.5 + 0.5 * Math.sin(cycle * TAU);
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, `rgba(38,60,104,${0.55 - 0.2 * k})`);
      g.addColorStop(0.55, `rgba(226,150,120,${0.1 + 0.24 * k})`);
      g.addColorStop(1, `rgba(255,196,132,${0.18 + 0.3 * k})`);
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
      const sy = H * (0.86 - 0.5 * cycle);
      glow(c, W * 0.5, sy, W * 0.42, "255,214,150", 0.3);
      glow(c, W * 0.5, sy, W * 0.12, "255,246,214", 0.55);
      c.fillStyle = "rgba(255,255,255,.14)";
      c.fillRect(0, H * 0.945, W, H * 0.055);
    },
  },
  {
    id: "aurora", label: "شفق", group: "سماء", base: ["#06121f", "#0b2436"],
    draw(c, W, H, t) {
      const f = specks(W, H, 97, 120);
      for (const s of f) disc(c, s.x * W, s.y * H * 0.6, 0.6 + s.r, "235,245,255", 0.18 + 0.4 * (0.5 + 0.5 * Math.sin(t * s.s + s.p)));
      const bands: [string, number][] = [["120,255,190", 0.1], ["110,190,255", 0.09], ["170,150,255", 0.07]];
      bands.forEach(([rgb, a], i) => {
        c.save();
        c.globalCompositeOperation = "lighter";
        c.beginPath();
        const yBase = H * (0.2 + i * 0.1);
        c.moveTo(0, H);
        for (let x = 0; x <= W; x += W / 24) {
          const y = yBase + Math.sin(x / W * 5 + t * (0.5 + i * 0.22) + i) * H * 0.07 + Math.sin(x / W * 11 - t * 0.7) * H * 0.02;
          c.lineTo(x, y);
        }
        c.lineTo(W, H);
        c.closePath();
        const g = c.createLinearGradient(0, yBase - H * 0.1, 0, H);
        g.addColorStop(0, `rgba(${rgb},${a * 1.6})`);
        g.addColorStop(1, `rgba(${rgb},0)`);
        c.fillStyle = g;
        c.fill();
        c.restore();
      });
    },
  },
  {
    id: "god-rays", label: "أشعة نور", group: "نور", base: ["#0b2a2b", "#071a20"],
    draw(c, W, H, t) {
      const ox = W * 0.5, oy = -H * 0.08;
      c.save();
      c.globalCompositeOperation = "lighter";
      for (let i = 0; i < 9; i++) {
        const a0 = Math.PI / 2 + Math.sin(t * 0.18 + i * 0.7) * 0.22 + (i - 4) * 0.16;
        const spread = 0.035 + (i % 3) * 0.012;
        const len = H * 1.5;
        const g = c.createLinearGradient(ox, oy, ox + Math.cos(a0) * len, oy + Math.sin(a0) * len);
        g.addColorStop(0, `rgba(255,238,190,${0.14 - (i % 3) * 0.03})`);
        g.addColorStop(1, "rgba(255,238,190,0)");
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(ox, oy);
        c.lineTo(ox + Math.cos(a0 - spread) * len, oy + Math.sin(a0 - spread) * len);
        c.lineTo(ox + Math.cos(a0 + spread) * len, oy + Math.sin(a0 + spread) * len);
        c.closePath();
        c.fill();
      }
      c.restore();
      glow(c, ox, oy, W * 0.5, "255,240,200", 0.16);
    },
  },
  {
    id: "sun-glow", label: "شمس دافئة", group: "نور", base: ["#3a2418", "#120c0a"],
    draw(c, W, H, t) {
      const cx = W * 0.5, cy = H * 0.3 + Math.sin(t * 0.2) * H * 0.006;
      const pulse = 0.5 + 0.5 * Math.sin(t * 0.9);
      glow(c, cx, cy, W * (0.74 + pulse * 0.05), "255,196,120", 0.16);
      glow(c, cx, cy, W * 0.32, "255,220,160", 0.3);
      disc(c, cx, cy, W * 0.11, "255,247,224", 0.86);
      c.save();
      c.globalCompositeOperation = "lighter";
      c.strokeStyle = `rgba(255,225,170,${0.1 + pulse * 0.06})`;
      c.lineWidth = W * 0.004;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU + t * 0.05;
        const r0 = W * 0.14, r1 = W * (0.2 + 0.05 * ((i + 1) % 3));
        c.beginPath();
        c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        c.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        c.stroke();
      }
      c.restore();
    },
  },

  /* --------------------------------------------------------------- water */
  {
    id: "waves", label: "موج", group: "ماء", base: SEA,
    draw(c, W, H, t) {
      glow(c, W * 0.3, H * 0.1, W * 0.7, "150,200,220", 0.08);
      for (let k = 0; k < 6; k++) {
        const base = H * (0.52 + k * 0.085);
        const amp = H * (0.016 + k * 0.005);
        c.beginPath();
        c.moveTo(0, H);
        for (let x = 0; x <= W; x += W / 40) {
          c.lineTo(x, base + Math.sin(x / W * (4 + k) + t * (0.5 + k * 0.16) + k) * amp);
        }
        c.lineTo(W, H);
        c.closePath();
        c.fillStyle = `rgba(${[14, 22, 30, 40, 52, 66][k]},${70 + k * 10},${88 + k * 9},${0.28 + k * 0.07})`;
        c.fill();
      }
      const f = specks(W, H, 113, 70);
      for (const s of f) {
        const y = H * (0.55 + s.y * 0.42);
        const a = 0.5 + 0.5 * Math.sin(t * (0.8 + s.s) + s.p);
        disc(c, ((s.x + t * 0.01) % 1) * W, y, 1 + s.r * 2, "220,245,255", a * 0.3);
      }
    },
  },
  {
    id: "night-sea", label: "بحر ليلي", group: "ماء", base: SEA,
    draw(c, W, H, t) {
      const horizon = H * 0.58;
      glow(c, W * 0.5, horizon, W * 0.8, "40,80,110", 0.16);
      const mx = W * 0.5, my = H * 0.3;
      glow(c, mx, my, W * 0.26, "210,225,255", 0.2);
      disc(c, mx, my, W * 0.055, "240,246,255", 0.9);
      const g = c.createLinearGradient(0, horizon, 0, H);
      g.addColorStop(0, "rgba(10,34,48,.15)");
      g.addColorStop(1, "rgba(3,12,20,.85)");
      c.fillStyle = g;
      c.fillRect(0, horizon, W, H - horizon);
      const f = specks(W, H, 131, 90);
      for (const s of f) {
        const y = horizon + s.y * (H - horizon);
        const w = W * (0.02 + s.r * 0.09) * (0.4 + (y - horizon) / (H - horizon));
        const a = (0.28 + 0.5 * Math.sin(t * (0.6 + s.s) + s.p)) * (1 - (y - horizon) / (H - horizon) * 0.5);
        disc(c, mx + Math.sin(t * 0.4 + s.p) * W * 0.05 + (s.x - 0.5) * W * 0.3, y, Math.max(1, w * 0.06), "235,244,255", Math.max(0, a) * 0.5);
      }
      const top = specks(W, H, 137, 60);
      for (const s of top) disc(c, s.x * W, s.y * horizon * 0.9, 0.6 + s.r, "230,240,255", 0.2 + 0.4 * (0.5 + 0.5 * Math.sin(t * s.s + s.p)));
    },
  },
  {
    id: "ripples", label: "تموجات ماء", group: "ماء", base: ["#0a2230", "#04121a"],
    draw(c, W, H, t) {
      const unit = W / 1080;
      glow(c, W * 0.5, H * 0.42, W * 0.8, "60,120,150", 0.12);
      const sets = [{ x: 0.36, y: 0.4 }, { x: 0.7, y: 0.62 }, { x: 0.25, y: 0.78 }];
      sets.forEach((s0, si) => {
        for (let i = 0; i < 6; i++) {
          const phase = ((t * 0.18 + i / 6 + si * 0.13) % 1);
          const r = phase * W * 0.62;
          c.strokeStyle = `rgba(180,225,240,${(1 - phase) * 0.3})`;
          c.lineWidth = (2.4 - phase * 1.6) * unit;
          c.beginPath();
          c.ellipse(W * s0.x, H * s0.y, r, r * 0.55, 0, 0, TAU);
          c.stroke();
        }
      });
    },
  },
  {
    id: "ocean-shine", label: "بريق البحر", group: "ماء", base: ["#062b33", "#03121a"],
    draw(c, W, H, t) {
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "rgba(6,40,48,.2)");
      g.addColorStop(0.45, "rgba(8,52,60,.35)");
      g.addColorStop(1, "rgba(2,14,20,.9)");
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
      const f = specks(W, H, 149, 220);
      for (const s of f) {
        const y = H * (0.25 + s.y * 0.72);
        const a = Math.max(0, Math.sin(t * (1.1 + s.s) + s.p)) ** 3;
        disc(c, s.x * W, y, (1.4 + s.r * 3) * (W / 1080), "225,250,255", a * 0.95);
      }
      glow(c, W * 0.5, H * 0.1, W * 0.9, "120,200,210", 0.1);
    },
  },

  /* ----------------------------------------------------------------- air */
  {
    id: "rain", label: "مطر", group: "جو", base: ["#101f2c", "#050c14"],
    draw(c, W, H, t) {
      const unit = W / 1080;
      const f = specks(W, H, 163, 150);
      c.lineCap = "round";
      for (const s of f) {
        const y = ((s.y + t * (0.35 + s.s * 0.22)) % 1.2 - 0.1) * H;
        const len = H * (0.03 + s.r * 0.05);
        c.strokeStyle = `rgba(200,225,255,${0.1 + s.r * 0.28})`;
        c.lineWidth = (0.7 + s.r * 1.5) * unit;
        c.beginPath();
        c.moveTo(s.x * W, y);
        c.lineTo(s.x * W - len * 0.16, y + len);
        c.stroke();
      }
    },
  },
  {
    id: "snow", label: "ثلج", group: "جو", base: ["#132433", "#070f18"],
    draw(c, W, H, t) {
      const unit = W / 1080;
      const f = specks(W, H, 179, 150);
      for (const s of f) {
        const y = ((s.y + t * (0.04 + s.s * 0.05)) % 1.1 - 0.05) * H;
        const x = s.x * W + Math.sin(t * 0.5 + s.p) * W * 0.025;
        const a = 0.28 + s.r * 0.5;
        glow(c, x, y, (7 + s.r * 12) * unit, "235,246,255", a * 0.6);
        disc(c, x, y, (1.4 + s.r * 2.8) * unit, "255,255,255", Math.min(1, a * 1.35));
      }
    },
  },
  {
    id: "smoke", label: "دخان", group: "جو", base: ["#101a1e", "#050a0c"],
    draw(c, W, H, t) {
      const f = specks(W, H, 193, 14);
      for (const s of f) {
        const y = H * 1.1 - ((s.y * 0.7 + (t * (0.035 + s.s * 0.02))) % 1.25) * H;
        const x = s.x * W + Math.sin(t * 0.24 + s.p) * W * 0.06;
        glow(c, x, y, W * (0.18 + s.r * 0.24), "196,212,216", 0.08 + s.r * 0.07);
      }
    },
  },
  {
    id: "fog", label: "ضباب", group: "جو", base: ["#122026", "#06100f"],
    draw(c, W, H, t) {
      for (let k = 0; k < 7; k++) {
        const y = H * (0.12 + k * 0.12) + Math.sin(t * 0.22 + k) * H * 0.01;
        const x = W * (0.5 + Math.sin(t * 0.12 + k * 1.3) * 0.14);
        glow(c, x, y, W * 0.62, "205,220,220", 0.075);
      }
    },
  },
  {
    id: "embers", label: "جمرات", group: "جو", base: WARM,
    draw(c, W, H, t) {
      glow(c, W * 0.5, H * 0.95, W * 0.9, "255,140,60", 0.16);
      const f = specks(W, H, 211, 90);
      const unit = W / 1080;
      for (const s of f) {
        const y = H * 1.02 - ((s.y + t * (0.05 + s.s * 0.055)) % 1.05) * H;
        const x = s.x * W + Math.sin(t * 0.7 + s.p) * W * 0.03;
        const flick = 0.4 + 0.6 * Math.sin(t * (2 + s.s * 3) + s.p);
        glow(c, x, y, (8 + s.r * 16) * unit, "255,150,70", flick * 0.35);
        disc(c, x, y, (0.8 + s.r * 1.6) * unit, "255,214,150", flick);
      }
    },
  },
  {
    id: "fireflies", label: "ذباب النور", group: "جو", base: ["#0b1f18", "#040d0a"],
    draw(c, W, H, t) {
      const f = specks(W, H, 227, 34);
      const unit = W / 1080;
      for (const s of f) {
        const x = s.x * W + Math.sin(t * (0.3 + s.s * 0.3) + s.p) * W * 0.1;
        const y = s.y * H * 0.95 + Math.cos(t * (0.24 + s.s * 0.22) + s.p * 1.4) * H * 0.06;
        const a = Math.max(0, Math.sin(t * (0.9 + s.s) + s.p)) ** 2;
        glow(c, x, y, (22 + s.r * 24) * unit, "210,255,170", a * 0.5);
        disc(c, x, y, (1.4 + s.r * 1.6) * unit, "240,255,214", a);
      }
    },
  },
  {
    id: "gold-dust", label: "غبار ذهبي", group: "جو", base: ["#1b2216", "#0a0d08"],
    draw(c, W, H, t) {
      const f = specks(W, H, 241, 60);
      const unit = W / 1080;
      for (const s of f) {
        const x = ((s.x + Math.sin(t * 0.2 + s.p) * 0.05 + t * 0.006) % 1) * W;
        const y = ((s.y - t * (0.008 + s.r * 0.01)) % 1 + 1) % 1 * H;
        const a = 0.15 + 0.4 * (0.5 + 0.5 * Math.sin(t * (0.7 + s.s) + s.p));
        glow(c, x, y, (14 + s.r * 26) * unit, "240,205,140", a * 0.5);
      }
      glow(c, W * 0.2, H * 0.15, W * 0.7, "255,220,160", 0.07);
    },
  },
  {
    id: "bokeh-glow", label: "بوكيه ضوء", group: "نور", base: ["#0d1f18", "#050b09"],
    draw(c, W, H, t) {
      const f = specks(W, H, 257, 42);
      const unit = W / 1080;
      for (const s of f) {
        const x = ((s.x + Math.sin(t * 0.16 + s.p) * 0.04) % 1) * W;
        const y = ((s.y + Math.cos(t * 0.13 + s.p * 1.3) * 0.03) % 1) * H;
        const a = 0.1 + 0.22 * (0.5 + 0.5 * Math.sin(t * (0.5 + s.s * 0.5) + s.p));
        const r = (30 + s.r * 90) * unit;
        const g = c.createRadialGradient(x, y, r * 0.55, x, y, r);
        g.addColorStop(0, `rgba(255,214,150,${a * 0.5})`);
        g.addColorStop(0.82, `rgba(255,206,132,${a})`);
        g.addColorStop(1, "rgba(255,206,132,0)");
        c.fillStyle = g;
        c.beginPath();
        c.arc(x, y, r, 0, TAU);
        c.fill();
      }
    },
  },
  {
    id: "lantern-bokeh", label: "أنوار معلقة", group: "نور", base: ["#141a12", "#070a06"],
    draw(c, W, H, t) {
      const f = specks(W, H, 271, 12);
      for (const s of f) {
        const x = s.x * W + Math.sin(t * 0.4 + s.p) * W * 0.012;
        const y = H * (0.08 + s.y * 0.6) + Math.sin(t * 0.5 + s.p) * H * 0.008;
        const a = 0.5 + 0.35 * Math.sin(t * (0.8 + s.s) + s.p);
        glow(c, x, y, W * (0.09 + s.r * 0.06), "255,190,110", 0.22 * a);
        glow(c, x, y, W * 0.035, "255,230,180", 0.5 * a);
      }
    },
  },

  /* ------------------------------------------------------------- geometry */
  {
    id: "pattern-rotate", label: "نقش دوّار", group: "هندسي", base: EMERALD,
    draw(c, W, H, t) {
      const unit = W / 1080;
      c.save();
      c.translate(W / 2, H / 2);
      c.rotate(t * 0.045);
      c.strokeStyle = "rgba(216,181,106,.22)";
      c.lineWidth = 2 * unit;
      const step = W * 0.16;
      const extent = Math.hypot(W, H);
      for (let y = -extent; y <= extent; y += step) {
        for (let x = -extent; x <= extent; x += step) {
          const r = step * 0.42;
          for (const turn of [0, Math.PI / 4]) {
            c.beginPath();
            for (let i = 0; i < 4; i++) {
              const a = turn + (i * Math.PI) / 2;
              c[i ? "lineTo" : "moveTo"](x + Math.cos(a) * r, y + Math.sin(a) * r);
            }
            c.closePath();
            c.stroke();
          }
        }
      }
      c.restore();
      glow(c, W / 2, H / 2, W * 0.6, "180,230,190", 0.05);
    },
  },
  {
    id: "pattern-zoom", label: "نقش متوسع", group: "هندسي", base: EMERALD,
    draw(c, W, H, t) {
      const unit = W / 1080;
      c.save();
      c.translate(W / 2, H / 2);
      const z = 1 + 0.22 * Math.sin(t * 0.22);
      c.scale(z, z);
      c.rotate(Math.sin(t * 0.1) * 0.05);
      c.strokeStyle = "rgba(216,181,106,.2)";
      c.lineWidth = 2 * unit;
      const step = W * 0.18;
      const extent = Math.hypot(W, H) * 0.8;
      for (let y = -extent; y <= extent; y += step) {
        for (let x = -extent; x <= extent; x += step) {
          c.beginPath();
          c.arc(x, y, step * 0.4, 0, TAU);
          c.stroke();
          c.beginPath();
          c.moveTo(x - step * 0.3, y);
          c.lineTo(x + step * 0.3, y);
          c.moveTo(x, y - step * 0.3);
          c.lineTo(x, y + step * 0.3);
          c.stroke();
        }
      }
      c.restore();
    },
  },
  {
    id: "rings-pulse", label: "حلقات متوسعة", group: "هندسي", base: ["#0a2030", "#04101a"],
    draw(c, W, H, t) {
      const unit = W / 1080;
      const cx = W * 0.5, cy = H * 0.42;
      glow(c, cx, cy, W * 0.5, "150,220,235", 0.1 + 0.04 * Math.sin(t));
      const maxR = Math.hypot(W, H) * 0.6;
      for (let i = 0; i < 14; i++) {
        const k = ((t * 0.13 + i / 14) % 1);
        c.strokeStyle = `rgba(200,240,245,${(1 - k) * 0.26})`;
        c.lineWidth = (3.4 - k * 2.6) * unit;
        c.beginPath();
        c.arc(cx, cy, k * maxR, 0, TAU);
        c.stroke();
      }
    },
  },
  {
    id: "arabesque-flow", label: "أرابيسك سائل", group: "هندسي", base: OLIVE,
    draw(c, W, H, t) {
      const unit = W / 1080;
      c.strokeStyle = "rgba(216,181,106,.2)";
      c.lineWidth = 2.2 * unit;
      for (let k = 0; k < 9; k++) {
        const y0 = H * (k / 9);
        c.beginPath();
        for (let x = 0; x <= W; x += W / 60) {
          const y = y0 + Math.sin(x / W * TAU * 1.5 + t * 0.6 + k) * H * 0.05 + Math.sin(x / W * TAU * 3 - t * 0.4) * H * 0.018;
          c[x ? "lineTo" : "moveTo"](x, y);
        }
        c.stroke();
      }
      for (let k = 0; k < 6; k++) {
        const x0 = W * (k / 6);
        c.beginPath();
        for (let y = 0; y <= H; y += H / 60) {
          const x = x0 + Math.sin(y / H * TAU * 1.2 - t * 0.5 + k) * W * 0.05;
          c[y ? "lineTo" : "moveTo"](x, y);
        }
        c.stroke();
      }
    },
  },
  {
    id: "grid-perspective", label: "شبكة منظور", group: "هندسي", base: ["#08131f", "#040a10"],
    draw(c, W, H, t) {
      const unit = W / 1080;
      const horizon = H * 0.42;
      const vx = W * 0.5;
      glow(c, vx, horizon, W * 0.5, "120,180,220", 0.12);
      c.strokeStyle = "rgba(140,200,230,.2)";
      c.lineWidth = 1.6 * unit;
      for (let i = -10; i <= 10; i++) {
        c.beginPath();
        c.moveTo(vx + i * W * 0.02, horizon);
        c.lineTo(vx + i * W * 0.32, H * 1.05);
        c.stroke();
      }
      for (let i = 0; i < 16; i++) {
        const k = ((i / 16 + t * 0.08) % 1);
        const y = horizon + (H - horizon) * k * k;
        const a = 0.05 + k * 0.28;
        c.strokeStyle = `rgba(140,200,230,${a})`;
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(W, y);
        c.stroke();
      }
    },
  },
  {
    id: "mandala", label: "مندالة", group: "هندسي", base: ["#0b1b2c", "#050d16"],
    draw(c, W, H, t) {
      const unit = W / 1080;
      const cx = W * 0.5, cy = H * 0.45;
      const R = Math.min(W, H) * (0.3 + 0.02 * Math.sin(t * 0.6));
      glow(c, cx, cy, R * 2, "190,220,255", 0.08);
      c.save();
      c.translate(cx, cy);
      c.rotate(t * 0.08);
      c.strokeStyle = "rgba(216,181,106,.28)";
      c.lineWidth = 2 * unit;
      for (let ring = 0; ring < 3; ring++) {
        const r = R * (0.45 + ring * 0.28);
        const petals = 8 + ring * 4;
        for (let i = 0; i < petals; i++) {
          const a = (i / petals) * TAU;
          c.beginPath();
          c.ellipse(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.34, r * 0.16, a, 0, TAU);
          c.stroke();
        }
        c.beginPath();
        c.arc(0, 0, r, 0, TAU);
        c.stroke();
      }
      c.restore();
    },
  },
  {
    id: "starfield-warp", label: "نجوم تتسارع", group: "هندسي", base: ["#050a14", "#01030a"],
    draw(c, W, H, t) {
      const f = specks(W, H, 307, 220);
      const unit = W / 1080;
      const cx = W * 0.5, cy = H * 0.45;
      const maxR = Math.hypot(W, H) * 0.62;
      for (const s of f) {
        const k = (s.r + t * 0.09 * (0.5 + s.s * 0.5)) % 1;
        const r = k * k * maxR;
        const a = Math.min(1, Math.sin(k * Math.PI) * 1.25);
        const x = cx + Math.cos(s.p) * r;
        const y = cy + Math.sin(s.p) * r * 1.4;
        const tail = 1 + k * 60 * unit;
        c.strokeStyle = `rgba(215,235,255,${a})`;
        c.lineWidth = (0.7 + k * 1.8) * unit;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(cx + Math.cos(s.p) * (r - tail * k), cy + Math.sin(s.p) * (r - tail * k) * 1.4);
        c.stroke();
      }
    },
  },

  /* ------------------------------------------------------------ abstract */
  {
    id: "gradient-flow", label: "تدرج متحرك", group: "تجريدي", base: ["#0d3330", "#071a1c"],
    draw(c, W, H, t) {
      c.save();
      c.globalCompositeOperation = "lighter";
      const blobs: [string, number, number, number][] = [
        ["46,120,110", 0.3, 0.32, 0.5], ["24,90,120", 0.72, 0.38, 0.56], ["120,96,40", 0.5, 0.78, 0.44],
      ];
      blobs.forEach(([rgb, bx, by, br], i) => {
        const x = W * (bx + Math.sin(t * (0.12 + i * 0.05) + i) * 0.1);
        const y = H * (by + Math.cos(t * (0.1 + i * 0.04) + i * 1.7) * 0.08);
        glow(c, x, y, W * br, rgb, 0.22);
      });
      c.restore();
    },
  },
  {
    id: "gold-shimmer", label: "لمعان ذهبي", group: "تجريدي", base: ["#1a2418", "#080d07"],
    draw(c, W, H, t) {
      const unit = W / 1080;
      c.save();
      c.translate(W / 2, H / 2);
      c.rotate(-0.35);
      c.translate(-W / 2, -H / 2);
      for (let i = 0; i < 5; i++) {
        const x = ((t * 0.13 + i / 5) % 1.4 - 0.2) * W;
        const g = c.createLinearGradient(x, 0, x + W * 0.16, 0);
        g.addColorStop(0, "rgba(255,226,160,0)");
        g.addColorStop(0.5, "rgba(255,226,160,.13)");
        g.addColorStop(1, "rgba(255,226,160,0)");
        c.fillStyle = g;
        c.fillRect(x, -H, W * 0.16, H * 3);
      }
      c.restore();
      const f = specks(W, H, 331, 40);
      for (const s of f) {
        const a = Math.max(0, Math.sin(t * (0.9 + s.s) + s.p)) ** 3;
        disc(c, s.x * W, s.y * H, (0.8 + s.r * 1.6) * unit, "255,240,200", a * 0.6);
      }
    },
  },
  {
    id: "emerald-mist", label: "ضباب زمردي", group: "تجريدي", base: EMERALD,
    draw(c, W, H, t) {
      for (let i = 0; i < 6; i++) {
        const x = W * (0.5 + Math.sin(t * 0.1 + i * 1.1) * 0.28);
        const y = H * (0.5 + Math.cos(t * 0.08 + i * 0.9) * 0.3);
        glow(c, x, y, W * (0.34 + (i % 3) * 0.08), "90,200,170", 0.07);
      }
      glow(c, W * 0.5, H * 0.5, W * 0.24, "200,255,225", 0.05 + 0.03 * Math.sin(t * 0.5));
    },
  },
  {
    id: "sand-drift", label: "رمال منسابة", group: "تجريدي", base: ["#2a2114", "#120d08"],
    draw(c, W, H, t) {
      const unit = W / 1080;
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "rgba(70,54,30,.14)");
      g.addColorStop(1, "rgba(20,14,8,.7)");
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
      for (let k = 0; k < 5; k++) {
        const y0 = H * (0.2 + k * 0.17);
        c.beginPath();
        c.moveTo(0, H);
        for (let x = 0; x <= W; x += W / 48) {
          c.lineTo(x, y0 + Math.sin(x / W * (2.4 + k) + t * (0.24 + k * 0.1)) * H * (0.02 + k * 0.008));
        }
        c.lineTo(W, H);
        c.closePath();
        c.fillStyle = `rgba(${110 + k * 16},${86 + k * 14},${52 + k * 10},${0.05 + k * 0.035})`;
        c.fill();
      }
      const f = specks(W, H, 349, 60);
      for (const s of f) {
        const x = ((s.x + t * 0.02 * (0.5 + s.s)) % 1) * W;
        const y = s.y * H;
        disc(c, x, y, (0.7 + s.r) * unit, "235,210,160", 0.06 + 0.14 * (0.5 + 0.5 * Math.sin(t * s.s + s.p)));
      }
    },
  },
];

export const motionById = (id: string | undefined): MotionDef => MOTION.find((m) => m.id === id) ?? MOTION[0];

/** Draws the animated layer over whatever the base gradient already painted. */
export function drawMotion(c: Ctx, id: string | undefined, W: number, H: number, t: number) {
  const def = motionById(id);
  c.save();
  try {
    def.draw(c, W, H, Number.isFinite(t) ? Math.max(0, t) : 0);
  } finally {
    c.restore();
  }
}

/** Small static frame used for picker tiles, where animating 30 canvases would waste CPU. */
export function motionSwatch(c: Ctx, id: string, W: number, H: number, colors: [string, string]) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, colors[0]);
  g.addColorStop(1, colors[1]);
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  drawMotion(c, id, W, H, 1.4);
}
