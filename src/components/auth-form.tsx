"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, LockKeyhole, Mail, Sparkles } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import LanguageSwitcher from "@/components/language-switcher";
import { useApp } from "@/components/app-provider";
import { translations } from "@/lib/i18n";
import Logo from "@/components/brand/Logo";
import { Ornament } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";

type AuthMode = "login" | "register" | "forgot" | "reset";

function safeNextPath(value: string | null) {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/dashboard";
}

export default function AuthForm({ mode }: { mode: AuthMode }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale } = useApp();
  const text = translations[locale].auth;
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const content = text.modes[mode];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
    <main className="auth-page flex min-h-dvh items-center justify-center px-4 py-8 sm:py-10">
      <div className="auth-card grid w-full max-w-5xl overflow-hidden rounded-[24px] border md:grid-cols-[0.9fr_1.1fr]">
        <aside className="auth-brand-panel relative hidden min-h-[600px] flex-col justify-between overflow-hidden p-9 text-white md:flex">
          <div className="relative">
            <Logo size={34} tone="light" />
            <p className="mt-2 text-[11px] font-semibold uppercase tracking-[1.8px]" style={{ color: "rgb(255 255 255 / 0.55)" }}>
              {text.teacherWorkspace}
            </p>
          </div>
          <div className="relative max-w-sm">
            <span className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[12px] font-semibold" style={{ background: "rgb(255 255 255 / 0.1)", color: "rgb(255 255 255 / 0.9)" }}>
              <Sparkles size={13} aria-hidden /> {text.platformBadge}
            </span>
            <h1 className="mt-5 text-[32px] font-extrabold leading-tight tracking-tight">{text.heroTitle}</h1>
            <p className="mt-4 text-[14px] leading-7" style={{ color: "rgb(255 255 255 / 0.72)" }}>{text.heroBody}</p>
            <Ornament className="mt-8" width={110} />
          </div>
          <p className="relative text-[11px]" style={{ color: "rgb(255 255 255 / 0.45)" }}>{text.footer}</p>
        </aside>

        <section className="flex min-h-[600px] flex-col justify-center p-6 sm:p-9 md:p-11">
          <div className="mb-6 flex items-center justify-between gap-3">
            <div className="md:hidden"><Logo size={30} /></div>
            <div className="ml-auto"><LanguageSwitcher /></div>
          </div>
          <div className="mb-7">
            <h2 className="text-[26px] font-extrabold tracking-tight sm:text-[30px]" style={{ color: "var(--color-fg)" }}>{content.title}</h2>
            <p className="mt-2 text-[14px] leading-6" style={{ color: "var(--color-fg-muted)" }}>{content.subtitle}</p>
          </div>

          <form onSubmit={submit} className="space-y-4">
            {mode === "register" && (
              <Input
                label={text.fullName}
                required
                minLength={2}
                autoComplete="name"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                placeholder={text.namePlaceholder}
              />
            )}
            {mode !== "reset" && (
              <div className="ui-field">
                <label className="ui-label" htmlFor="auth-email">{text.email}<span className="ui-label__req" aria-hidden>*</span></label>
                <div className="relative">
                  <Mail size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: "var(--color-fg-subtle)" }} aria-hidden />
                  <input
                    id="auth-email"
                    required
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="ui-input"
                    style={{ paddingLeft: 40 }}
                    placeholder="name@example.com"
                  />
                </div>
              </div>
            )}
            {(mode === "login" || mode === "register" || mode === "reset") && (
              <div className="ui-field">
                <label className="ui-label" htmlFor="auth-password">
                  {mode === "reset" ? text.newPassword : text.password}<span className="ui-label__req" aria-hidden>*</span>
                </label>
                <div className="relative">
                  <LockKeyhole size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: "var(--color-fg-subtle)" }} aria-hidden />
                  <input
                    id="auth-password"
                    required
                    minLength={8}
                    type="password"
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="ui-input"
                    style={{ paddingLeft: 40 }}
                    placeholder={text.passwordHint}
                  />
                </div>
              </div>
            )}
            {mode === "login" && (
              <div className="flex justify-end">
                <Link href="/forgot-password" className="text-[13px] font-semibold hover:underline" style={{ color: "var(--color-accent)" }}>
                  {text.forgotPassword}
                </Link>
              </div>
            )}

            {errorMessage && (
              <p role="alert" className="rounded-[10px] border px-4 py-3 text-[13px] leading-5" style={{ borderColor: "var(--color-danger)", background: "var(--color-danger-soft)", color: "var(--color-danger)" }}>
                {errorMessage}
              </p>
            )}
            {message && (
              <p role="status" className="rounded-[10px] border px-4 py-3 text-[13px] leading-6" style={{ borderColor: "var(--color-success)", background: "var(--color-success-soft)", color: "var(--color-success)" }}>
                {message}
              </p>
            )}

            <Button type="submit" block size="lg" loading={busy}>
              {busy ? text.processing : content.button}
            </Button>
          </form>

          <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t pt-5 text-[14px]" style={{ borderColor: "var(--color-border)" }}>
            {mode === "login" && (
              <p style={{ color: "var(--color-fg-muted)" }}>
                {text.noAccount}{" "}
                <Link href="/register" className="font-bold hover:underline" style={{ color: "var(--color-accent)" }}>{translations[locale].landing.nav.register}</Link>
              </p>
            )}
            {mode === "register" && (
              <p style={{ color: "var(--color-fg-muted)" }}>
                {text.hasAccount}{" "}
                <Link href="/login" className="font-bold hover:underline" style={{ color: "var(--color-accent)" }}>{translations[locale].landing.nav.login}</Link>
              </p>
            )}
            {(mode === "forgot" || mode === "reset") && (
              <Link href="/login" className="inline-flex min-h-9 items-center gap-2 font-semibold" style={{ color: "var(--color-fg-muted)" }}>
                <ArrowLeft size={15} aria-hidden /> {text.backToLogin}
              </Link>
            )}
            {searchParams.get("reason") === "supabase" && <p className="w-full text-[12px]" style={{ color: "var(--color-warning)" }}>{text.supabaseUnavailable}</p>}
            {searchParams.get("reason") === "auth" && <p className="w-full text-[12px]" style={{ color: "var(--color-warning)" }}>{text.sessionUnavailable}</p>}
            {searchParams.get("error") === "callback" && <p role="alert" className="w-full text-[12px]" style={{ color: "var(--color-danger)" }}>{text.callbackInvalid}</p>}
          </div>
        </section>
      </div>
    </main>
  );
}
