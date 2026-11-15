"use client";

import { ChangeEvent, FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  AlertCircle,
  Bell,
  Check,
  ImagePlus,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  Moon,
  Save,
  Shield,
  Sun,
  Trash2,
  UserRound,
  Wifi,
} from "lucide-react";
import { useApp } from "@/components/app-provider";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { educationTypes, type EducationType } from "@/lib/education";
import { translations } from "@/lib/i18n";

type UserProfile = {
  id: string;
  full_name: string;
  email: string;
  role: "super_admin" | "admin" | "teacher";
  avatar_path: string | null;
  avatar_url: string | null;
  locale: "kk" | "ru";
  education_type: EducationType | null;
  education_year: number | null;
  theme: "light" | "dark";
  notification_preferences: {
    new_messages: boolean;
    admin_replies: boolean;
    system: boolean;
  };
  created_at: string;
  last_activity_at: string | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isProfileResponse(value: unknown): value is { profile: UserProfile } {
  if (!isRecord(value) || !isRecord(value.profile)) return false;
  const profile = value.profile;
  const preferences = profile.notification_preferences;
  return typeof profile.id === "string" &&
    typeof profile.full_name === "string" &&
    typeof profile.email === "string" &&
    ["super_admin", "admin", "teacher"].includes(String(profile.role)) &&
    (profile.avatar_path === null || typeof profile.avatar_path === "string") &&
    (profile.avatar_url === null || typeof profile.avatar_url === "string") &&
    ["kk", "ru"].includes(String(profile.locale)) &&
    (profile.education_type === null || educationTypes.includes(profile.education_type as EducationType)) &&
    (profile.education_year === null || (typeof profile.education_year === "number" && Number.isInteger(profile.education_year))) &&
    ["light", "dark"].includes(String(profile.theme)) &&
    typeof profile.created_at === "string" &&
    (profile.last_activity_at === null || typeof profile.last_activity_at === "string") &&
    isRecord(preferences) &&
    typeof preferences.new_messages === "boolean" &&
    typeof preferences.admin_replies === "boolean" &&
    typeof preferences.system === "boolean";
}

async function readApiResponse(response: Response): Promise<unknown> {
  const body = await response.text();
  if (!body.trim()) {
    throw new Error(`Сервер бос жауап қайтарды (HTTP ${response.status}).`);
  }

  const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.includes("application/json")) {
    throw new Error(`Сервер JSON орнына басқа жауап қайтарды (HTTP ${response.status}).`);
  }

  try {
    return JSON.parse(body) as unknown;
  } catch {
    throw new Error(`Серверден жарамсыз JSON алынды (HTTP ${response.status}).`);
  }
}

function redirectedToLogin(response: Response) {
  return response.redirected && new URL(response.url, window.location.origin).pathname === "/login";
}

function readError(value: unknown, fallback: string) {
  if (isRecord(value) && typeof value.error === "string") return value.error;
  return fallback;
}

function dateLabel(value: string | null) {
  if (!value) return "Әзірге белгісіз";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Әзірге белгісіз" : date.toLocaleString("kk-KZ");
}

const roleLabel: Record<UserProfile["role"], string> = {
  super_admin: "Super Admin",
  admin: "Әкімші",
  teacher: "Мұғалім",
};

