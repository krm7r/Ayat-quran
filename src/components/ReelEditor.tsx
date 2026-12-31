"use client";

import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Copy,
  Dices,
  Eye,
  Film,
  Headphones,
  Loader2,
  Music2,
  Pause,
  Play,
  Plus,
  Redo2,
  Save,
  Scissors,
  Send,
  Sparkles,
  Trash2,
  Undo2,
  Wand2,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { fitToClips, mixAudio, totalDuration } from "@/lib/audio";
import { AUDIO_LICENSE, RECITERS, SEQUENTIAL_PASSAGES, SIZES } from "@/lib/catalog";
import { api, useApp } from "@/lib/client";
import { getMedia, getVideo, useMedia } from "@/lib/media";
import {
  applyStyleToScenes,
  DEFAULT_RANDOM_CONFIG,
  generateOrganizedReel,
  pickBackgrounds,
  QUICK_VIBES,
  randomizeOrnamentsOnly,
  type OrganizedRandomConfig,
  type QuickVibe,
} from "@/lib/organized-random";
import { emptyReel, REEL_TEMPLATES, resizeReelDoc, sceneFrom, STYLES, uid } from "@/lib/presets";
import { drawReelFrame, sceneAt } from "@/lib/reel-frame";
import type { Animation, ContentPayload, Layer, Page, ReelDoc, Scene, TextLayer, Transition } from "@/lib/types";
import { ContentPicker, fetchAyat, type Picked } from "./ContentPicker";
import { OrganizedRandomPanel } from "./OrganizedRandomPanel";
import { BackgroundPanel, ElementsPanel, LayerProperties, UploadButton, type PageUpdate } from "./Panels";
import { buildReel } from "@/lib/quick";
import { QuickPick } from "./QuickPick";
import { Stage } from "./Stage";
import { Thumb } from "./Thumb";
import { Slider } from "./ui";
import { VideoExportPanel } from "./VideoExportPanel";
import { useHistory } from "./useHistory";

const DRAFT = "draft:reel:v2";
type Tab = "random" | "content" | "audio" | "motion" | "text" | "bg" | "elements";
const TABS: [Tab, string][] = [
  ["content", "١ الآيات"],
  ["bg", "٢ الخلفية"],
  ["audio", "٣ الصوت"],
  ["text", "٤ الكتابة"],
  ["motion", "٥ الحركة"],
  ["elements", "عناصر"],
];

const ADVANCED: string[] = ["elements"];

const bodyOf = (s: Scene) => s.layers.find((l): l is TextLayer => l.type === "text" && (l.role === "ayah" || l.role === "hadith"));
const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
const blank = (s: Scene) => !s.layers.some((l) => l.type === "text");

