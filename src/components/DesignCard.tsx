"use client";

import { Bookmark, Flag, Heart } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { api, useApp } from "@/lib/client";
import type { Doc } from "@/lib/types";
import { firstPage, Thumb } from "./Thumb";

export type DesignRow = {
  id: string;
  type: "image" | "reel";
  title: string;
  data: Doc;
  status: string;
  official: boolean;
  author: string;
  likes: number;
  liked: boolean;
  saved: boolean;
  reviewNote?: string | null;
  category: string;
};

export function DesignCard({ d, social, children }: { d: DesignRow; social?: boolean; children?: ReactNode }) {
  const { user, toast } = useApp();
  const [state, setState] = useState({ liked: d.liked, saved: d.saved, likes: d.likes });
  const href = `/${d.type === "reel" ? "reels" : "editor"}?design=${d.id}`;

  const react = async (kind: "like" | "save") => {
    if (!user) return toast("سجّل الدخول أولاً");
    try {
      const { on } = await api<{ on: boolean }>(`/api/designs/${d.id}/${kind}`, {});
      setState((s) => (kind === "like" ? { ...s, liked: on, likes: s.likes + (on ? 1 : -1) } : { ...s, saved: on }));
    } catch (e) {
      toast((e as Error).message);
    }
  };
  const report = async () => {
    const reason = prompt("ما سبب البلاغ؟");
    if (!reason) return;
    await api(`/api/designs/${d.id}/report`, { reason })
      .then(() => toast("وصلنا البلاغ، شكراً لك"))
      .catch((e) => toast(e.message));
  };

  return (
    <article className="card group flex flex-col overflow-hidden transition hover:border-gold/60">
      <Link href={href} className="relative block aspect-[4/5] overflow-hidden bg-soft">
        <Thumb page={firstPage(d.data)} />
        {d.type === "reel" && (
          <span className="badge-turquoise absolute right-2 top-2 bg-black/75 backdrop-blur">ريلز</span>
        )}
        {d.official && (
          <span className="badge-gold absolute left-2 top-2 bg-black/75 backdrop-blur">رسمي</span>
        )}
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-bold">{d.title}</h3>
          <p className="truncate text-xs text-muted">{d.author}</p>
        </div>
        {social && (
          <div className="flex items-center gap-1">
            <button className="btn btn-sm" onClick={() => react("like")} aria-pressed={state.liked} aria-label="إعجاب">
              <Heart size={13} className={state.liked ? "fill-rose-500 text-rose-500" : ""} />
              {state.likes}
            </button>
            <button className="btn btn-sm" onClick={() => react("save")} aria-pressed={state.saved} aria-label="حفظ">
              <Bookmark size={13} className={state.saved ? "fill-gold text-gold" : ""} />
            </button>
            <button className="btn btn-sm mr-auto" onClick={report} aria-label="إبلاغ">
              <Flag size={13} />
            </button>
          </div>
        )}
        {social && (
          <Link href={href} className="btn btn-sm btn-primary mt-auto">
            افتح في المحرر
          </Link>
        )}
        {children}
      </div>
    </article>
  );
}
