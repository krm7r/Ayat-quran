"use client";

import {
  BookOpen,
  Dices,
  Download,
  Eye,
  Image as ImageIcon,
  Layers,
  Loader2,
  Redo2,
  Save,
  Send,
  Share2,
  Shapes,
  SlidersHorizontal,
  Sparkles,
  Stamp,
  Undo2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CATEGORIES, SIZES } from "@/lib/catalog";
import { api, download, formatBytes, shareFile, uploadLocalFiles, useApp } from "@/lib/client";
import { getMedia, prepare } from "@/lib/media";
import { generateOrganizedImage } from "@/lib/organized-random";
import { contentLayers, designFrom, resizeDoc, STYLES, TEMPLATES } from "@/lib/presets";
import { renderPage } from "@/lib/render";
import type { ContentPayload, ImageDoc, ImageExportOptions, Layer, TextLayer } from "@/lib/types";
import { ContentPicker, fetchAyat, type Picked } from "./ContentPicker";
import { BackgroundPanel, ElementsPanel, LayerList, LayerProperties, QuickOrnamentButton, type PageUpdate } from "./Panels";
import { Stage } from "./Stage";
import { Slider } from "./ui";
import { dhikrDesign } from "@/lib/quick";
import { useHistory } from "./useHistory";

const ADVANCED: string[] = ["elements", "layers"];
const DRAFT = "draft:image:v2";
const TABS = [
  { id: "layer", label: "النص", icon: SlidersHorizontal },
  { id: "bg", label: "خلفية", icon: ImageIcon },
  { id: "elements", label: "عناصر", icon: Shapes },
  { id: "layers", label: "طبقات", icon: Layers },
] as const;

function contentOf(doc: ImageDoc): ContentPayload | null {
  const body = doc.layers.find((l): l is TextLayer => l.type === "text" && (l.role === "ayah" || l.role === "hadith"));
  if (!body?.ref) return null;
  const meta = doc.layers.find((l): l is TextLayer => l.type === "text" && l.role === "meta");
  return { ref: body.ref, text: body.text, meta: meta?.text ?? "", words: 0 };
}

