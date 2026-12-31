"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { DesignCard, type DesignRow } from "@/components/DesignCard";
import { UploadButton } from "@/components/Panels";
import { FONTS } from "@/lib/catalog";
import { api, useApp } from "@/lib/client";

type Asset = { id: string; kind: string; name: string; size: number };
type Tab = "mine" | "saved" | "uploads" | "brand";
const STATUS: Record<string, string> = { private: "خاص", pending: "قيد المراجعة", approved: "منشور", rejected: "مرفوض" };

export default function Me() {
  const router = useRouter();
  const { user, refresh, toast } = useApp();
  const [tab, setTab] = useState<Tab>("mine");
  const [designs, setDesigns] = useState<DesignRow[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [brand, setBrand] = useState<{ logo?: string; colors: string[]; font?: string }>({ colors: ["#fff8e6", "#e5b857"] });

  useEffect(() => {
    if (user?.brand) {
      setBrand({ ...user.brand, colors: user.brand.colors.length ? user.brand.colors : ["#fff8e6", "#e5b857"] });
    }
  }, [user]);

  const load = useCallback(() => {
    if (!user) return;
    const onError = (e: Error) => toast(e.message);
    if (tab === "mine" || tab === "saved") {
      setDesigns([]);
      api<{ designs: DesignRow[] }>(`/api/designs?scope=${tab}`)
        .then((r) => setDesigns(r.designs))
        .catch(onError);
    }
    if (tab === "uploads") {
      api<{ assets: Asset[] }>("/api/assets")
        .then((r) => setAssets(r.assets))
        .catch(onError);
    }
  }, [tab, user, toast]);
  useEffect(load, [load]);

  if (user === undefined) return <p className="p-10 text-center text-muted">جارٍ التحميل…</p>;
  if (!user) {
    return (
      <div className="mx-auto max-w-md p-10 text-center space-y-4">
        <div className="card-glow p-8 space-y-4">
          <h1 className="text-2xl font-bold">حسابك الإبداعي</h1>
          <p className="text-sm text-muted">سجّل الدخول لترى تصاميمك ومفضلتك ومرفوعاتك وهويتك البصرية الخاصة.</p>
          <Link href="/login" className="btn btn-primary w-full">
            دخول / إنشاء حساب
          </Link>
        </div>
      </div>
    );
  }

  const run = (p: Promise<unknown>, message: string) =>
    p
      .then(() => {
        toast(message);
        load();
      })
      .catch((e) => toast(e.message));

  return (
    <div className="mx-auto max-w-6xl p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">{user.name}</h1>
          <p className="text-xs text-muted">{user.email}</p>
        </div>
        <button
          className="btn btn-sm border-rose/40 text-rose"
          onClick={() =>
            api("/api/auth/logout", {}).then(() => {
              refresh();
              router.push("/");
            })
          }
        >
          تسجيل الخروج
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ["mine", "تصاميمي"],
            ["saved", "المحفوظات"],
            ["uploads", "مرفوعاتي"],
            ["brand", "هويتي البصرية"],
          ] as [Tab, string][]
        ).map(([id, label]) => (
          <button key={id} className={`chip ${tab === id ? "chip-on" : ""}`} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
        <Link href="/library" className="chip">
          المفضلة من الآيات والأحاديث
        </Link>
      </div>

      {(tab === "mine" || tab === "saved") && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {designs.map((d) => (
            <DesignCard key={d.id} d={d} social={tab === "saved"}>
              {tab === "mine" && (
                <>
                  <div className="flex gap-1">
                    <button
                      className="btn btn-sm text-rose"
                      onClick={() => confirm("حذف التصميم نهائياً؟") && run(api(`/api/designs/${d.id}`, undefined, "DELETE"), "تم الحذف")}
                    >
                      حذف
                    </button>
                  </div>
                </>
              )}
            </DesignCard>
          ))}
          {!designs.length && (
            <div className="card col-span-full p-8 text-center space-y-3">
              <p className="text-muted">لا توجد تصاميم هنا بعد.</p>
              <div className="flex justify-center gap-2">
                <Link href="/reels" className="btn btn-sm btn-gold">
                  اصنع ريلز الآن
                </Link>
                <Link href="/editor" className="btn btn-sm btn-primary">
                  صمّم صورة
                </Link>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "uploads" && (
        <div className="space-y-3">
          <div className="max-w-xs">
            <UploadButton accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,audio/*" label="ارفع ملفاً جديداً" onDone={load} />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {assets.map((a) => (
              <div key={a.id} className="card p-2">
                <div className="grid aspect-square place-items-center overflow-hidden rounded-xl bg-soft text-xs">
                  {a.kind === "image" ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`/api/assets/${a.id}`} alt={a.name} loading="lazy" className="size-full object-cover" />
                  ) : a.kind === "video" ? (
                    <video src={`/api/assets/${a.id}`} muted className="size-full object-cover" />
                  ) : (
                    <audio src={`/api/assets/${a.id}`} controls className="w-full" />
                  )}
                </div>
                <p className="mt-1.5 truncate text-xs font-medium">{a.name}</p>
                <button
                  className="btn btn-sm mt-1.5 w-full text-rose"
                  onClick={() => confirm("حذف الملف؟ التصاميم التي تستخدمه ستفقده.") && run(api(`/api/assets/${a.id}`, undefined, "DELETE"), "تم الحذف")}
                >
                  حذف
                </button>
              </div>
            ))}
            {!assets.length && <p className="col-span-full text-sm text-muted">لم ترفع ملفات بعد.</p>}
          </div>
        </div>
      )}

      {tab === "brand" && (
        <div className="card-glow max-w-md space-y-3.5 p-5">
          <p className="text-sm text-muted">تُطبّق بضغطة واحدة على أي تصميم من زر «هويتي» في محرر الصور.</p>
          {brand.logo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={brand.logo} alt="اللوجو" className="h-20 rounded-xl bg-soft p-2" />
          )}
          <UploadButton accept="image/png,image/jpeg,image/webp" label="ارفع شعار القناة / المسجد" onDone={(logo) => setBrand((b) => ({ ...b, logo }))} />
          <div className="grid grid-cols-2 gap-2.5">
            {["لون النص الأساسي", "لون الزخارف والمرجع"].map((label, i) => (
              <label key={label}>
                <span className="label">{label}</span>
                <input
                  type="color"
                  value={brand.colors[i] ?? "#e5b857"}
                  onChange={(e) =>
                    setBrand((b) => ({
                      ...b,
                      colors: b.colors.length > i ? b.colors.map((c, n) => (n === i ? e.target.value : c)) : [...b.colors, e.target.value],
                    }))
                  }
                />
              </label>
            ))}
          </div>
          <label className="block">
            <span className="label">الخط المعتمد</span>
            <select className="input" value={brand.font ?? ""} onChange={(e) => setBrand((b) => ({ ...b, font: e.target.value || undefined }))}>
              <option value="">خط القالب الافتراضي</option>
              {FONTS.map((f) => (
                <option key={f.family} value={f.family}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>
          <button
            className="btn btn-primary w-full"
            onClick={() =>
              api("/api/brand", brand, "PUT")
                .then(() => {
                  refresh();
                  toast("تم حفظ هويتك البصرية");
                })
                .catch((e) => toast(e.message))
            }
          >
            حفظ الهوية البصرية
          </button>
        </div>
      )}
    </div>
  );
}
