"use client";

import { FormEvent } from "react";
import { Moon, Save, Sun } from "lucide-react";
import { useApp } from "@/components/app-provider";

export default function SettingsPage() {
  const { teacherName, setTeacherName, theme, setTheme, notify } = useApp();
  function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const trimmed = String(formData.get("teacherName") || "").trim();
    if (!trimmed) {
      notify("Мұғалімнің аты-жөнін енгізіңіз.");
      return;
    }
    setTeacherName(trimmed);
    notify("Профиль параметрлері сақталды.");
  }

  return (
    <div className="mx-auto w-full max-w-[960px] space-y-7 animate-fade-in">
      <section>
        <p className="mb-3 inline-flex rounded-full border border-purple-100 bg-purple-50 px-3 py-1.5 text-xs font-semibold text-purple-700">Жеке жұмыс кеңістігі</p>
        <h1 className="text-3xl font-extrabold tracking-tight text-navy">Баптаулар</h1>
        <p className="mt-2 text-sm text-slate-500">Профиль мен қолданба көрінісін реттеңіз.</p>
      </section>
      <form onSubmit={saveSettings} className="dashboard-card space-y-6 p-5 sm:p-7">
        <div>
          <h2 className="text-lg font-bold text-navy">Мұғалім профилі</h2>
          <p className="mt-1 text-xs text-slate-400">Бұл құрылғыда ғана сақталады.</p>
          <label className="mt-4 block max-w-lg">
            <span className="mb-2 block text-sm font-semibold text-slate-700">Аты-жөні</span>
            <input required name="teacherName" key={teacherName} defaultValue={teacherName} placeholder="Мұғалімнің аты-жөні" className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm outline-none focus:border-purple-300 focus:bg-white focus:ring-4 focus:ring-purple-50" />
          </label>
        </div>
        <div className="border-t border-slate-100 pt-5">
          <h2 className="text-lg font-bold text-navy">Тақырып режимі</h2>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" onClick={() => setTheme("light")} aria-pressed={theme === "light"} className={`inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold ${theme === "light" ? "border-purple-300 bg-purple-50 text-purple-700" : "border-slate-200 text-slate-600"}`}><Sun size={17} /> Жарық режим</button>
            <button type="button" onClick={() => setTheme("dark")} aria-pressed={theme === "dark"} className={`inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold ${theme === "dark" ? "border-purple-300 bg-purple-50 text-purple-700" : "border-slate-200 text-slate-600"}`}><Moon size={17} /> Қараңғы режим</button>
          </div>
        </div>
        <div className="border-t border-slate-100 pt-5">
          <h2 className="text-lg font-bold text-navy">Деректер мен құпиялылық</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Жергілікті жобалар браузердің LocalStorage жадында сақталады; файлдан мәтін шығару кезінде файл осы платформаның API серверіне өңдеуге жіберіледі. AI сұраулары OpenRouter-ге тек серверден жіберіледі; құпия OPENROUTER_API_KEY кілтін сервердің .env.local файлына енгізіңіз. Realtime тест ашылғанда сұрақтар мен жауап кілті мұғалімнің Supabase жобасында сақталады.</p>
        </div>
        <button type="submit" className="inline-flex items-center gap-2 rounded-lg bg-[#244B36] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1A3928]"><Save size={16} /> Өзгерістерді сақтау</button>
      </form>
    </div>
  );
}