export function ImageEditor() {
  const { user, toast } = useApp();
  const history = useHistory<ImageDoc>(designFrom(null, 0));
  const doc = history.value;
  const [advanced, setAdvanced] = useState(false);
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("bg");
  const [picking, setPicking] = useState(false);
  const [theme, setTheme] = useState("general");
  const [style, setStyle] = useState(0);
  const [designId, setDesignId] = useState<string | null>(null);
  const [title, setTitle] = useState("تصميمي");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [category, setCategory] = useState("general");
  const [showSafeZone, setShowSafeZone] = useState(false);
  const [exportOpts, setExportOpts] = useState<ImageExportOptions>({ scale: 2, format: "png", quality: 0.94 });
  const saved = useRef("");

  const update: PageUpdate = useCallback(
    (fn, key) => history.set((d) => ({ ...d, ...fn(d) }) as ImageDoc, key),
    [history.set], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const onLayer = useCallback(
    (id: string, patch: Partial<Layer>, key: string) => {
      update((p) => ({ ...p, layers: p.layers.map((l) => (l.id === id ? ({ ...l, ...patch } as Layer) : l)) }), key);
    },
    [update],
  );
  const select = (id: string | null) => {
    setSelected(id);
    if (id) setTab("layer");
  };

  const generate = async (newTheme = theme) => {
    setBusy(true);
    try {
      const next = await generateOrganizedImage(newTheme as never, doc, false);
      setStyle(Math.floor(Math.random() * STYLES.length));
      history.set(() => next);
      setSelected(null);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const restyle = async () => {
    setBusy(true);
    try {
      const next = await generateOrganizedImage(theme as never, doc, true);
      setStyle((s) => (s + 1) % STYLES.length);
      history.set(() => next);
      setSelected(null);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const usePicked = (content: Picked) => {
    update((p) => {
      const [body, meta] = contentLayers(content, p.width, p.height, style);
      if (p.background.type !== "image" && p.background.type !== "video") {
        const light = parseInt(p.background.color.slice(1, 3), 16) > 180;
        body.color = light ? "#17302a" : "#fff8e6";
        body.gradient = null;
      }
      return { ...p, layers: [...p.layers.filter((l) => !(l.type === "text" && l.role !== "free")), body, meta] };
    });
  };

  const applyBrand = () => {
    const brand = user?.brand;
    if (!brand) return toast("أضف هويتك أولاً من صفحة «حسابي».");
    update((p) => {
      const layers = p.layers
        .filter((l) => l.id !== "brand-logo")
        .map((l): Layer => {
          if (l.type === "text") {
            const uthmani = l.role === "ayah" && l.ref?.t === "ayah" && l.ref.script === "uthmani";
            return {
              ...l,
              font: brand.font && !uthmani ? brand.font : l.font,
              color: (l.role === "meta" ? brand.colors[1] : brand.colors[0]) ?? l.color,
              gradient: null,
            };
          }
          return l.type === "shape" && l.shape !== "panel" ? { ...l, color: brand.colors[1] ?? brand.colors[0] ?? l.color } : l;
        });
      const s = Math.min(p.width, p.height) * 0.14;
      if (brand.logo) {
        layers.push({
          id: "brand-logo",
          type: "image",
          src: brand.logo,
          radius: 0,
          x: p.width / 2,
          y: p.height - s * 0.75,
          w: s,
          h: s,
          rotation: 0,
          opacity: 1,
          locked: false,
        });
      }
      return { ...p, layers };
    });
  };

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const open = async () => {
      const id = q.get("design"),
        template = TEMPLATES.find((t) => t.id === q.get("template"));
      if (id) {
        const d = await api<{ id: string; title: string; data: ImageDoc; mine: boolean }>(`/api/designs/${id}`);
        history.reset(d.data);
        setTitle(d.title);
        if (d.mine) {
          setDesignId(d.id);
          saved.current = JSON.stringify([d.title, d.data]);
        }
        return;
      }
      if (template) {
        const [s, f, t] = template.ref;
        history.reset(designFrom(await fetchAyat(s, f, t), template.style, template.size));
        setStyle(template.style);
        return;
      }
      const dhikr = q.get("dhikr")?.match(/^(\d+)-(\d+)$/);
      if (dhikr) return history.reset(dhikrDesign(+dhikr[1], +dhikr[2]));
      const ayah = q.get("ayah")?.match(/^(\d+):(\d+)-(\d+)$/);
      if (ayah) return history.reset(designFrom(await fetchAyat(+ayah[1], +ayah[2], +ayah[3]), Number(q.get("style")) || 0, q.get("size") ?? "9:16"));
      if (q.get("hadith")) return history.reset(designFrom(await api<ContentPayload>(`/api/content/hadith?id=${Number(q.get("hadith"))}`), 1));
      const draft = localStorage.getItem(DRAFT);
      if (draft) {
        const d = JSON.parse(draft) as { doc: ImageDoc; id: string | null; title: string };
        history.reset(d.doc);
        setDesignId(d.id);
        setTitle(d.title);
        return;
      }
      history.reset(designFrom(await api<ContentPayload>("/api/generate"), 0));
    };
    open()
      .catch((e) => toast((e as Error).message))
      .finally(() => {
        setReady(true);
        if (location.search) window.history.replaceState(null, "", "/editor");
      });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(async () => {
      localStorage.setItem(DRAFT, JSON.stringify({ doc, id: designId, title }));
      const snapshot = JSON.stringify([title, doc]);
      if (designId && user && snapshot !== saved.current && !snapshot.includes('"local:')) {
        try {
          await api(`/api/designs/${designId}`, { title, data: doc }, "PUT");
          saved.current = snapshot;
          setStatus("حُفظ في حسابك");
        } catch (e) {
          setStatus((e as Error).message);
        }
      } else if (!designId) setStatus("مسودة محفوظة على جهازك");
    }, 1800);
    return () => clearTimeout(t);
  }, [doc, title, designId, user, ready]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) history.redo();
        else history.undo();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        history.redo();
      }
      if ((e.key === "Delete" || e.key === "Backspace") && selected) {
        update((p) => ({ ...p, layers: p.layers.filter((l) => l.id !== selected || l.locked) }));
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [history.undo, history.redo, selected, update]);

  const save = async (): Promise<string | null> => {
    if (!user) {
      toast("سجّل الدخول لحفظ التصميم في حسابك. يمكنك التنزيل بدون تسجيل.");
      return null;
    }
    setBusy(true);
    try {
      const uploaded = await uploadLocalFiles(doc);
      if (uploaded !== doc && JSON.stringify(uploaded) !== JSON.stringify(doc)) history.set(() => uploaded);
      let id = designId;
      if (id) await api(`/api/designs/${id}`, { title, data: uploaded }, "PUT");
      else id = (await api<{ id: string }>("/api/designs", { title, data: uploaded })).id;
      setDesignId(id);
      saved.current = JSON.stringify([title, uploaded]);
      toast("تم الحفظ في «تصاميمي»");
      return id;
    } catch (e) {
      toast((e as Error).message);
      return null;
    } finally {
      setBusy(false);
    }
  };

  const publish = async () => {
    const id = await save();
    if (!id) return;
    try {
      await api(`/api/designs/${id}/publish`, { category });
      toast("أُرسل للمراجعة، ويظهر في المكتبة العامة بعد الموافقة.");
      setPublishing(false);
    } catch (e) {
      toast((e as Error).message);
    }
  };

  const exportImage = async (share = false) => {
    setBusy(true);
    try {
      await prepare([doc]);
      const w = Math.round(doc.width * exportOpts.scale);
      const h = Math.round(doc.height * exportOpts.scale);
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d")!;
      const k = w / doc.width;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      const scaled = {
        ...doc,
        background: { ...doc.background, blur: doc.background.blur * k },
        layers: doc.layers.map((l) => (l.type === "text" ? { ...l, shadow: l.shadow * k } : l)),
      };
      renderPage(ctx, scaled, getMedia, { t: 1.6, duration: 8, animation: "none" });
      const mime = exportOpts.format === "png" ? "image/png" : exportOpts.format === "webp" ? "image/webp" : "image/jpeg";
      const blob = await new Promise<Blob | null>((r) =>
        canvas.toBlob(r, mime, exportOpts.format === "png" ? undefined : exportOpts.quality),
      );
      if (!blob) throw new Error("تعذّر تصدير الصورة");
      const ext = exportOpts.format === "jpeg" ? "jpg" : exportOpts.format;
      const name = `${title.replace(/[^\p{L}\p{N}_-]+/gu, "-").slice(0, 40) || "ayat"}-${w}x${h}.${ext}`;
      if (share && (await shareFile(blob, name))) return;
      download(blob, name);
      toast(`تم تنزيل الصورة (${w}×${h} · ${formatBytes(blob.size)})`);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const outW = Math.round(doc.width * exportOpts.scale);
  const outH = Math.round(doc.height * exportOpts.scale);
  const estBytes = useMemo(() => {
    const factor = exportOpts.format === "png" ? 1.15 : exportOpts.format === "webp" ? 0.25 * exportOpts.quality : 0.32 * exportOpts.quality;
    return Math.round(outW * outH * factor * 0.45);
  }, [outW, outH, exportOpts.format, exportOpts.quality]);

  return (
    <div className="mx-auto grid max-w-7xl gap-3 p-3 lg:grid-cols-[1fr_400px]">
      <section className="min-w-0">
        {/* Top Toolbar */}
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <input
            className="input !min-h-8 !w-44 !text-xs font-bold"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-label="عنوان التصميم"
            placeholder="عنوان التصميم"
          />

          <select
            aria-label="موضوع التوليد"
            className="input !min-h-8 !w-32 !text-xs"
            value={theme}
            onChange={(e) => setTheme(e.target.value)}
          >
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>

          <button className="btn btn-sm btn-gold" onClick={() => generate()} disabled={busy}>
            <Dices size={14} /> اقتراح تلقائي
          </button>
          <button className="btn btn-sm" onClick={restyle} disabled={busy}>
            <Sparkles size={14} /> بدّل الستايل
          </button>
          <button className="btn btn-sm btn-primary" onClick={() => setPicking(true)}>
            <BookOpen size={14} /> اختر آية/حديثاً
          </button>

          <span className="mr-auto flex gap-1">
            <button className="btn btn-sm" aria-label="تراجع" disabled={!history.canUndo} onClick={history.undo}>
              <Undo2 size={15} />
            </button>
            <button className="btn btn-sm" aria-label="إعادة" disabled={!history.canRedo} onClick={history.redo}>
              <Redo2 size={15} />
            </button>
          </span>
        </div>

        {/* Stage */}
        <div className="pattern relative rounded-2xl border border-line p-3">
          <Stage page={doc} selected={selected} onSelect={select} onLayer={onLayer} maxHeight="58vh" showSafeZone={showSafeZone} />
          {busy && (
            <div className="absolute inset-0 z-10 grid place-items-center rounded-2xl bg-black/50 text-white backdrop-blur-xs">
              <Loader2 className="animate-spin text-gold" size={24} />
            </div>
          )}
        </div>

        {/* Quick Canvas Controls Strip */}
        <div className="card mt-2 flex flex-wrap items-center gap-2 p-2.5">
          {SIZES.map((s) => (
            <button
              key={s.id}
              className={`chip !py-1 !text-[11px] ${doc.width === s.width && doc.height === s.height ? "chip-on" : ""}`}
              onClick={() => history.set((d) => resizeDoc(d, s.width, s.height))}
            >
              {s.label} ({s.id})
            </button>
          ))}
          <button
            className={`chip !py-1 !text-[11px] ${showSafeZone ? "chip-on" : ""}`}
            onClick={() => setShowSafeZone((v) => !v)}
          >
            <Eye size={12} /> حدود ريلز
          </button>
          <QuickOrnamentButton page={doc} update={update} />
        </div>

        {/* Pre-Download Image Quality & Format Controls */}
        <div className="card mt-2.5 space-y-3 p-3">
          <select aria-label="الحجم" className="input w-full" value={exportOpts.scale} onChange={(e) => setExportOpts((o) => ({ ...o, scale: Number(e.target.value) as 1 | 1.5 | 2 }))}>
            {([2, 1.5, 1] as const).map((k) => (
              <option key={k} value={k}>{k === 2 ? "جودة عالية" : k === 1.5 ? "جودة متوسطة" : "جودة خفيفة"} ({doc.width * k}×{doc.height * k})</option>
            ))}
          </select>
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-primary flex-1" onClick={() => exportImage(false)} disabled={busy}>
              <Download size={16} /> تنزيل الصورة
            </button>
            <button className="btn" onClick={() => exportImage(true)} disabled={busy}>
              <Share2 size={15} /> مشاركة
            </button>
            <button className="btn" onClick={save} disabled={busy}>
              <Save size={15} /> حفظ
            </button>
            <button className="btn" onClick={() => setPublishing((p) => !p)} disabled={busy}>
              <Send size={15} /> نشر
            </button>
            {user?.brand && (
              <button className="btn" onClick={applyBrand}>
                <Stamp size={15} /> هويتي
              </button>
            )}
          </div>

          {publishing && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-bg-elev/60 p-2.5">
              <select className="input !min-h-9 !w-40 !text-xs" value={category} onChange={(e) => setCategory(e.target.value)}>
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              <button className="btn btn-gold btn-sm" onClick={publish}>
                إرسال للمراجعة والنشر
              </button>
            </div>
          )}

          {status && <p className="text-[11px] text-muted">{status}</p>}
        </div>
      </section>

      {/* Right Studio Control Dock */}
      <aside className="card h-fit overflow-hidden lg:sticky lg:top-20 lg:max-h-[calc(100vh-96px)] lg:overflow-y-auto">
        <div className="sticky top-0 z-10 grid grid-cols-2 border-b border-line bg-card/95 backdrop-blur">
          {TABS.filter((t) => advanced || !ADVANCED.includes(t.id) || t.id === tab).map((t) => (
            <button
              key={t.id}
              className={`flex items-center justify-center gap-1 py-2.5 text-xs font-medium transition ${
                tab === t.id ? "border-b-2 border-gold bg-brand/15 font-bold text-gold" : "text-muted hover:text-ink"
              }`}
              onClick={() => setTab(t.id)}
            >
              <t.icon size={13} /> {t.label}
            </button>
          ))}
            <button type="button" className="col-span-2 border-t border-line py-1.5 text-xs text-muted" aria-expanded={advanced} onClick={() => setAdvanced((a) => !a)}>
              {advanced ? "إخفاء الأدوات المتقدمة" : "أدوات متقدمة"}
            </button>
        </div>

        <div className="space-y-4 p-3.5">
          {tab === "layer" && <LayerProperties page={doc} update={update} selected={selected} select={select} />}
          {tab === "bg" && <BackgroundPanel page={doc} update={update} selected={selected} select={select} />}
          {tab === "elements" && <ElementsPanel page={doc} update={update} selected={selected} select={select} />}
          {tab === "layers" && <LayerList page={doc} update={update} selected={selected} select={select} />}
        </div>
      </aside>

      {picking && <ContentPicker onPick={usePicked} onClose={() => setPicking(false)} />}
    </div>
  );
}