export default function SettingsPage() {
  const router = useRouter();
  const { teacherName, setTeacherName, theme, setTheme, locale, setLocale, notify } = useApp();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileError, setProfileError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [checkingAi, setCheckingAi] = useState(false);
  const [aiCheckMessage, setAiCheckMessage] = useState("");
  const [aiAvailableModels, setAiAvailableModels] = useState<string[]>([]);
  const [password, setPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setProfileError("");
    let responseStatus: number | null = null;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15_000);
    try {
      const response = await fetch("/api/account", { cache: "no-store", signal: controller.signal });
      responseStatus = response.status;
      if (response.status === 401 || redirectedToLogin(response)) {
        router.replace(`/login?next=${encodeURIComponent("/settings")}`);
        return;
      }
      const result = await readApiResponse(response);
      if (!response.ok || !isProfileResponse(result)) {
        const message = readError(result, "Профильді жүктеу мүмкін болмады.");
        throw new Error(message);
      }
      setProfile(result.profile);
      setTeacherName(result.profile.full_name || "Мұғалім");
      setTheme(result.profile.theme);
      setProfileError("");
    } catch (error) {
      const message = error instanceof DOMException && error.name === "AbortError"
        ? "Профильді жүктеу уақыты аяқталды. Байланысты тексеріп, қайталап көріңіз."
        : error instanceof Error
          ? error.message
          : "Профильді жүктеу мүмкін болмады.";
      setProfileError(message);
      console.warn("[settings] Profile load failed", { operation: "GET /api/account", status: responseStatus });
      notify(message);
    } finally {
      window.clearTimeout(timeout);
      setLoading(false);
    }
  }, [notify, router, setTeacherName, setTheme]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadProfile(), 0);
    return () => window.clearTimeout(timer);
  }, [loadProfile]);

  async function saveProfile(updates: Record<string, unknown>, successMessage: string) {
    setSaving(true);
    try {
      const response = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      const result = await readApiResponse(response);
      if (!response.ok) {
        throw new Error(readError(result, "Параметрлер сақталмады."));
      }
      if (isProfileResponse(result)) {
        setProfile((current) => current ? { ...current, ...result.profile } : result.profile);
      }
      notify(successMessage);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Параметрлер сақталмады.";
      console.warn("[settings] Profile update failed", { operation: "PATCH /api/account" });
      notify(message);
      throw error;
    } finally {
      setSaving(false);
    }
  }

  async function saveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const fullName = String(formData.get("fullName") || "").trim();
    if (fullName.length < 2) {
      notify("Аты-жөнін кемінде 2 таңбамен енгізіңіз.");
      return;
    }
    try {
      await saveProfile({ fullName }, "Аты-жөні сақталды.");
      setTeacherName(fullName);
    } catch {
      // The save helper already shows the server error.
    }
  }

  function changeLocale(value: "kk" | "ru") {
    setLocale(value);
    setProfile((current) => current ? { ...current, locale: value } : current);
  }

  async function uploadAvatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !profile) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      notify("Аватар PNG, JPG немесе WEBP форматында болуы керек.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      notify("Аватардың көлемі 5 МБ-тан аспауы керек.");
      return;
    }
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      notify("Supabase publishable key конфигурацияланбаған.");
      return;
    }

    const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = `${profile.id}/${Date.now()}.${extension}`;
    setSaving(true);
    try {
      const { error: uploadError } = await supabase.storage
        .from("user-avatars")
        .upload(path, file, { contentType: file.type, upsert: false });
      if (uploadError) throw new Error("Аватарды жүктеу мүмкін болмады. Supabase avatar migration және Storage саясатын тексеріңіз.");

      try {
        await saveProfile({ avatarPath: path }, "Аватар жаңартылды.");
      } catch (error) {
        await supabase.storage.from("user-avatars").remove([path]);
        throw error;
      }
      await loadProfile();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Аватарды сақтау мүмкін болмады.");
    } finally {
      setSaving(false);
    }
  }

  async function changeTheme(value: "light" | "dark") {
    setTheme(value);
    if (!profile) return;
    try {
      await saveProfile({ theme: value }, "Көрініс параметрі сақталды.");
    } catch {
      // The save helper already shows the server error.
    }
  }

  async function changeNotifications(name: keyof UserProfile["notification_preferences"], value: boolean) {
    if (!profile) return;
    const next = { ...profile.notification_preferences, [name]: value };
    setProfile({ ...profile, notification_preferences: next });
    try {
      await saveProfile({ notificationPreferences: next }, "Хабарландыру параметрі сақталды.");
    } catch {
      setProfile({ ...profile, notification_preferences: profile.notification_preferences });
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.length < 8) {
      notify("Құпиясөз кемінде 8 таңбадан тұруы керек.");
      return;
    }
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      notify("Supabase publishable key конфигурацияланбаған.");
      return;
    }
    setPasswordBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setPasswordBusy(false);
    if (error) {
      notify(error.message);
      return;
    }
    setPassword("");
    notify("Құпиясөз өзгертілді.");
  }

  async function signOut() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      notify("Supabase publishable key конфигурацияланбаған.");
      return;
    }
    const { error } = await supabase.auth.signOut();
    if (error) {
      notify(`Аккаунттан шығу мүмкін болмады: ${error.message}`);
      return;
    }
    router.replace("/login");
    router.refresh();
  }

  async function deleteAccount() {
    if (!window.confirm("Аккаунтты және оған тиесілі деректерді біржола жоюға сенімдісіз бе? Бұл әрекетті қайтару мүмкін емес.")) return;
    const confirmation = window.prompt("Растау үшін DELETE деп жазыңыз.");
    if (confirmation !== "DELETE") return;
    try {
      const response = await fetch("/api/account/delete", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation }),
      });
      const result = await readApiResponse(response);
      if (!response.ok) throw new Error(readError(result, "Аккаунтты жою мүмкін болмады."));
      await getSupabaseBrowserClient()?.auth.signOut();
      router.replace("/register");
      router.refresh();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Аккаунтты жою мүмкін болмады.");
    }
  }

  async function checkAiConnection() {
    setCheckingAi(true);
    setAiCheckMessage("");
    setAiAvailableModels([]);
    try {
      const response = await fetch("/api/ai/status", { method: "POST" });
      const result = await readApiResponse(response);
      if (!result || typeof result !== "object") throw new Error("Серверден жарамсыз тексеру жауабы алынды.");
      const availableModels = isRecord(result) && Array.isArray(result.availableModels)
        ? result.availableModels.filter((model): model is string => typeof model === "string")
        : [];
      setAiAvailableModels(availableModels);
      const message = "message" in result && typeof result.message === "string"
        ? result.message
        : "error" in result && typeof result.error === "string"
          ? result.error
          : "Lareper қосылымын тексеру мүмкін болмады.";
      setAiCheckMessage(message);
      if (!response.ok) throw new Error(message);
      notify("Lareper API қосылымы тексерілді.");
    } catch (error) {
      setAiCheckMessage(error instanceof Error ? error.message : "Lareper API қосылымын тексеру мүмкін болмады.");
    } finally {
      setCheckingAi(false);
    }
  }

  const checkNotification = (key: keyof UserProfile["notification_preferences"], title: string) => (
    <label key={key} className="flex items-center justify-between gap-5 py-3">
      <span className="text-sm font-medium text-slate-700">{title}</span>
      <input
        type="checkbox"
        checked={profile?.notification_preferences[key] ?? true}
        disabled={!profile || saving}
        onChange={(event) => void changeNotifications(key, event.target.checked)}
        className="h-4 w-4 accent-[#244B36]"
      />
    </label>
  );

  return (
    <div className="mx-auto w-full max-w-[1050px] space-y-7 animate-fade-in">
      <section>
        <p className="mb-3 inline-flex rounded-full border border-purple-100 bg-purple-50 px-3 py-1.5 text-xs font-semibold text-purple-700">Жеке жұмыс кеңістігі</p>
        <h1 className="text-3xl font-extrabold tracking-tight text-navy">Баптаулар</h1>
        <p className="mt-2 text-sm text-slate-500">Аккаунт, қауіпсіздік және қолданба көрінісін басқарыңыз.</p>
      </section>

      {loading ? (
        <div className="dashboard-card flex items-center gap-3 p-8 text-sm text-slate-500"><LoaderCircle size={18} className="animate-spin" /> Профиль жүктеліп жатыр...</div>
      ) : !profile ? (
        <div role="alert" className="dashboard-card flex items-start gap-3 p-6 text-sm text-rose-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <div className="space-y-3">
            <p>{profileError || "Профиль деректерін жүктеу сәтсіз аяқталды."}</p>
            <button type="button" onClick={() => void loadProfile()} disabled={loading} className="rounded-lg border border-rose-200 px-3 py-2 font-semibold hover:bg-rose-50 disabled:opacity-60">
              {loading ? "Жүктеліп жатыр..." : "Қайталап көру"}
            </button>
          </div>
        </div>
      ) : (
        <>
          <section className="dashboard-card p-5 sm:p-7">
            <div className="mb-6 flex items-center gap-3"><UserRound size={19} className="text-[#244B36]" /><div><h2 className="font-bold text-navy">Аккаунт</h2><p className="text-xs text-slate-400">Профиль деректері Supabase-та сақталады.</p></div></div>
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
              <div className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#EDF1E9] text-2xl font-bold text-[#244B36]">
                {profile.avatar_url ? <Image src={profile.avatar_url} alt="Профиль аватары" width={96} height={96} unoptimized className="h-full w-full object-cover" /> : profile.full_name.trim().charAt(0).toUpperCase() || "М"}
              </div>
              <div className="space-y-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                  <ImagePlus size={16} /> Аватарды жүктеу
                  <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(event) => void uploadAvatar(event)} disabled={saving} />
                </label>
                <p className="text-xs text-slate-400">PNG, JPG немесе WEBP · 5 МБ дейін · жеке Storage</p>
              </div>
            </div>

            <form onSubmit={saveName} className="mt-7 grid gap-4 sm:grid-cols-2">
              <label>
                <span className="mb-2 block text-sm font-semibold text-slate-700">Аты-жөні</span>
                <input required minLength={2} name="fullName" defaultValue={profile.full_name || teacherName} className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm outline-none focus:border-[#78866A] focus:bg-white focus:ring-4 focus:ring-[#EDF1E9]" />
              </label>
              <label>
                <span className="mb-2 block text-sm font-semibold text-slate-700">Email</span>
                <input value={profile.email} readOnly className="h-11 w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 text-sm text-slate-500 outline-none" />
              </label>
              <div className="sm:col-span-2"><button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-[#244B36] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1A3928] disabled:opacity-60"><Save size={15} /> Аты-жөнін сақтау</button></div>
            </form>

            <div className="mt-7 grid gap-3 border-t border-slate-100 pt-5 sm:grid-cols-3">
              <Info label="Рөл" value={roleLabel[profile.role]} />
              <Info label="Тіркелген күні" value={dateLabel(profile.created_at)} />
              <Info label="Соңғы белсенділік" value={dateLabel(profile.last_activity_at)} />
            </div>
          </section>

          <section className="dashboard-card p-5 sm:p-7">
            <div className="mb-5 flex items-center gap-3"><Sun size={19} className="text-[#244B36]" /><div><h2 className="font-bold text-navy">Интерфейс</h2><p className="text-xs text-slate-400">Тақырып барлық бетте сақталады.</p></div></div>
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={() => void changeTheme("light")} aria-pressed={theme === "light"} disabled={saving} className={`inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold ${theme === "light" ? "border-[#78866A] bg-[#EDF1E9] text-[#244B36]" : "border-slate-200 text-slate-600"}`}><Sun size={17} /> Жарық режим</button>
              <button type="button" onClick={() => void changeTheme("dark")} aria-pressed={theme === "dark"} disabled={saving} className={`inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold ${theme === "dark" ? "border-[#78866A] bg-[#EDF1E9] text-[#244B36]" : "border-slate-200 text-slate-600"}`}><Moon size={17} /> Қараңғы режим</button>
            </div>
            <div className="mt-5 border-t border-slate-100 pt-5">
              <p className="mb-3 text-sm font-semibold text-slate-700">{translations[locale].language.label}</p>
              <div className="flex flex-wrap gap-3">
                <button type="button" onClick={() => changeLocale("kk")} aria-pressed={profile.locale === "kk"} className={`rounded-xl border px-4 py-2.5 text-sm font-semibold ${profile.locale === "kk" ? "border-[#78866A] bg-[#EDF1E9] text-[#244B36]" : "border-slate-200 text-slate-600"}`}>{translations[locale].language.kazakh} · KZ</button>
                <button type="button" onClick={() => changeLocale("ru")} aria-pressed={profile.locale === "ru"} className={`rounded-xl border px-4 py-2.5 text-sm font-semibold ${profile.locale === "ru" ? "border-[#78866A] bg-[#EDF1E9] text-[#244B36]" : "border-slate-200 text-slate-600"}`}>{translations[locale].language.russian} · RU</button>
              </div>
            </div>
          </section>

          <section className="dashboard-card p-5 sm:p-7">
            <div className="mb-3 flex items-center gap-3"><Bell size={19} className="text-[#244B36]" /><div><h2 className="font-bold text-navy">Хабарландырулар</h2><p className="text-xs text-slate-400">Жеке қалауларыңызды таңдаңыз.</p></div></div>
            {checkNotification("new_messages", "Жаңа хабарламалар")}
            <div className="border-t border-slate-100">{checkNotification("admin_replies", "Әкімші жауаптары")}</div>
            <div className="border-t border-slate-100">{checkNotification("system", "Жүйелік хабарландырулар")}</div>
          </section>

          <section className="dashboard-card p-5 sm:p-7">
            <div className="mb-5 flex items-center gap-3"><LockKeyhole size={19} className="text-[#244B36]" /><div><h2 className="font-bold text-navy">Қауіпсіздік</h2><p className="text-xs text-slate-400">Құпиясөз бен аккаунтты басқару.</p></div></div>
            <form onSubmit={changePassword} className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <label className="flex-1">
                <span className="mb-2 block text-sm font-semibold text-slate-700">Жаңа құпиясөз</span>
                <input required minLength={8} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm outline-none focus:border-[#78866A] focus:bg-white focus:ring-4 focus:ring-[#EDF1E9]" placeholder="Кемінде 8 таңба" />
              </label>
              <button type="submit" disabled={passwordBusy || !password} className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">{passwordBusy ? <LoaderCircle size={15} className="animate-spin" /> : <Check size={15} />} Құпиясөзді өзгерту</button>
            </form>
            <div className="mt-5 flex flex-wrap gap-3 border-t border-slate-100 pt-5">
              <button type="button" onClick={() => void signOut()} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"><LogOut size={15} /> Аккаунттан шығу</button>
              <button type="button" onClick={() => void deleteAccount()} className="inline-flex items-center gap-2 rounded-lg border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-50"><Trash2 size={15} /> Аккаунтты жою</button>
            </div>
          </section>

          <section className="dashboard-card space-y-4 p-5 sm:p-7">
            <div className="flex items-center gap-3"><Wifi size={19} className="text-[#244B36]" /><div><h2 className="font-bold text-navy">AI және платформа</h2><p className="text-xs text-slate-400">OPEN LESSON AI · 1.0.0</p></div></div>
            <p className="max-w-3xl text-sm leading-6 text-slate-500">AI сұраулары серверден Lareper API-ге жіберіледі. Құпия кілттер браузерге берілмейді. Қолданба деректері мен аккаунт қауіпсіздігі Supabase және Row Level Security арқылы басқарылады.</p>
            <button type="button" onClick={() => void checkAiConnection()} disabled={checkingAi} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">{checkingAi ? <LoaderCircle size={16} className="animate-spin" /> : <Wifi size={16} />}{checkingAi ? "API тексеріліп жатыр..." : "Lareper API-ді тексеру"}</button>
            {aiCheckMessage && <p role="status" className="text-sm leading-6 text-slate-600">{aiCheckMessage}</p>}
            {aiAvailableModels.length > 0 && <div className="max-h-40 overflow-y-auto rounded-xl bg-slate-50 p-3"><p className="mb-2 text-xs font-semibold text-slate-600">Lareper ұсынған модельдер:</p><ul className="space-y-1">{aiAvailableModels.map((model) => <li key={model} className="break-all text-xs text-slate-500">{model}</li>)}</ul></div>}
            <div className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-500"><Shield size={15} className="mt-0.5 shrink-0" />API кілтін тек сервердегі environment variables бөлімінде сақтаңыз.</div>
          </section>
        </>
      )}
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-slate-50 p-3"><p className="text-[11px] font-medium text-slate-400">{label}</p><p className="mt-1 text-sm font-semibold text-slate-700">{value}</p></div>;
}
