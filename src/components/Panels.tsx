"use client";

import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Camera,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  Lock,
  Shuffle,
  Trash2,
  Type,
  Unlock,
  Upload,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { FONTS, ORNAMENTS, PALETTE_LABELS, STOCK, UTHMANI_FONT } from "@/lib/catalog";
import { motionSwatch } from "@/lib/animated-bg";
import { api, useApp } from "@/lib/client";
import { putLocal } from "@/lib/media";
import { shapeLayer, solid, stockBackground, textLayer, uid } from "@/lib/presets";
import type { Background, CameraMotion, Filter, Layer, Page, PaletteTag, TextLayer } from "@/lib/types";
import { Color, Slider } from "./ui";

export type PageUpdate = (fn: (page: Page) => Page, key?: string) => void;
type Props = { page: Page; update: PageUpdate; selected: string | null; select: (id: string | null) => void };
type LibraryAsset = { id: string; kind: string; name: string };

export function useLibraryAssets() {
  const [assets, setAssets] = useState<LibraryAsset[]>([]);
  useEffect(() => {
    api<{ assets: LibraryAsset[] }>("/api/assets?library=1")
      .then((r) => setAssets(r.assets))
      .catch(() => {});
  }, []);
  return assets;
}

/** Signed-in users upload to their account; guests keep the file in this browser. */
export function UploadButton({ accept, label, onDone }: { accept: string; label: string; onDone: (src: string, file: File) => void }) {
  const { user, toast } = useApp();
  const [busy, setBusy] = useState(false);
  const pick = async (file?: File) => {
    if (!file) return;
    if (file.size > 40 * 1024 * 1024) return toast("الملف أكبر من 40 ميجابايت");
    if (!accept.split(",").some((a) => (a.endsWith("/*") ? file.type.startsWith(a.slice(0, -1)) : file.type === a))) {
      return toast("نوع الملف غير مدعوم");
    }
    setBusy(true);
    try {
      if (user) {
        const form = new FormData();
        form.set("file", file);
        onDone((await api<{ url: string }>("/api/assets", form)).url, file);
      } else onDone(await putLocal(file), file);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <label className="btn w-full">
      <Upload size={15} /> {busy ? "جارٍ الرفع…" : label}
      <input
        type="file"
        accept={accept}
        className="sr-only"
        onChange={(e) => {
          pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </label>
  );
}

/** Live tile for one animated background: a tiny canvas, throttled to keep 34 of them cheap. */
function MotionTile({
  motion,
  base,
  label,
  active,
  onPick,
}: {
  motion: string;
  base: [string, string];
  label: string;
  active: boolean;
  onPick: () => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.round(90 * dpr),
      H = Math.round(120 * dpr);
    el.width = W;
    el.height = H;
    const ctx = el.getContext("2d")!;
    const start = performance.now();
    let raf = 0,
      last = -1;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 110) return;
      last = now;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, W, H);
      motionSwatch(ctx, motion, W, H, base);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [motion, base]);
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onPick}
      className={`group relative aspect-[3/4] overflow-hidden rounded-xl border-2 transition ${
        active ? "border-gold ring-2 ring-gold/30" : "border-line/60 hover:border-gold/60"
      }`}
    >
      <canvas ref={ref} className="size-full object-cover" />
      <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/85 to-transparent px-1 pb-1 pt-3 text-[10px] font-medium text-white">
        {label}
      </span>
    </button>
  );
}

const BG_TABS = [
  { id: "motion", label: `متحركة (${STOCK.filter((s) => s.kind === "motion").length})` },
  { id: "image", label: `صور (${STOCK.filter((s) => s.kind === "image").length})` },
  { id: "video", label: `فيديو (${STOCK.filter((s) => s.kind === "video").length})` },
] as const;

const CAMERA_MOTIONS: [CameraMotion, string][] = [
  ["none", "ثابت"],
  ["zoom-in", "تقريب ناعم"],
  ["zoom-out", "إبعاد سينمائي"],
  ["pan-right", "تحريك يمين"],
  ["pan-left", "تحريك يسار"],
  ["drift", "طفو هادئ"],
];

