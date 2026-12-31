"use client";

import { KeyRound, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api, useApp } from "@/lib/client";

export default function Login() {
  const router = useRouter();
  const { refresh, toast } = useApp();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  const doAuth = async (action: "login" | "register", payload: { email: string; password: string; name?: string }) => {
    setBusy(true);
    try {
      await api(`/api/auth/${action}`, payload);
      refresh();
      toast("تم تسجيل الدخول بنجاح");
      router.push("/me");
    } catch (err) {
      toast((err as Error).message);
      setBusy(false);
    }
  };

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    doAuth(mode, { email, password, name });
  };

  return (
    <div className="mx-auto max-w-md p-4 pt-10">
      <form onSubmit={submit} className="card-glow space-y-3.5 p-6">
        <div className="text-center space-y-1">
          <h1 className="text-2xl font-bold">{mode === "login" ? "أهلاً بعودتك" : "إنشاء حساب جديد"}</h1>
          <p className="text-xs text-muted">احفظ تصاميمك وهويتك البصرية ومفضلتك من الآيات والأحاديث</p>
        </div>

        {mode === "register" && (
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="الاسم أو اسم القناة / الصفحة"
          />
        )}
        <input
          className="input"
          type="email"
          required
          dir="ltr"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="البريد الإلكتروني"
        />
        <input
          className="input"
          type="password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="كلمة المرور (8 أحرف على الأقل)"
        />

        <button className="btn btn-primary w-full" disabled={busy}>
          {mode === "login" ? "دخول" : "إنشاء الحساب"}
        </button>

        <button
          type="button"
          className="w-full text-center text-sm text-gold underline"
          onClick={() => setMode(mode === "login" ? "register" : "login")}
        >
          {mode === "login" ? "ليس لديك حساب؟ سجّل الآن" : "لديك حساب بالفعل؟ سجّل الدخول"}
        </button>

        <p className="text-center text-xs text-muted">يمكنك التصميم والتنزيل وتصدير الفيديو بدون تسجيل.</p>
      </form>
    </div>
  );
}
