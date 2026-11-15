"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, GraduationCap, LoaderCircle, LockKeyhole, Mail, Sparkles } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";

type AuthMode = "login" | "register" | "forgot" | "reset";

const pageText: Record<AuthMode, { title: string; subtitle: string; button: string }> = {
  login: {
    title: "Қош келдіңіз!",
    subtitle: "OPEN LESSON AI жұмыс кеңістігіне кіріңіз.",
    button: "Аккаунтқа кіру",
  },
  register: {
    title: "Аккаунт жасаңыз",
    subtitle: "Мұғалімдерге арналған AI жұмыс кеңістігін бастаңыз.",
    button: "Тіркелу",
  },
  forgot: {
    title: "Құпиясөзді қалпына келтіру",
    subtitle: "Электрондық поштаңызға қауіпсіз сілтеме жібереміз.",
    button: "Сілтеме жіберу",
  },
  reset: {
    title: "Жаңа құпиясөз",
    subtitle: "Аккаунтыңыз үшін жаңа құпиясөз орнатыңыз.",
    button: "Құпиясөзді сақтау",
  },
};

function safeNextPath(value: string | null) {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/";
}

export default function AuthForm({ mode }: { mode: AuthMode }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const content = pageText[mode];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setErrorMessage("");

    try {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        throw new Error("Supabase URL және publishable key бапталмаған.");
      }

      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        router.replace(safeNextPath(searchParams.get("next")));
        router.refresh();
      } else if (mode === "register") {
        if (password.length < 8) throw new Error("Құпиясөз кемінде 8 таңбадан тұруы керек.");
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: fullName.trim() },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=/`,
          },
        });
        if (error) throw error;
        if (data.session) {
          router.replace("/");
          router.refresh();
        } else {
          setMessage("Тіркелу сәтті. Аккаунтты белсендіру үшін email-ге жіберілген сілтемені басыңыз.");
        }
      } else if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
        });
        if (error) throw error;
        setMessage("Егер бұл email тіркелген болса, құпиясөзді қалпына келтіру сілтемесі жіберілді.");
      } else {
        if (password.length < 8) throw new Error("Құпиясөз кемінде 8 таңбадан тұруы керек.");
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        setMessage("Құпиясөз жаңартылды. Жұмыс кеңістігіне өтіп жатырсыз.");
        window.setTimeout(() => {
          router.replace("/");
          router.refresh();
        }, 700);
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Сұрауды орындау мүмкін болмады.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F6F7F4] px-4 py-10">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-[28px] border border-[#E4E7E0] bg-white shadow-[0_24px_80px_rgba(37,41,35,0.10)] md:grid-cols-[0.9fr_1.1fr]">
        <aside className="relative hidden min-h-[620px] flex-col justify-between overflow-hidden bg-[#244B36] p-10 text-white md:flex">
          <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full border border-white/10" />
          <div className="absolute -bottom-28 -left-20 h-80 w-80 rounded-full border border-white/10" />
          <div className="relative flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10"><GraduationCap size={27} /></div>
            <div><p className="text-sm font-extrabold tracking-wide">OPEN LESSON AI</p><p className="mt-1 text-[10px] font-semibold uppercase tracking-[2px] text-white/60">Teacher workspace</p></div>
          </div>
          <div className="relative max-w-sm">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold"><Sparkles size={14} /> Мұғалімге арналған AI платформа</div>
            <h1 className="text-4xl font-extrabold leading-tight">Сабағыңызды сенімді жоспарлаңыз.</h1>
            <p className="mt-4 text-sm leading-7 text-white/70">ҚМЖ, ашық сабақ, тапсырма және оқу материалдары — бір қауіпсіз жұмыс кеңістігінде.</p>
          </div>
          <p className="relative text-xs text-white/45">© 2026 OPEN LESSON AI · Қазақстан мұғалімдеріне арналған</p>
        </aside>

        <section className="flex min-h-[620px] flex-col justify-center p-6 sm:p-10 md:p-12">
          <div className="mb-8 flex items-center gap-3 md:hidden">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#244B36] text-white"><GraduationCap size={24} /></div>
            <div><p className="text-sm font-extrabold text-[#252923]">OPEN LESSON AI</p><p className="text-[10px] uppercase tracking-[1.7px] text-slate-400">Teacher workspace</p></div>
          </div>
          <div className="mb-8">
            <h2 className="text-3xl font-extrabold tracking-tight text-[#252923]">{content.title}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">{content.subtitle}</p>
          </div>

          <form onSubmit={submit} className="space-y-4">
            {mode === "register" && (
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-700">Аты-жөні</span>
                <input required minLength={2} autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm outline-none transition focus:border-[#78866A] focus:bg-white focus:ring-4 focus:ring-[#EDF1E9]" placeholder="Атыңызды енгізіңіз" />
              </label>
            )}
            {mode !== "reset" && (
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-700">Email</span>
                <span className="relative block">
                  <Mail size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-11 pr-4 text-sm outline-none transition focus:border-[#78866A] focus:bg-white focus:ring-4 focus:ring-[#EDF1E9]" placeholder="name@example.com" />
                </span>
              </label>
            )}
            {(mode === "login" || mode === "register" || mode === "reset") && (
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-700">{mode === "reset" ? "Жаңа құпиясөз" : "Құпиясөз"}</span>
                <span className="relative block">
                  <LockKeyhole size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input required minLength={8} type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={(event) => setPassword(event.target.value)} className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-11 pr-4 text-sm outline-none transition focus:border-[#78866A] focus:bg-white focus:ring-4 focus:ring-[#EDF1E9]" placeholder="Кемінде 8 таңба" />
                </span>
              </label>
            )}
            {mode === "login" && <div className="flex justify-end"><Link href="/forgot-password" className="text-xs font-semibold text-[#244B36] hover:underline">Құпиясөзді ұмыттыңыз ба?</Link></div>}

            {errorMessage && <p role="alert" className="rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-700">{errorMessage}</p>}
            {message && <p role="status" className="rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm leading-6 text-emerald-800">{message}</p>}

            <button type="submit" disabled={busy} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#244B36] px-4 text-sm font-bold text-white transition hover:bg-[#1A3928] disabled:cursor-not-allowed disabled:opacity-60">
              {busy && <LoaderCircle size={17} className="animate-spin" />}
              {busy ? "Өңделіп жатыр..." : content.button}
            </button>
          </form>

          <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5 text-sm">
            {mode === "login" && <p className="text-slate-500">Аккаунтыңыз жоқ па? <Link href="/register" className="font-bold text-[#244B36] hover:underline">Тіркелу</Link></p>}
            {mode === "register" && <p className="text-slate-500">Аккаунтыңыз бар ма? <Link href="/login" className="font-bold text-[#244B36] hover:underline">Кіру</Link></p>}
            {(mode === "forgot" || mode === "reset") && <Link href="/login" className="inline-flex items-center gap-2 font-semibold text-slate-600 hover:text-[#244B36]"><ArrowLeft size={15} /> Кіру бетіне оралу</Link>}
            {searchParams.get("reason") === "supabase" && <p className="w-full text-xs text-amber-700">Жүйеге кіру үшін Supabase URL және publishable key серверде бапталуы керек.</p>}
            {searchParams.get("reason") === "auth" && <p className="w-full text-xs text-amber-700">Сессияны тексеру мүмкін болмады. Қайта кіріп көріңіз.</p>}
            {searchParams.get("error") === "callback" && <p role="alert" className="w-full text-xs text-rose-700">Email сілтемесінің мерзімі аяқталған немесе ол жарамсыз. Қайта сұратып көріңіз.</p>}
          </div>
        </section>
      </div>
    </main>
  );
}