export function ReelEditor() {
  const { user, toast, muted } = useApp();
  const history = useHistory<ReelDoc>(emptyReel(0));
  const doc = history.value;
  const [ready, setReady] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const [current, setCurrent] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("content");
  const [quick, setQuick] = useState(false);
  const [picking, setPicking] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [busy, setBusy] = useState("");
  const [marking, setMarking] = useState(false);
  const [showSafeZone, setShowSafeZone] = useState(false);
  const [designId, setDesignId] = useState<string | null>(null);
  const [randomConfig, setRandomConfig] = useState<OrganizedRandomConfig>(DEFAULT_RANDOM_CONFIG);
  const [lastSummary, setLastSummary] = useState("");
  const [samplingReciter, setSamplingReciter] = useState<string | null>(null);
  const sampleAudioRef = useRef<HTMLAudioElement | null>(null);

  const canvas = useRef<HTMLCanvasElement>(null);
  const audio = useRef<{ ctx: AudioContext; start: number } | null>(null);
  const frame = useRef(0);
  const token = useRef(0);

  const index = Math.min(current, doc.scenes.length - 1);
  const scene = doc.scenes[index];
  const page: Page = { width: doc.width, height: doc.height, background: scene.background, layers: scene.layers };
  const total = totalDuration(doc);
  useMedia(doc.scenes.map((s) => ({ width: doc.width, height: doc.height, background: s.background, layers: s.layers })));

  const patchScene = useCallback(
    (i: number, patch: Partial<Scene>, key = "") => {
      history.set((d) => ({ ...d, scenes: d.scenes.map((s, n) => (n === i ? { ...s, ...patch } : s)) }), key);
    },
    [history.set], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const update: PageUpdate = (fn, key = "") =>
    history.set((d) => {
      const s = d.scenes[index];
      const next = fn({ width: d.width, height: d.height, background: s.background, layers: s.layers });
      return {
        ...d,
        scenes: d.scenes.map((x, n) => (n === index ? { ...x, background: next.background, layers: next.layers } : x)),
      };
    }, key && `${index}-${key}`);

  const select = (id: string | null) => {
    setSelected(id);
    if (id) setTab("text");
  };

  const onLayer = (id: string, patch: Partial<Layer>, key: string) =>
    update((p) => ({ ...p, layers: p.layers.map((l) => (l.id === id ? ({ ...l, ...patch } as Layer) : l)) }), key);

  const stop = useCallback(() => {
    token.current++;
    cancelAnimationFrame(frame.current);
    audio.current?.ctx.close().catch(() => {});
    audio.current = null;
    setPlaying(false);
    setMarking(false);
  }, []);

  const stopSample = useCallback(() => {
    if (sampleAudioRef.current) {
      sampleAudioRef.current.pause();
      sampleAudioRef.current = null;
    }
    setSamplingReciter(null);
  }, []);

  useEffect(() => {
    return () => {
      stop();
      stopSample();
    };
  }, [stop, stopSample]);

  const auditionReciter = (reciterId: string) => {
    if (samplingReciter === reciterId) {
      stopSample();
      return;
    }
    stopSample();
    if (muted) {
      toast("الصوت مكتوم من الشريط العلوي — فعّله لسماع عينة القارئ");
      return;
    }
    const r = RECITERS.find((x) => x.id === reciterId);
    const el = new Audio(`/api/audio/${reciterId}/${r?.sampleAyah ?? 1}`);
    el.volume = Math.min(1, doc.audio.volume ?? 1);
    el.onended = () => setSamplingReciter(null);
    el.onerror = () => {
      setSamplingReciter(null);
      toast("تعذّر تحميل عينة التلاوة الآن");
    };
    sampleAudioRef.current = el;
    setSamplingReciter(reciterId);
    el.play().catch(() => {
      setSamplingReciter(null);
      toast("انقر مرة أخرى لتشغيل العينة الصوتية");
    });
  };

  const play = async (from = time >= total - 0.05 ? 0 : time, mark = false) => {
    stop();
    stopSample();
    const run = token.current;
    setPlaying(true);
    try {
      const ctx = new AudioContext();
      const mix = muted ? null : await mixAudio(doc);
      if (run !== token.current) return void ctx.close();
      await ctx.resume();
      if (mix) {
        const node = ctx.createBufferSource();
        node.buffer = mix;
        node.connect(ctx.destination);
        node.start(0, from);
      }
      audio.current = { ctx, start: ctx.currentTime - from };
      setMarking(mark);
      let lastScene = -1;
      const tick = () => {
        if (run !== token.current || !audio.current || !canvas.current) return;
        const t = audio.current.ctx.currentTime - audio.current.start;
        if (t >= total) {
          setTime(total);
          stop();
          return;
        }
        const at = sceneAt(doc, t);
        if (at.index !== lastScene) {
          lastScene = at.index;
          const bg = doc.scenes[at.index].background;
          if (bg.type === "video" && bg.src) getVideo(bg.src)?.play().catch(() => {});
          if (!mark) setCurrent(at.index);
        }
        drawReelFrame(canvas.current.getContext("2d")!, doc, t, getMedia);
        setTime(t);
        frame.current = requestAnimationFrame(tick);
      };
      tick();
    } catch (e) {
      stop();
      toast((e as Error).message);
    }
  };

  const seek = (t: number) => {
    stop();
    setTime(t);
    setCurrent(sceneAt(doc, t).index);
    setSelected(null);
  };

  const goTo = (i: number) => {
    stop();
    setCurrent(i);
    setSelected(null);
    setTime(doc.scenes.slice(0, i).reduce((s, x) => s + x.duration, 0));
  };

  const quickReel = async (s: number, from: number, to: number, reciter: string) => {
    stop();
    setQuick(false);
    setBusy("تجهيز الآيات والتلاوة…");
    try {
      const next = await buildReel(s, from, to, reciter);
      history.set(() => next);
      setCurrent(0);
      setTime(0);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy("");
    }
  };

  /** Organized Random Generation (Quick Vibe OR Custom Lock Matrix) */
  const runOrganizedRandom = async (vibe?: Partial<QuickVibe>) => {
    stop();
    stopSample();
    const activeConfig: OrganizedRandomConfig = vibe
      ? {
          ...randomConfig,
          theme: vibe.theme ?? randomConfig.theme,
          sceneCount: vibe.sceneCount ?? randomConfig.sceneCount,
          bgPool: vibe.bgPool ?? randomConfig.bgPool,
          bgMode: vibe.bgMode ?? randomConfig.bgMode,
          palette: vibe.palette ?? randomConfig.palette,
          locks: {
            content: false,
            bg: false,
            reciter: false,
            motion: false,
            style: false,
            ornaments: false,
          },
        }
      : randomConfig;
    setBusy(vibe ? `تجهيز قالب «${vibe.name}»…` : "توليد ريلز منظم عشوائي…");
    try {
      const { doc: next, summary } = await generateOrganizedReel(activeConfig, doc, vibe);
      history.set(() => ({ ...next, animation: "words" }));
      setLastSummary(summary);
      setCurrent(0);
      setSelected(null);
      setTime(0);
      toast(`تم التوليد المنظم: ${summary}`);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy("");
    }
  };

  /** Single-Element Quick Dice Actions (preserve text, change only one visual/audio dimension) */
  const diceBackground = () => {
    stop();
    const bgs = pickBackgrounds(
      doc.scenes.length,
      randomConfig.bgPool,
      randomConfig.bgMode,
      randomConfig.palette,
      undefined,
      scene.background.camera ?? "zoom-in",
    );
    history.set((d) => ({
      ...d,
      scenes: d.scenes.map((s, i) => ({ ...s, background: bgs[i] })),
    }));
    toast("تم تبديل الخلفية بنظام متناسق لكل المشاهد");
  };

  const diceStyle = () => {
    const idx = Math.floor(Math.random() * STYLES.length);
    history.set((d) => applyStyleToScenes(d, idx));
    toast(`تم تطبيق ستايل «${STYLES[idx].name}»`);
  };

  const diceOrnaments = () => {
    history.set((d) => ({
      ...d,
      scenes: d.scenes.map((s) => ({
        ...s,
        layers: randomizeOrnamentsOnly({ width: d.width, height: d.height, layers: s.layers }),
      })),
    }));
    toast("تم تبديل الإطارات والزخارف لكل المشاهد");
  };

  const diceReciter = () => {
    const others = RECITERS.filter((r) => r.id !== doc.audio.reciter);
    const chosen = others[Math.floor(Math.random() * others.length)];
    changeReciter(chosen.id);
  };

  /** One scene per ayah, each timed by its recitation. */
  const addContent = async (content: Picked) => {
    setBusy("تجهيز المشاهد…");
    try {
      const style = Math.max(0, STYLES.findIndex((s) => s.bg.src === scene.background.src && s.bg.color === scene.background.color));
      const reciter = doc.audio.reciter;
      const items = content.ayahs ?? [content];
      let scenes = items.map((item) => {
        const s = sceneFrom(item, style, "number" in item ? (item.number as number) : undefined, reciter);
        return blank(scene) ? s : { ...s, background: { ...scene.background } };
      });
      const recite = content.ref.t === "ayah" && doc.audio.type !== "upload";
      if (recite) {
        try {
          scenes = await fitToClips(scenes);
        } catch (e) {
          toast(`${(e as Error).message}. أضفنا المشاهد بدون صوت.`);
          scenes = scenes.map((s) => ({ ...s, clip: undefined }));
        }
      }
      history.set((d) => ({
        ...d,
        audio: recite && scenes.some((s) => s.clip) ? { ...d.audio, type: "recitation" } : d.audio,
        scenes: [...d.scenes.filter((s) => !blank(s)), ...scenes].slice(0, 40),
      }));
      setCurrent(doc.scenes.filter((s) => !blank(s)).length);
      setTime(0);
    } finally {
      setBusy("");
    }
  };

  const changeReciter = async (reciter: string) => {
    stop();
    setBusy("تحميل التلاوة ومزامنة التوقيت…");
    try {
      const scenes = await Promise.all(
        doc.scenes.map(async (s) => {
          const ref = bodyOf(s)?.ref;
          if (ref?.t !== "ayah" || ref.from !== ref.to) return s;
          const number = s.clip
            ? Number(s.clip.src.split("/").pop())
            : (await fetchAyat(ref.surah, ref.from, ref.to)).ayahs![0].number;
          return {
            ...s,
            clip: { start: s.clip?.start ?? 0, end: s.clip?.end ?? 1, src: `/api/audio/${reciter}/${number}` },
          };
        }),
      );
      if (!scenes.some((s) => s.clip)) throw new Error("أضف آيات أولاً (مشهد لكل آية) لتُرفق تلاوتها.");
      const timed = await fitToClips(scenes);
      history.set((d) => ({ ...d, scenes: timed, audio: { ...d.audio, type: "recitation", reciter } }));
      setTime(0);
      toast(`تم تفعيل التلاوة بصوت ${RECITERS.find((r) => r.id === reciter)?.name ?? reciter}`);
    } catch (e) {
      history.set((d) => ({ ...d, audio: { ...d.audio, reciter } }));
      toast((e as Error).message);
    } finally {
      setBusy("");
    }
  };

  /** Splits a long quotation over two scenes at a word boundary; the words stay exactly as sourced. */
  const split = () => {
    const body = bodyOf(scene);
    const words = body?.text.split(/\s+/) ?? [];
    if (!body?.ref || words.length < 6) return toast("المشهد أقصر من أن يُقسَّم.");
    const half = Math.ceil(words.length / 2);
    const from = body.ref.wordFrom ?? 0;
    const to = body.ref.wordTo ?? from + words.length;
    const ratio = half / words.length;
    const part = (a: number, b: number, text: string, share: [number, number]): Scene => {
      const span = scene.clip ? scene.clip.end - scene.clip.start : 0;
      return {
        ...scene,
        id: uid(),
        duration: Math.max(1.5, Math.round(scene.duration * (share[1] - share[0]) * 10) / 10),
        clip: scene.clip && { src: scene.clip.src, start: scene.clip.start + span * share[0], end: scene.clip.start + span * share[1] },
        layers: scene.layers.map((l) => (l.id === body.id ? { ...body, text, ref: { ...body.ref!, wordFrom: a, wordTo: b } } : { ...l })),
      };
    };
    const first = part(from, from + half, words.slice(0, half).join(" "), [0, ratio]);
    const second = part(from + half, to, words.slice(half).join(" "), [ratio, 1]);
    history.set((d) => ({ ...d, scenes: [...d.scenes.slice(0, index), first, second, ...d.scenes.slice(index + 1)] }));
    if (scene.clip) toast("قُسّم الصوت تناسبياً. اضبط المدة يدوياً إن لزم.");
  };

  const move = (delta: number) => {
    const to = index + delta;
    if (to < 0 || to >= doc.scenes.length) return;
    history.set((d) => {
      const scenes = [...d.scenes];
      [scenes[index], scenes[to]] = [scenes[to], scenes[index]];
      return { ...d, scenes };
    });
    setCurrent(to);
  };

  const applyTemplate = async (id: string) => {
    const t = REEL_TEMPLATES.find((x) => x.id === id)!;
    const hasQuotation = doc.scenes.some((s) => s.layers.some((l) => l.type === "text" && (l.role === "ayah" || l.role === "hadith")));
    if (!hasQuotation) {
      setBusy("تجهيز القالب…");
      try {
        const theme = t.id === "lantern" ? "ramadan" : t.id === "paper" ? "adhkar" : t.id === "calm" ? "patience" : "general";
        const content = await api<ContentPayload>(`/api/generate?theme=${theme}`);
        history.set((d) => ({
          ...d,
          transition: t.transition,
          animation: t.animation,
          scenes: [{ ...sceneFrom(content, t.style), duration: Math.max(5, Math.min(14, content.text.length / 11)) }],
        }));
        setCurrent(0);
        setSelected(null);
        seek(0);
      } catch (e) {
        toast((e as Error).message);
      } finally {
        setBusy("");
      }
      return;
    }
    history.set((d) => ({ ...applyStyleToScenes(d, t.style), transition: t.transition, animation: t.animation }));
    seek(0);
  };

  const markNext = () => {
    if (!audio.current) return;
    const t = audio.current.ctx.currentTime - audio.current.start;
    const before = doc.scenes.slice(0, index).reduce((s, x) => s + x.duration, 0);
    patchScene(index, { duration: Math.max(0.8, Math.round((t - before) * 10) / 10) });
    if (index >= doc.scenes.length - 1) {
      stop();
      toast("تم ضبط توقيت كل المشاهد");
    } else setCurrent(index + 1);
  };

  // Load initial reel from query (?design, ?ayah, ?hadith, ?vibe) or local draft
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const open = async () => {
      const id = q.get("design");
      if (id) {
        const d = await api<{ id: string; data: ReelDoc; mine: boolean }>(`/api/designs/${id}`);
        history.reset(d.data);
        if (d.mine) setDesignId(d.id);
        setTab("content");
        return;
      }
      const ayah = q.get("ayah")?.match(/^(\d+):(\d+)-(\d+)$/);
      if (ayah || q.get("hadith")) {
        const content = ayah
          ? await fetchAyat(+ayah[1], +ayah[2], +ayah[3])
          : await api<ContentPayload>(`/api/content/hadith?id=${Number(q.get("hadith"))}`);
        const items: (ContentPayload & { number?: number })[] = (content as Picked).ayahs ?? [content];
        let scenes = items.map((item) => sceneFrom(item, Number(q.get("style")) || 0, item.number, "ar.abdulbasitmurattal"));
        let type: ReelDoc["audio"]["type"] = "none";
        if (ayah) {
          try {
            scenes = await fitToClips(scenes);
            type = "recitation";
          } catch (e) {
            toast((e as Error).message);
            scenes = scenes.map((s) => ({ ...s, clip: undefined }));
          }
        }
        history.reset({ ...emptyReel(), scenes, audio: { type, reciter: "ar.abdulbasitmurattal", volume: 1, fadeIn: 0.25, fadeOut: 0.4 } });
        setTab("content");
        return;
      }
      const vibeId = q.get("vibe");
      if (vibeId) {
        const vibe = QUICK_VIBES.find((v) => v.id === vibeId);
        if (vibe) {
          setBusy(`تجهيز قالب «${vibe.name}»…`);
          try {
            const { doc: next, summary } = await generateOrganizedReel(
              {
                ...DEFAULT_RANDOM_CONFIG,
                theme: vibe.theme,
                sceneCount: vibe.sceneCount,
                bgPool: vibe.bgPool,
                bgMode: vibe.bgMode,
                palette: vibe.palette,
              },
              emptyReel(0),
              vibe,
            );
            history.reset(next);
            setLastSummary(summary);
            return;
          } finally {
            setBusy("");
          }
        }
      }
      const draft = localStorage.getItem(DRAFT);
      if (draft) {
        const d = JSON.parse(draft) as { doc: ReelDoc; id: string | null };
        if (d?.doc?.scenes?.length) {
          history.reset(d.doc);
          setDesignId(d.id);
          return;
        }
      }
      history.reset(await buildReel(1, 1, 7));
    };
    open()
      .catch((e) => toast((e as Error).message))
      .finally(() => {
        setReady(true);
        if (location.search) window.history.replaceState(null, "", "/reels");
      });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!ready || !doc.scenes.length) return;
    const t = setTimeout(() => localStorage.setItem(DRAFT, JSON.stringify({ doc, id: designId })), 800);
    return () => clearTimeout(t);
  }, [doc, designId, ready]);

  const save = async () => {
    if (!user) {
      toast("سجّل الدخول للحفظ في حسابك. التصدير متاح بدون تسجيل.");
      return null;
    }
    setBusy("حفظ…");
    try {
      const { uploadLocalFiles } = await import("@/lib/client");
      const uploaded = await uploadLocalFiles(doc);
      history.set(() => uploaded);
      const title = bodyOf(uploaded.scenes[0])?.text.slice(0, 60) || "ريلز إسلامي";
      let id = designId;
      if (id) await api(`/api/designs/${id}`, { title, data: uploaded }, "PUT");
      else id = (await api<{ id: string }>("/api/designs", { title, data: uploaded })).id;
      setDesignId(id);
      toast("تم الحفظ في «تصاميمي»");
      return id;
    } catch (e) {
      toast((e as Error).message);
      return null;
    } finally {
      setBusy("");
    }
  };

  const publish = async () => {
    const id = await save();
    if (!id) return;
    await api(`/api/designs/${id}/publish`, {})
      .then(() => toast("أُرسل للمراجعة. الصوت المرفوع لا يُنشر في المكتبة."))
      .catch((e) => toast(e.message));
  };

  const currentSizeId = SIZES.find((s) => s.width === doc.width && s.height === doc.height)?.id ?? "9:16";

  return (
    <div className="mx-auto max-w-7xl p-3 space-y-3">
      {quick && <QuickPick onPick={quickReel} onClose={() => setQuick(false)} />}
      <button className="btn btn-gold w-full" disabled={Boolean(busy)} onClick={() => setQuick(true)}>
        اختار السورة وعدد الآيات والقارئ
      </button>
      {/* Main Split Studio Grid */}
      <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[1fr_410px] lg:items-start">
        {/* Left: Toolbar + Stage + Timeline + Pre-Download Video Quality Export Panel */}
        <section className="min-w-0 max-lg:contents lg:sticky lg:top-20 lg:max-h-[calc(100vh-96px)] lg:overflow-y-auto">
          <div className="mb-2 flex flex-wrap items-center gap-1.5">

            {/* Aspect Ratio Selector */}
            <div className="flex items-center gap-1 rounded-xl border border-line bg-card p-0.5">
              {SIZES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                    currentSizeId === s.id ? "bg-brand text-white" : "text-muted hover:text-ink"
                  }`}
                  onClick={() => {
                    stop();
                    history.set((d) => resizeReelDoc(d, s.width, s.height));
                  }}
                >
                  {s.id}
                </button>
              ))}
            </div>

            <button className="btn btn-sm" onClick={save} disabled={Boolean(busy)}>
              <Save size={14} /> حفظ
            </button>
            <button className="btn btn-sm" onClick={publish} disabled={Boolean(busy)}>
              <Send size={14} /> نشر
            </button>
            <button
              className="btn btn-sm"
              onClick={() => {
                stop();
                history.set(() => emptyReel(0));
                setDesignId(null);
                setCurrent(0);
                setTime(0);
              }}
            >
              جديد
            </button>

            <span className="mr-auto flex gap-1.5">
              <button className="btn btn-sm" aria-label="تراجع" disabled={!history.canUndo} onClick={history.undo}>
                <Undo2 size={15} />
              </button>
              <button className="btn btn-sm" aria-label="إعادة" disabled={!history.canRedo} onClick={history.redo}>
                <Redo2 size={15} />
              </button>
            </span>
          </div>

          {/* Interactive Preview Stage */}
          <div className="pattern sticky top-14 z-20 shrink-0 bg-card lg:top-0 rounded-2xl border border-line p-3">
            <div className={playing ? "hidden" : ""}>
              <Stage page={page} selected={selected} onSelect={select} onLayer={onLayer} maxHeight="clamp(220px, 42vh, 520px)" showSafeZone={showSafeZone} />
            </div>
            <div className={playing ? "flex justify-center" : "hidden"}>
              <canvas
                ref={canvas}
                width={doc.width / 2}
                height={doc.height / 2}
                className="rounded-xl shadow-2xl"
                style={{ height: "clamp(220px, 42vh, 520px)", maxWidth: "100%", objectFit: "contain" }}
              />
            </div>
            {busy && (
              <div className="absolute inset-0 z-10 grid place-items-center rounded-2xl bg-black/55 text-white backdrop-blur-xs">
                <span className="flex items-center gap-2 rounded-xl border border-gold/40 bg-card px-4 py-2.5 text-sm font-bold text-ink shadow-xl">
                  <Loader2 className="animate-spin text-gold" size={18} /> {busy}
                </span>
              </div>
            )}
          </div>

          {/* Timeline & Scene Controls */}
          <div className="card mt-2.5 p-3">
            <div className="flex items-center gap-2">
              <button className="btn btn-primary btn-sm" aria-label={playing ? "إيقاف" : "تشغيل"} onClick={() => (playing ? stop() : play())}>
                {playing ? <Pause size={16} /> : <Play size={16} />}
              </button>
              <input
                type="range"
                dir="ltr"
                aria-label="موضع المعاينة"
                min={0}
                max={total}
                step={0.05}
                value={Math.min(time, total)}
                onChange={(e) => seek(Number(e.target.value))}
              />
              <span className="whitespace-nowrap font-mono text-xs tabular-nums text-gold" dir="ltr">
                {clock(time)} / {clock(total)}
              </span>
            </div>

            {marking && (
              <button className="btn btn-gold mt-2 w-full" onClick={markNext}>
                انتهى المشهد {index + 1} — انقر للانتقال للتالي
              </button>
            )}

            <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-1.5" dir="rtl">
              {doc.scenes.map((s, i) => (
                <button
                  key={s.id}
                  onClick={() => goTo(i)}
                  aria-label={`المشهد ${i + 1}`}
                  style={{ width: Math.max(60, s.duration * 12) }}
                  className={`relative h-20 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                    i === index ? "border-gold ring-2 ring-gold/30" : "border-line hover:border-gold/50"
                  }`}
                >
                  <Thumb page={{ width: doc.width, height: doc.height, background: s.background, layers: s.layers }} size={150} />
                  <span className="absolute right-1 top-1 rounded bg-black/70 px-1 text-[10px] font-bold text-gold">#{i + 1}</span>
                  <span className="absolute bottom-0 left-0 rounded-tr bg-black/75 px-1.5 text-[10px] text-white" dir="ltr">
                    {s.duration.toFixed(1)}s
                  </span>
                </button>
              ))}
            </div>

            <div className="mt-2 flex flex-wrap gap-1.5">
              <button
                className="btn btn-sm"
                onClick={() => {
                  history.set((d) => ({
                    ...d,
                    scenes: [...d.scenes, { ...sceneFrom(null), background: { ...scene.background } }],
                  }));
                  setCurrent(doc.scenes.length);
                }}
              >
                <Plus size={13} /> مشهد جديد
              </button>
              <button
                className="btn btn-sm"
                onClick={() =>
                  history.set((d) => ({
                    ...d,
                    scenes: [...d.scenes.slice(0, index + 1), { ...scene, id: uid() }, ...d.scenes.slice(index + 1)],
                  }))
                }
              >
                <Copy size={13} /> تكرار
              </button>
              <button className="btn btn-sm" onClick={split}>
                <Scissors size={13} /> تقسيم آية طويلة
              </button>
              <button className="btn btn-sm" aria-label="قدّم المشهد" onClick={() => move(-1)}>
                <ArrowRight size={13} />
              </button>
              <button className="btn btn-sm" aria-label="أخّر المشهد" onClick={() => move(1)}>
                <ArrowLeft size={13} />
              </button>
              <button
                className="btn btn-sm text-rose"
                onClick={() => {
                  stop();
                  if (doc.scenes.length < 2) return history.set((d) => ({ ...d, scenes: emptyReel(0).scenes, audio: { ...d.audio, type: "none" } }));
                  history.set((d) => ({ ...d, scenes: d.scenes.filter((_, i) => i !== index) }));
                  setCurrent(Math.max(0, index - 1));
                }}
              >
                <Trash2 size={13} /> حذف
              </button>
              <button
                className="btn btn-sm text-rose"
                onClick={() => {
                  stop();
                  history.set((d) => ({ ...d, scenes: emptyReel(0).scenes, audio: { ...d.audio, type: "none" } }));
                  setCurrent(0);
                  setTime(0);
                }}
              >
                <Trash2 size={13} /> مسح الكل
              </button>
            </div>
          </div>
        </section>

        {/* Right: Permanent Live Control Dock */}
        <aside className="card h-fit overflow-hidden lg:sticky lg:top-20 lg:max-h-[calc(100vh-96px)] lg:overflow-y-auto">
          <div className="sticky top-0 z-10 grid grid-cols-4 border-b border-line bg-card/95 backdrop-blur">
            {TABS.filter(([id]) => advanced || !ADVANCED.includes(id) || id === tab).map(([id, label]) => (
              <button
                key={id}
                className={`py-2.5 text-[11px] font-medium transition ${
                  tab === id ? "border-b-2 border-gold bg-brand/15 font-bold text-gold" : "text-muted hover:text-ink"
                }`}
                onClick={() => setTab(id)}
              >
                {label}
              </button>
            ))}
            <button type="button" className="col-span-4 border-t border-line py-1.5 text-xs text-muted" aria-expanded={advanced} onClick={() => setAdvanced((a) => !a)}>
              {advanced ? "إخفاء الأدوات المتقدمة" : "أدوات متقدمة"}
            </button>
          </div>

          <div className="space-y-4 p-3.5">
            {tab === "random" && (
              <OrganizedRandomPanel
                config={randomConfig}
                setConfig={setRandomConfig}
                onGenerateReel={runOrganizedRandom}
                onDiceBackground={diceBackground}
                onDiceReciter={diceReciter}
                onDiceStyle={diceStyle}
                onDiceOrnaments={diceOrnaments}
                busy={Boolean(busy)}
                lastSummary={lastSummary}
              />
            )}

            {tab === "content" && (
              <>
                <button className="btn btn-primary w-full" onClick={() => setPicking(true)}>
                  <Plus size={14} /> إضافة آيات أو مقطع متتالٍ أو حديث
                </button>

                <Slider
                  label={scene.clip ? `مدة المشهد ${index + 1}: تلقائية حسب الآية` : `مدة المشهد ${index + 1} (ثانية)`}
                  value={scene.duration}
                  min={1}
                  max={Math.max(30, scene.duration)}
                  step={0.1}
                  suffix=" ث"
                  onChange={(duration) => patchScene(index, { duration }, `dur${index}`)}
                />
              </>
            )}

            {tab === "audio" && (
              <>
                <div className="flex flex-wrap gap-2">
                  <button
                    className={`chip ${doc.audio.type === "none" ? "chip-on" : ""}`}
                    onClick={() => {
                      stop();
                      history.set((d) => ({ ...d, audio: { ...d.audio, type: "none" } }));
                    }}
                  >
                    بدون صوت
                  </button>
                  <button className={`chip ${doc.audio.type === "recitation" ? "chip-on" : ""}`} onClick={() => changeReciter(doc.audio.reciter)}>
                    تلاوة متزامنة
                  </button>
                  {doc.audio.type === "upload" && <span className="chip chip-on">صوت مرفوع</span>}
                </div>

                <label className="block">
                  <span className="label">اختر القارئ ({RECITERS.length} قارئاً)</span>
                  <select className="input" value={doc.audio.reciter} onChange={(e) => changeReciter(e.target.value)}>
                    {RECITERS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} — {r.style}
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="button"
                  className="btn btn-sm w-full border-lapis/40 text-lapis"
                  onClick={() => auditionReciter(doc.audio.reciter)}
                >
                  <Headphones size={14} />
                  {samplingReciter === doc.audio.reciter ? "إيقاف عينة القارئ" : "استمع لعينة صوت القارئ (الفاتحة)"}
                </button>

                <div className="rounded-xl border border-line bg-bg-elev/50 p-3 space-y-2.5">
                  <Slider
                    label="مستوى الصوت"
                    value={Math.round((doc.audio.volume ?? 1) * 100)}
                    min={20}
                    max={150}
                    step={5}
                    suffix="%"
                    onChange={(v) => history.set((d) => ({ ...d, audio: { ...d.audio, volume: v / 100 } }), "vol")}
                  />
                  <Slider
                    label="تدرج دخول الصوت (Fade In)"
                    value={doc.audio.fadeIn ?? 0.2}
                    min={0}
                    max={3}
                    step={0.1}
                    suffix=" ث"
                    onChange={(fadeIn) => history.set((d) => ({ ...d, audio: { ...d.audio, fadeIn } }), "fi")}
                  />
                  <Slider
                    label="تدرج خروج الصوت (Fade Out)"
                    value={doc.audio.fadeOut ?? 0.35}
                    min={0}
                    max={3}
                    step={0.1}
                    suffix=" ث"
                    onChange={(fadeOut) => history.set((d) => ({ ...d, audio: { ...d.audio, fadeOut } }), "fo")}
                  />
                </div>

                <p className="text-[11px] text-muted">{AUDIO_LICENSE}</p>

                <UploadButton
                  accept="audio/*"
                  label="ارفع صوتاً خاصاً (بدون موسيقى)"
                  onDone={(src, file) =>
                    history.set((d) => ({
                      ...d,
                      audio: { ...d.audio, type: "upload", src, name: file.name },
                    }))
                  }
                />
                {doc.audio.type === "upload" && (
                  <p className="flex items-center gap-1.5 text-xs text-turquoise">
                    <Music2 size={14} /> {doc.audio.name ?? "صوت مرفوع"}
                  </p>
                )}

                <div className="border-t border-line pt-3">
                  <span className="label">ضبط التوقيت يدوياً مع التلاوة</span>
                  <button className="btn w-full" onClick={() => { setCurrent(0); play(0, true); }}>
                    شغّل وحدّد نهاية كل مشهد بالنقر
                  </button>
                  <div className="mt-2 space-y-1.5">
                    {doc.scenes.map((s, i) => (
                      <label key={s.id} className="flex items-center gap-2 text-xs">
                        <button type="button" className="w-16 text-right font-medium hover:text-gold" onClick={() => goTo(i)}>
                          مشهد {i + 1}
                        </button>
                        <input
                          className="input !min-h-8"
                          type="number"
                          step="0.1"
                          min="0.8"
                          max="120"
                          value={s.duration}
                          onChange={(e) => patchScene(i, { duration: Math.max(0.8, Math.min(120, Number(e.target.value) || 1)) }, `n${i}`)}
                        />
                        <span>ث</span>
                      </label>
                    ))}
                  </div>
                </div>
              </>
            )}

            {tab === "motion" && (
              <>
                <div>
                  <span className="label">حركة ظهور النص</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ["none", "بدون (مناسب للغلاف)"],
                        ["fade", "ظهور ناعم"],
                        ["rise", "صعود هادئ"],
                        ["words", "كتابة كلمة بكلمة"],
                        ["zoom", "تكبير سينمائي"],
                        ["glow", "نبض نوراني"],
                      ] as [Animation, string][]
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        className={`chip ${doc.animation === id ? "chip-on" : ""}`}
                        onClick={() => history.set((d) => ({ ...d, animation: id }))}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="label">الانتقال بين المشاهد</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ["none", "قطع مباشر"],
                        ["fade", "تلاشي ناعم"],
                        ["slide", "انزلاق جانبي"],
                        ["zoom", "تقريب انتقالي"],
                      ] as [Transition, string][]
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        className={`chip ${doc.transition === id ? "chip-on" : ""}`}
                        onClick={() => history.set((d) => ({ ...d, transition: id }))}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-line bg-bg-elev/50 p-3 space-y-3">
                  <span className="label">إضاءة وتباين الخلفية (مباشر)</span>
                  <Slider label="تعتيم الخلفية" value={scene.background.dim} min={0} max={0.85} step={0.05} onChange={(dim) => update((p) => ({ ...p, background: { ...p.background, dim } }), "mdim")} />
                  <Slider label="تظليل الحواف (Vignette)" value={scene.background.vignette ?? 0} min={0} max={0.85} step={0.05} onChange={(vignette) => update((p) => ({ ...p, background: { ...p.background, vignette } }), "mvig")} />
                  <Slider label="تعتيم خلف النص (Scrim)" value={scene.background.scrim ?? 0} min={0} max={0.7} step={0.05} onChange={(scrim) => update((p) => ({ ...p, background: { ...p.background, scrim } }), "mscrim")} />
                </div>

                <p className="text-xs text-muted">
                  «الكتابة كلمة بكلمة» تُظهر الكلمات بالتتابع على مدة المشهد، وتتزامن مع مدة التلاوة تلقائياً.
                </p>
              </>
            )}

            {tab === "text" && <LayerProperties page={page} update={update} selected={selected} select={select} />}

            {tab === "bg" && (
              <>
                <button
                  className="btn btn-sm btn-primary w-full"
                  onClick={() => {
                    history.set((d) => ({ ...d, scenes: d.scenes.map((s) => ({ ...s, background: { ...scene.background } })) }));
                    toast("طُبّقت الخلفية الحالية على جميع المشاهد");
                  }}
                >
                  طبّق هذه الخلفية على كل المشاهد ({doc.scenes.length})
                </button>
                <BackgroundPanel page={page} update={update} selected={selected} select={select} />
              </>
            )}

            {tab === "elements" && <ElementsPanel page={page} update={update} selected={selected} select={select} />}
          </div>
        </aside>
      </div>

          {/* Pre-Download Video Quality & Export Studio */}
          <VideoExportPanel
            doc={doc}
            onBeforeExport={() => {
              stop();
              stopSample();
            }}
            onAfterAudioChange={(patch) => history.set((d) => ({ ...d, audio: { ...d.audio, ...patch } }), "audioMix")}
          />


      {picking && <ContentPicker many onPick={addContent} onClose={() => setPicking(false)} />}
    </div>
  );
}
