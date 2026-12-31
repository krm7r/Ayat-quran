import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource/amiri/400.css";
import "@fontsource/amiri/700.css";
import "@fontsource/amiri-quran/400.css";
import "@fontsource/lateef/400.css";
import "@fontsource/scheherazade-new/400.css";
import "@fontsource/scheherazade-new/700.css";
import "@fontsource/noto-naskh-arabic/400.css";
import "@fontsource/noto-naskh-arabic/700.css";
import "@fontsource/aref-ruqaa/400.css";
import "@fontsource/reem-kufi/400.css";
import "@fontsource/noto-nastaliq-urdu/400.css";
import "@fontsource/el-messiri/400.css";
import "@fontsource/el-messiri/700.css";
import "@fontsource/cairo/400.css";
import "@fontsource/cairo/700.css";
import "@fontsource/tajawal/400.css";
import "@fontsource/tajawal/700.css";
import "@fontsource/lalezar/400.css";
import "./globals.css";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "استوديو آيات — صانع الصور والريلز الإسلامية الاحترافي",
  description:
    "منصة عربية متكاملة لصناعة صور وريلز قرآنية ونبوية موثقة، مع تحكم كامل في جودة الفيديو قبل التنزيل، واقتراح تلقائي، و50 خلفية و10 قراء.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#071318" };

// Default to rich illuminated dark studio theme so Arabic calligraphy & motion backgrounds shine immediately.
const themeScript = `try{var t=localStorage.getItem("theme");if(t==="dark")document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen antialiased">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
