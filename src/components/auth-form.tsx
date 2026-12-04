"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, GraduationCap, LoaderCircle, LockKeyhole, Mail, Sparkles, Eye, EyeOff } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import LanguageSwitcher from "@/components/language-switcher";
import { useApp } from "@/components/app-provider";
import { translations } from "@/lib/i18n";
import { safeNextPath } from "@/lib/safe-redirect";

type AuthMode = "login" | "register" | "forgot" | "reset";

export default function AuthForm({ mode }: { mode: AuthMode }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale } = useApp();
  const text = translations[locale].auth;
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const content = text.modes[mode];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage("");
    setErrorMessage("");

    try {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        throw new Error(text.supabaseUnavailable);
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
        if (password.length < 8) throw new Error(text.passwordTooShort);
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: fullName.trim() },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
          },
        });
        if (error) throw error;
        if (data.session) {
          router.replace("/dashboard");
          router.refresh();
        } else {
          setMessage(text.signupSuccess);
        }
      } else if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
        });
        if (error) throw error;
        setMessage(text.resetSent);
      } else {
        if (password.length < 8) throw new Error(text.passwordTooShort);
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        setMessage(text.passwordSaved);
        window.setTimeout(() => {
          router.replace("/dashboard");
          router.refresh();
        }, 700);
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : text.requestFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page flex min-h-screen items-center justify-center px-4 py-10">
      <div className="auth-card grid w-full max-w-5xl overflow-hidden rounded-[28px] border bg-white/90 md:grid-cols-[0.9fr_1.1fr]">
        <aside className="auth-brand-panel relative hidden min-h-[620px] flex-col justify-between overflow-hidden bg-[#315BD6] p-10 text-white md:flex">
          <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full border border-white/10" />
          <div className="absolute -bottom-28 -left-20 h-80 w-80 rounded-full border border-white/10" />
          <div className="relative flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10"><GraduationCap size={27} /></div>
            <div><p className="text-sm font-extrabold tracking-wide">UstazLab</p><p className="mt-1 text-[10px] font-semibold uppercase tracking-[2px] text-white/60">{text.teacherWorkspace}</p></div>
          </div>
          <div className="relative max-w-sm">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold"><Sparkles size={14} /> {text.platformBadge}</div>
            <h1 className="text-4xl font-extrabold leading-tight">{text.heroTitle}</h1>
            <p className="mt-4 text-sm leading-7 text-white/70">{text.heroBody}</p>
          </div>
          <p className="relative text-xs text-white/45">{text.footer}</p>
        </aside>

        <section className="flex min-h-[620px] flex-col justify-center p-6 sm:p-10 md:p-12">
          <div className="mb-6 flex justify-end"><LanguageSwitcher /></div>
          <div className="mb-8 flex items-center gap-3 md:hidden">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#315BD6] text-white"><GraduationCap size={24} /></div>
            <div><p className="text-sm font-extrabold text-[#172033]">UstazLab</p><p className="text-[10px] uppercase tracking-[1.7px] text-slate-400">{text.teacherWorkspace}</p></div>
          </div>
          <div className="mb-8">
            <h2 className="text-3xl font-extrabold tracking-tight text-[#172033]">{content.title}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">{content.subtitle}</p>
          </div>

          <form onSubmit={submit} className="space-y-4">
            {mode === "register" && (
              <>
                <label className="block">
                  <span className="mb-2 block text-sm font-semibold text-slate-700">{text.fullName}</span>
                  <input required minLength={2} autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm outline-none transition focus:border-[#6679B5] focus:bg-white focus:ring-4 focus:ring-[#EDF2FF]" placeholder={text.namePlaceholder} />
                </label>
              </>
            )}
            {mode !== "reset" && (
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-700">{text.email}</span>
                <span className="relative block">
                  <Mail size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-11 pr-4 text-sm outline-none transition focus:border-[#6679B5] focus:bg-white focus:ring-4 focus:ring-[#EDF2FF]" placeholder="name@example.com" />
                </span>
              </label>
            )}
            {(mode === "login" || mode === "register" || mode === "reset") && (
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-700">{mode === "reset" ? text.newPassword : text.password}</span>
                <span className="relative block">
                  <LockKeyhole size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input required minLength={8} type={showPassword ? "text" : "password"} autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={(event) => setPassword(event.target.value)} className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 pl-11 pr-12 text-sm outline-none transition focus:border-[#6679B5] focus:bg-white focus:ring-4 focus:ring-[#EDF2FF]" placeholder={text.passwordHint} /><button type="button" className="ul-icon-button absolute right-1 top-1" aria-label={locale === "ru" ? (showPassword ? "\u0421\u043a\u0440\u044b\u0442\u044c \u043f\u0430\u0440\u043e\u043b\u044c" : "\u041f\u043e\u043a\u0430\u0437\u0430\u0442\u044c \u043f\u0430\u0440\u043e\u043b\u044c") : (showPassword ? "Hide password" : "Show password")} aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
                </span>
              </label>
            )}
            {mode === "login" && <div className="flex justify-end"><Link href="/forgot-password" className="text-xs font-semibold text-[#315BD6] hover:underline">{text.forgotPassword}</Link></div>}

            {errorMessage && <p role="alert" className="rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-700">{errorMessage}</p>}
            {message && <p role="status" className="rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm leading-6 text-emerald-800">{message}</p>}

            <button type="submit" disabled={busy} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#315BD6] px-4 text-sm font-bold text-white transition hover:bg-[#254BC0] disabled:cursor-not-allowed disabled:opacity-60">
              {busy && <LoaderCircle size={17} className="animate-spin" />}
              {busy ? text.processing : content.button}
            </button>
          </form>

          <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5 text-sm">
            {mode === "login" && <p className="text-slate-500">{text.noAccount} <Link href="/register" className="font-bold text-[#315BD6] hover:underline">{translations[locale].landing.nav.register}</Link></p>}
            {mode === "register" && <p className="text-slate-500">{text.hasAccount} <Link href="/login" className="font-bold text-[#315BD6] hover:underline">{translations[locale].landing.nav.login}</Link></p>}
            {(mode === "forgot" || mode === "reset") && <Link href="/login" className="inline-flex items-center gap-2 font-semibold text-slate-600 hover:text-[#315BD6]"><ArrowLeft size={15} /> {text.backToLogin}</Link>}
            {searchParams.get("reason") === "supabase" && <p className="w-full text-xs text-amber-700">{text.supabaseUnavailable}</p>}
            {searchParams.get("reason") === "auth" && <p className="w-full text-xs text-amber-700">{text.sessionUnavailable}</p>}
            {searchParams.get("error") === "callback" && <p role="alert" className="w-full text-xs text-rose-700">{text.callbackInvalid}</p>}
          </div>
        </section>
      </div>
    </main>
  );
}
