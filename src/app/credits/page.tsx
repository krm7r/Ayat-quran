import { AUDIO_LICENSE, FONTS, STOCK_IMAGES, STOCK_MOTION, STOCK_VIDEOS } from "@/lib/catalog";

export const metadata = { title: "المصادر والتراخيص — استوديو آيات" };

const TEXTS = [
  [
    "نص القرآن (الرسم العثماني) وخطه",
    "مجمع الملك فهد لطباعة المصحف الشريف، عبر بيانات quran.ws/text 0.1.1",
    "البيانات CC BY 4.0؛ الخط وفق شروط المجمع (استخدام مجاني دون تعديل)",
    "https://qurancomplex.gov.sa",
  ],
  [
    "نص القرآن الإملائي (البحث والمكتبة)",
    "مشروع Tanzil — Simple 1.0.2",
    "CC BY 3.0، نقل حرفي دون تغيير",
    "https://tanzil.net",
  ],
  [
    "الأحاديث النبوية",
    "موسوعة الأحاديث النبوية HadeethEnc.com ومصادر الصحيحين والسنن",
    "الحفظ وإعادة النشر مسموحان دون تعديل مع ذكر المصدر",
    "https://hadeethenc.com",
  ],
];

export default function Credits() {
  const row = (name: string, source: string, license: string, url?: string) => (
    <li key={name} className="card p-3.5 text-sm">
      <p className="font-bold">{name}</p>
      <p className="text-muted">
        {url ? (
          <a className="underline hover:text-gold" href={url} target="_blank" rel="noreferrer">
            {source}
          </a>
        ) : (
          source
        )}
      </p>
      <p className="mt-1 text-xs text-gold">{license}</p>
    </li>
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4">
      <h1 className="text-2xl font-bold">المصادر والتراخيص</h1>
      <section>
        <h2 className="mb-2.5 text-lg font-bold">النصوص الشرعية</h2>
        <ul className="space-y-2">{TEXTS.map(([a, b, c, d]) => row(a, b, c, d))}</ul>
      </section>
      <section>
        <h2 className="mb-2.5 text-lg font-bold">التلاوات الصوتية</h2>
        <ul>{row("تلاوات القرّاء (10 قراء)", "Islamic Network / alquran.cloud", AUDIO_LICENSE, "https://alquran.cloud/terms-and-conditions")}</ul>
      </section>
      <section>
        <h2 className="mb-2.5 text-lg font-bold">الخطوط العربية</h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {row("مصحف المدينة (KFGQPC Hafs)", "خط مجمع الملك فهد لطباعة المصحف الشريف", "وفق شروط المجمع؛ الحزمة CC BY 4.0")}
          {FONTS.map((f) => row(f.family, f.source, f.license))}
        </ul>
      </section>
      <section>
        <h2 className="mb-2.5 text-lg font-bold">الخلفيات ({STOCK_IMAGES.length + STOCK_MOTION.length + STOCK_VIDEOS.length} خلفية)</h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {STOCK_IMAGES.map((s) => row(s.label, s.source, s.license))}
          {STOCK_VIDEOS.map((s) => row(s.label, s.source, s.license))}
          {row(`الخلفيات المتحركة البرمجية (${STOCK_MOTION.length})`, STOCK_MOTION[0].source, STOCK_MOTION[0].license)}
        </ul>
      </section>
      <p className="card p-4 text-sm text-muted">
        الزخارف والإطارات الإسلامية رُسمت برمجياً داخل الاستوديو. لا توجد موسيقى في المكتبة، ولا تصوير للأنبياء أو الصحابة.
      </p>
    </div>
  );
}