export function BackgroundPanel({ page, update }: Props) {
  const library = useLibraryAssets();
  const bg = page.background;
  const [kind, setKind] = useState<(typeof BG_TABS)[number]["id"]>("motion");
  const [palette, setPalette] = useState<PaletteTag | "all">("all");
  const set = (patch: Partial<Background>, key = "") => update((p) => ({ ...p, background: { ...p.background, ...patch } }), key);
  const media = (src: string, type: "image" | "video", credit?: string) =>
    set({ type, src, credit, motion: undefined, dim: bg.dim || 0.3, camera: type === "image" ? bg.camera || "zoom-in" : "none" });
  const media_ = bg.type === "image" || bg.type === "video";
  const items = STOCK.filter((s) => s.kind === kind && (palette === "all" || s.palette === palette));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {BG_TABS.map((t) => (
          <button key={t.id} className={`chip ${kind === t.id ? "chip-on" : ""}`} onClick={() => setKind(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Color Palette Filter for Organized Browsing */}
      <div>
        <span className="label">تصفية حسب اللوحة اللونية</span>
        <div className="flex flex-wrap gap-1">
          <button className={`chip !px-2.5 !py-1 !text-[11px] ${palette === "all" ? "chip-on" : ""}`} onClick={() => setPalette("all")}>
            الكل
          </button>
          {(Object.entries(PALETTE_LABELS) as [PaletteTag, string][]).map(([tag, label]) => (
            <button
              key={tag}
              className={`chip !px-2.5 !py-1 !text-[11px] ${palette === tag ? "chip-on" : ""}`}
              onClick={() => setPalette(tag)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-4 gap-2">
        {items.map((s) =>
          s.kind === "motion" ? (
            <MotionTile
              key={s.id}
              motion={s.motion!}
              base={s.base ?? ["#0b2b27", "#06151a"]}
              label={s.label}
              active={bg.type === "motion" && bg.motion === s.motion}
              onPick={() => set(stockBackground(s.id, bg.dim || 0.2))}
            />
          ) : (
            <button
              key={s.id}
              title={s.label}
              onClick={() => set(stockBackground(s.id, bg.dim || 0.3))}
              className={`group relative aspect-[3/4] overflow-hidden rounded-xl border-2 transition ${
                bg.src === s.src ? "border-gold ring-2 ring-gold/30" : "border-line/60 hover:border-gold/60"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.thumb ?? s.src} alt={s.label} loading="lazy" className="size-full object-cover" />
              <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/85 to-transparent px-1 pb-1 pt-3 text-[10px] font-medium text-white">
                {s.label}
              </span>
            </button>
          ),
        )}
        {kind !== "motion" &&
          library
            .filter((a) => a.kind === kind)
            .map((a) => (
              <button
                key={a.id}
                onClick={() => media(`/api/assets/${a.id}`, a.kind as "image" | "video")}
                className="aspect-[3/4] overflow-hidden rounded-xl border border-line text-[10px]"
              >
                {a.kind === "image" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/assets/${a.id}`} alt={a.name} loading="lazy" className="size-full object-cover" />
                ) : (
                  a.name
                )}
              </button>
            ))}
      </div>

      {/* Camera motion (Ken Burns) for Reels & Images */}
      {bg.type === "image" && (
        <div>
          <span className="label">
            <span className="flex items-center gap-1">
              <Camera size={13} className="text-turquoise" /> حركة الكاميرا (Ken Burns)
            </span>
          </span>
          <div className="flex flex-wrap gap-1.5">
            {CAMERA_MOTIONS.map(([id, label]) => (
              <button
                key={id}
                className={`chip ${((bg.camera ?? "zoom-in") === id) ? "chip-on" : ""}`}
                onClick={() => set({ camera: id })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Curated Islamic Color Gradients */}
      <div>
        <span className="label">ألوان وتدرجات إسلامية سريعة</span>
        <div className="flex flex-wrap gap-2">
          {[
            ["#0c4f41", "#05191e"],
            ["#102b5c", "#061124"],
            ["#3d2812", "#120a03"],
            ["#4a1628", "#14050c"],
            ["#0f4c5c", "#1e293b"],
            ["#efe4cc", "#d7be92"],
            ["#faf6ec", "#faf6ec"],
            ["#080c10", "#080c10"],
          ].map(([a, b]) => (
            <button
              key={a + b}
              aria-label="خلفية لونية"
              className="size-8 rounded-full border-2 border-line transition hover:scale-110 hover:border-gold"
              style={{ background: `linear-gradient(135deg,${a},${b})` }}
              onClick={() => set({ ...solid(a, b), pattern: bg.pattern, vignette: bg.vignette ?? 0.25 })}
            />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Color label="اللون الأول" value={bg.color} onChange={(color) => set({ color, type: "gradient", src: undefined, motion: undefined }, "bgc1")} />
        <Color label="اللون الثاني" value={bg.color2} onChange={(color2) => set({ color2, type: "gradient", src: undefined, motion: undefined }, "bgc2")} />
      </div>

      <UploadButton
        accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
        label="ارفع صورة أو فيديو خاص"
        onDone={(src, file) => media(src, file.type.startsWith("video") ? "video" : "image", "رفع المستخدم")}
      />

      {!media_ && bg.type !== "motion" && <Slider label="زاوية التدرج" value={bg.angle} min={0} max={360} suffix="°" onChange={(angle) => set({ angle }, "angle")} />}
      <Slider label="تعتيم الخلفية" value={bg.dim} min={0} max={0.9} step={0.05} onChange={(dim) => set({ dim }, "dim")} />
      <Slider label="تظليل الحواف (Vignette)" value={bg.vignette ?? 0} min={0} max={0.85} step={0.05} onChange={(vignette) => set({ vignette }, "vig")} />
      <Slider label="إضاءة خافتة خلف النص (Scrim)" value={bg.scrim ?? 0} min={0} max={0.7} step={0.05} onChange={(scrim) => set({ scrim }, "scrim")} />
      {media_ && <Slider label="تمويه الخلفية (Blur)" value={bg.blur} min={0} max={40} suffix="px" onChange={(blur) => set({ blur }, "blur")} />}

      {media_ && (
        <div>
          <span className="label">فلتر لوني</span>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["none", "بدون"],
                ["warm", "دافئ"],
                ["cool", "بارد"],
                ["mono", "أبيض وأسود"],
                ["sepia", "عتيق"],
                ["vivid", "زاهي"],
              ] as [Filter, string][]
            ).map(([id, label]) => (
              <button key={id} className={`chip ${bg.filter === id ? "chip-on" : ""}`} onClick={() => set({ filter: id })}>
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <span className="label">نقش هندسي إسلامي</span>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["none", "بدون"],
              ["stars", "نجوم ثمانية"],
              ["grid", "شبكة هندسية"],
              ["dots", "نجوم مضيئة"],
            ] as const
          ).map(([id, label]) => (
            <button key={id} className={`chip ${bg.pattern === id ? "chip-on" : ""}`} onClick={() => set({ pattern: id })}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {bg.credit && <p className="text-[11px] text-muted">المصدر: {bg.credit}</p>}
    </div>
  );
}

export function ElementsPanel({ page, update, select }: Props) {
  const { user } = useApp();
  const add = (layer: Layer) => {
    update((p) => ({ ...p, layers: [...p.layers, layer] }));
    select(layer.id);
  };
  const image = (src: string) =>
    add({
      id: uid(),
      type: "image",
      src,
      radius: 0,
      x: page.width / 2,
      y: page.height / 2,
      w: page.width * 0.35,
      h: page.width * 0.35,
      rotation: 0,
      opacity: 1,
      locked: false,
    });
  return (
    <div className="space-y-4">
      <button
        className="btn w-full"
        onClick={() => add(textLayer({ x: page.width / 2, y: page.height * 0.3, w: page.width * 0.7, h: 180, text: "اكتب نصك هنا", size: 68 }))}
      >
        <Type size={15} /> أضف نصاً حراً أو توقيع القناة
      </button>
      <UploadButton accept="image/jpeg,image/png,image/webp" label="أضف صورة أو شعار قناتك" onDone={image} />
      {user?.brand?.logo && (
        <button
          className="btn w-full"
          onClick={() =>
            add({
              id: uid(),
              type: "image",
              src: user.brand!.logo!,
              radius: 0,
              x: page.width / 2,
              y: page.height * 0.9,
              w: page.width * 0.14,
              h: page.width * 0.14,
              rotation: 0,
              opacity: 1,
              locked: false,
            })
          }
        >
          أضف شعار هويتي المحفوظ
        </button>
      )}
      <div>
        <span className="label">إطارات وفواصل وزخارف إسلامية</span>
        <div className="grid grid-cols-2 gap-2">
          {ORNAMENTS.map((o) => (
            <button key={o.id} className="btn btn-sm" onClick={() => add(shapeLayer(o.id, page))}>
              {o.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function LayerList({ page, update, selected, select }: Props) {
  const move = (index: number, delta: number) => {
    const to = index + delta;
    if (to < 0 || to >= page.layers.length) return;
    update((p) => {
      const layers = [...p.layers];
      [layers[index], layers[to]] = [layers[to], layers[index]];
      return { ...p, layers };
    });
  };
  return (
    <div className="space-y-1.5">
      {[...page.layers].reverse().map((l, rev) => {
        const index = page.layers.length - 1 - rev;
        const label =
          l.type === "text"
            ? l.text.slice(0, 26) || "نص"
            : l.type === "image"
            ? "صورة / شعار"
            : ORNAMENTS.find((o) => o.id === l.shape)?.label ?? l.shape;
        return (
          <div
            key={l.id}
            className={`flex items-center gap-1 rounded-xl border p-1.5 text-xs transition ${
              selected === l.id ? "border-gold bg-brand/15" : "border-line bg-bg-elev/40"
            }`}
          >
            <button className="flex-1 truncate text-right font-medium" onClick={() => select(l.id)}>
              {label}
            </button>
            <button className="btn btn-sm !min-h-7 !px-1.5" aria-label="أعلى" onClick={() => move(index, 1)}>
              <ChevronUp size={13} />
            </button>
            <button className="btn btn-sm !min-h-7 !px-1.5" aria-label="أسفل" onClick={() => move(index, -1)}>
              <ChevronDown size={13} />
            </button>
            <button
              className="btn btn-sm !min-h-7 !px-1.5"
              aria-label="قفل"
              onClick={() =>
                update((p) => ({ ...p, layers: p.layers.map((x) => (x.id === l.id ? { ...x, locked: !x.locked } : x)) }))
              }
            >
              {l.locked ? <Lock size={13} className="text-gold" /> : <Unlock size={13} />}
            </button>
            <button
              className="btn btn-sm !min-h-7 !px-1.5"
              aria-label="إخفاء"
              onClick={() =>
                update((p) => ({ ...p, layers: p.layers.map((x) => (x.id === l.id ? { ...x, opacity: x.opacity > 0 ? 0 : 1 } : x)) }))
              }
            >
              <Eye size={13} className={l.opacity === 0 ? "opacity-35" : ""} />
            </button>
            <button
              className="btn btn-sm !min-h-7 !px-1.5 text-rose"
              aria-label="حذف"
              onClick={() => update((p) => ({ ...p, layers: p.layers.filter((x) => x.id !== l.id) }))}
            >
              <Trash2 size={13} />
            </button>
          </div>
        );
      })}
      {!page.layers.length && <p className="text-xs text-muted">لا توجد طبقات في هذا المشهد بعد.</p>}
    </div>
  );
}

export function LayerProperties({ page, update, selected, select }: Props) {
  const layer = page.layers.find((l) => l.id === selected);
  const onLayer = (patch: Partial<Layer>, key = "") =>
    layer && update((p) => ({ ...p, layers: p.layers.map((l) => (l.id === layer.id ? ({ ...l, ...patch } as Layer) : l)) }), key);

  return (
    <div className="space-y-4">
      <LayerList page={page} update={update} selected={selected} select={select} />
      {!layer && <p className="rounded-xl bg-soft p-2.5 text-xs text-muted">انقر على أي عنصر في المعاينة أو القائمة أعلاه لتعديل خصائصه فوراً.</p>}
      {layer && (
        <div className="space-y-3 border-t border-line pt-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gold">خصائص الطبقة المحددة</span>
            <div className="flex gap-1">
              <button
                className="btn btn-sm"
                aria-label="تكرار الطبقة"
                onClick={() => {
                  const clone = { ...layer, id: uid(), x: layer.x + 30, y: layer.y + 30 } as Layer;
                  update((p) => ({ ...p, layers: [...p.layers, clone] }));
                  select(clone.id);
                }}
              >
                <Copy size={13} />
              </button>
              <button
                className="btn btn-sm text-rose"
                aria-label="حذف الطبقة"
                onClick={() => {
                  update((p) => ({ ...p, layers: p.layers.filter((l) => l.id !== layer.id) }));
                  select(null);
                }}
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>

          {layer.type === "text" && (
            <>
              {layer.role === "free" ? (
                <label className="block">
                  <span className="label">النص</span>
                  <textarea className="input min-h-20" value={layer.text} onChange={(e) => onLayer({ text: e.target.value }, "txt")} />
                </label>
              ) : (
                <p className="rounded-xl border border-gold/30 bg-gold/10 p-2 text-[11px] text-gold">
                  النص الديني موثق من مصدره الأصلي ولا يُعدّل يدوياً حفاظاً على الأمانة. يمكنك تغيير الخط واللون والحجم والموضع بحرية.
                </p>
              )}

              <label className="block">
                <span className="label">الخط العربي</span>
                <select className="input" value={layer.font} onChange={(e) => onLayer({ font: e.target.value })}>
                  <option value={UTHMANI_FONT}>مصحف المدينة — مجمع الملك فهد (للقرآن العثماني)</option>
                  {FONTS.map((f) => (
                    <option key={f.family} value={f.family}>
                      {f.label} ({f.family})
                    </option>
                  ))}
                </select>
              </label>

              <Slider label="حجم الخط" value={layer.size} min={20} max={180} onChange={(size) => onLayer({ size }, "sz")} />
              <Slider label="تباعد الأسطر" value={layer.lineHeight} min={1.1} max={2.8} step={0.05} onChange={(lineHeight) => onLayer({ lineHeight }, "lh")} />

              <div className="grid grid-cols-2 gap-2">
                <Color label="لون النص" value={layer.color} onChange={(color) => onLayer({ color }, "col")} />
                <Color label="تدرج سفلي" value={layer.gradient ?? layer.color} onChange={(gradient) => onLayer({ gradient }, "grad")} />
              </div>
              {layer.gradient && (
                <button className="btn btn-sm" onClick={() => onLayer({ gradient: null })}>
                  إزالة التدرج اللوني
                </button>
              )}

              <div className="flex flex-wrap gap-2">
                <button className={`chip ${layer.weight === 700 ? "chip-on" : ""}`} onClick={() => onLayer({ weight: layer.weight === 700 ? 400 : 700 })}>
                  عريض
                </button>
                {(
                  [
                    ["right", AlignRight],
                    ["center", AlignCenter],
                    ["left", AlignLeft],
                  ] as const
                ).map(([a, Icon]) => (
                  <button key={a} className={`chip ${layer.align === a ? "chip-on" : ""}`} aria-label={a} onClick={() => onLayer({ align: a })}>
                    <Icon size={13} />
                  </button>
                ))}
              </div>

              <Slider label="ظل النص" value={layer.shadow} min={0} max={36} onChange={(shadow) => onLayer({ shadow }, "sh")} />
              <div className="grid grid-cols-2 gap-2">
                <Slider label="سماكة الحد" value={layer.stroke} min={0} max={12} onChange={(stroke) => onLayer({ stroke }, "st")} />
                <Color label="لون الحد" value={layer.strokeColor} onChange={(strokeColor) => onLayer({ strokeColor }, "stc")} />
              </div>
            </>
          )}

          {layer.type === "shape" && (
            <>
              <Color label="لون الزخرفة" value={layer.color} onChange={(color) => onLayer({ color }, "sc")} />
              {layer.shape !== "panel" && <Slider label="السماكة" value={layer.thickness} min={1} max={16} onChange={(thickness) => onLayer({ thickness }, "th")} />}
            </>
          )}

          {layer.type === "image" && (
            <Slider label="تدوير الحواف" value={layer.radius} min={0} max={50} suffix="%" onChange={(radius) => onLayer({ radius }, "rad")} />
          )}

          <Slider label="الشفافية" value={layer.opacity} min={0.05} max={1} step={0.05} onChange={(opacity) => onLayer({ opacity }, "op")} />
          <Slider label="التدوير" value={layer.rotation} min={-180} max={180} suffix="°" onChange={(rotation) => onLayer({ rotation }, "rot")} />
        </div>
      )}
    </div>
  );
}

/** Quick harmonized ornament button used in both editors */
export function QuickOrnamentButton({ page, update }: { page: Page; update: PageUpdate }) {
  return (
    <button
      type="button"
      className="btn btn-sm w-full"
      onClick={() =>
        update((p) => {
          const accents = ["#e5b857", "#2dd4bf", "#f59e0b", "#60a5fa", "#fb7185"];
          const accent = accents[Math.floor(Math.random() * accents.length)];
          const frame = ["frame-double", "frame-arch", "frame-corners"][Math.floor(Math.random() * 3)];
          const divider = ["divider-star", "divider-dots", "divider-wave"][Math.floor(Math.random() * 3)];
          const kept = p.layers.filter((l) => l.type !== "shape" || l.shape === "panel");
          return {
            ...p,
            layers: [
              shapeLayer(frame, p, accent),
              { ...shapeLayer(divider, p, accent), y: p.height * 0.765 },
              ...kept,
            ],
          };
        })
      }
    >
      <Shuffle size={13} className="text-gold" /> بدّل الإطار والزخرفة عشوائياً
    </button>
  );
}
