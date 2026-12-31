"use client";

import { BookOpen, Clapperboard, Home, ImagePlus, LayoutGrid, Moon, Shield, Sun, UserRound, Volume2, VolumeX } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { AppContext, api, type User } from "@/lib/client";

const NAV = [
  { href: "/", label: "المكتبة", icon: Home },
  { href: "/reels", label: "ريلز", icon: Clapperboard },
  { href: "/editor", label: "صورة", icon: ImagePlus },
  { href: "/library", label: "آيات وأحاديث", icon: BookOpen },
];

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [message, setMessage] = useState("");
  const [muted, setMuted] = useState(false);

  const refresh = useCallback(() => {
    api<{ user: User | null }>("/api/auth/me")
      .then((r) => setUser(r.user))
      .catch(() => setUser(null));
  }, []);
  useEffect(refresh, [refresh]);

  useEffect(() => {
    const saved = localStorage.getItem("studio_muted");
    if (saved === "1") setMuted(true);
  }, []);

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      localStorage.setItem("studio_muted", next ? "1" : "0");
      return next;
    });
  };

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(""), 4500);
    return () => clearTimeout(t);
  }, [message]);

  const toggleTheme = () => {
    const dark = document.documentElement.classList.toggle("dark");
    localStorage.setItem("theme", dark ? "dark" : "light");
  };
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <AppContext.Provider value={{ user, refresh, toast: setMessage, muted, setMuted }}>
      <header className="sticky top-0 z-30 border-b border-line/80 bg-bg/90 backdrop-blur-md">
        <div className="mx-auto flex h-15 max-w-7xl items-center gap-3 px-4">
          <Link href="/" className="display flex items-center gap-2.5 text-lg font-bold">
            <span
              className="grid size-9 place-items-center rounded-xl border border-gold/50 text-brand-ink shadow-md"
              style={{
                fontFamily: "Amiri",
                background: "linear-gradient(135deg, var(--brand), var(--gold))",
              }}
            >
              ۞
            </span>
            <span className="flex flex-col leading-tight">
              <span>استوديو آيات</span>
              <span className="text-[10px] font-normal text-gold">صور وريلز إسلامية</span>
            </span>
          </Link>

          <nav className="mr-4 hidden gap-1 md:flex">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm transition ${
                  active(n.href)
                    ? "border border-gold/40 bg-brand/15 font-bold text-gold"
                    : "text-muted hover:bg-soft hover:text-ink"
                }`}
              >
                <n.icon size={15} />
                {n.label}
              </Link>
            ))}
          </nav>

          <div className="mr-auto flex items-center gap-2">
            {user?.role === "admin" && (
              <Link href="/admin" className="btn btn-sm border-lapis/40 text-lapis">
                <Shield size={14} /> الإدارة
              </Link>
            )}
            {user && (
              <Link href="/me" className="btn btn-sm" aria-label="حسابي" title="حسابي">
                <UserRound size={15} />
              </Link>
            )}
            {user === null && (
              <Link href="/login" className="btn btn-sm">
                دخول
              </Link>
            )}
            <button
              type="button"
              className={`btn btn-sm ${muted ? "border-rose/50 text-rose" : "border-turquoise/40 text-turquoise"}`}
              onClick={toggleMute}
              aria-label={muted ? "تفعيل الصوت" : "كتم الصوت"}
              title={muted ? "الصوت مكتوم — انقر للتفعيل" : "الصوت مفعّل — انقر للكتم"}
            >
              {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
            <button type="button" className="btn btn-sm" onClick={toggleTheme} aria-label="تبديل الوضع الفاتح والداكن" title="الوضع الفاتح / الداكن">
              <Sun size={15} className="hidden dark:block text-gold" />
              <Moon size={15} className="dark:hidden text-lapis" />
            </button>
          </div>
        </div>
      </header>

      <main className="pb-24 md:pb-12">{children}</main>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden">
        {NAV.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            className={`flex flex-col items-center gap-0.5 py-2 text-[11px] ${active(n.href) ? "font-bold text-gold" : "text-muted"}`}
          >
            <n.icon size={19} />
            {n.label}
          </Link>
        ))}
      </nav>

      {message && (
        <div
          role="status"
          className="card-glow fixed inset-x-4 bottom-20 z-50 mx-auto max-w-md border-gold bg-card p-3 text-center text-sm font-medium shadow-2xl md:bottom-6"
        >
          {message}
        </div>
      )}
    </AppContext.Provider>
  );
}
