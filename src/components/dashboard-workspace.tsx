"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, BookOpen, FileText, Search, Star, Clock3 } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { tools } from "@/lib/tool-catalog";
import { projectRoutes } from "@/lib/projects";

export default function DashboardWorkspace() {
  const { locale, teacherName, projects, hydrated } = useApp();
  const router = useRouter();
  const ru = locale === "ru";
  const [topic, setTopic] = useState("");
  const [query, setQuery] = useState("");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [favoritesLoaded, setFavoritesLoaded] = useState(false);
  // Favorites are tool shortcuts, never authoritative document or billing data.
  function loadFavorites() {
    if (favoritesLoaded) return;
    try {
      const saved: unknown = JSON.parse(localStorage.getItem("ustazlab:favorite-tools") || "[]");
      if (Array.isArray(saved)) setFavorites(saved.filter((href): href is string => typeof href === "string" && tools.some(tool => tool.href === href)));
    } catch { /* optional local preference */ }
    setFavoritesLoaded(true);
  }
  function toggleFavorite(href: string) {
    const next = favorites.includes(href) ? favorites.filter(item => item !== href) : [...favorites, href];
    setFavorites(next);
    try { localStorage.setItem("ustazlab:favorite-tools", JSON.stringify(next)); } catch { /* preference is still usable this session */ }
  }
  function createLesson(event: FormEvent) {
    event.preventDefault();
    if (topic.trim()) router.push(`/planner?topic=${encodeURIComponent(topic.trim())}`);
  }
  const recent = projects.filter(project => `${project.title} ${project.subject}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).slice(0, 6);
  return <div className="mx-auto max-w-[1280px] space-y-9" onFocusCapture={loadFavorites} onPointerEnter={loadFavorites}>
    <section><p className="text-sm text-muted">{ru ? "Здравствуйте" : "Сәлеметсіз бе"}, {teacherName}.</p><h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-4xl">{ru ? "Что подготовим сегодня?" : "Бүгін не дайындаймыз?"}</h1><p className="mt-3 text-sm text-muted">{ru ? "Начните с темы. Всё остальное — шаг за шагом." : "Тақырыптан бастаңыз. Қалғанын бірге дайындаймыз."}</p></section>
    <section className="ul-quick-create"><div className="flex items-start gap-4"><span className="ul-tool-icon"><BookOpen size={23} /></span><div><h2 className="font-semibold">{ru ? "Новый урок начинается здесь" : "Жаңа сабақ осы жерден басталады"}</h2><p className="mt-1 text-sm text-muted">{ru ? "Введите тему — она появится в форме ҚМЖ. Генерация начнётся после заполнения формы." : "Тақырыпты енгізіңіз — ол ҚМЖ формасына беріледі. Генерация форманы толтырған соң басталады."}</p></div></div><form onSubmit={createLesson} className="mt-5 flex flex-col gap-3 sm:flex-row"><input className="ul-input flex-1" maxLength={180} required aria-label={ru ? "Тема урока" : "Сабақ тақырыбы"} placeholder={ru ? "Например, обыкновенные дроби" : "Мысалы, жай бөлшектер"} value={topic} onChange={event => setTopic(event.target.value)} /><button className="ul-button" type="submit">{ru ? "Подготовить урок" : "Сабақ дайындау"}<ArrowRight size={16} /></button></form></section>
    <section><div className="mb-5 flex flex-wrap items-end justify-between gap-3"><h2 className="text-lg font-semibold">{ru ? "Инструменты для вашего урока" : "Сабағыңызға арналған құралдар"}</h2><p className="text-xs text-muted">{ru ? "Отметьте звёздочкой избранное" : "Таңдаулы құралды жұлдызшамен белгілеңіз"}</p></div><div className="ul-tool-grid">{[...tools.slice(0,6)].sort((a,b) => Number(favorites.includes(b.href)) - Number(favorites.includes(a.href))).map(tool => <article className="ul-tool-card relative" key={tool.href}><button type="button" className="ul-icon-button absolute right-3 top-3" aria-label={`${ru ? "В избранное" : "Таңдаулыға"}: ${tool.title[locale]}`} aria-pressed={favorites.includes(tool.href)} onClick={() => toggleFavorite(tool.href)}><Star size={17} fill={favorites.includes(tool.href) ? "currentColor" : "none"} /></button><Link href={tool.href} className="block"><span className="ul-tool-icon"><tool.icon size={22} /></span><h3>{tool.title[locale]}</h3><p>{tool.description[locale]}</p><span className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-purple">{ru ? "Открыть" : "Ашу"}<ArrowRight size={14} /></span></Link></article>)}</div></section>
    <section><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="inline-flex items-center gap-2 text-lg font-semibold"><Clock3 size={18} className="text-muted" />{ru ? "Продолжить работу" : "Жұмысты жалғастыру"}</h2><Link href="/workspace" className="text-sm text-purple">{ru ? "Все материалы" : "Барлық материалдар"} →</Link></div><div className="relative mb-4 max-w-md"><Search size={17} className="absolute left-3 top-3 text-muted" /><input className="ul-input w-full pl-10" value={query} onChange={event => setQuery(event.target.value)} placeholder={ru ? "Найти материал…" : "Материал іздеу…"} aria-label={ru ? "Поиск материалов" : "Материалдарды іздеу"} /></div><div className="ul-document-list">{!hydrated ? <div className="skeleton h-36" aria-busy="true" /> : recent.length ? recent.map(project => <Link key={project.id} href={`${projectRoutes[project.type]}?edit=${project.id}`} className="ul-document-row"><span className="ul-tool-icon"><FileText size={18} /></span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{project.title}</span><span className="mt-1 block text-xs text-muted">{project.subject} · {project.type}</span></span><span className="hidden text-xs text-muted sm:block">{new Date(project.createdAt).toLocaleDateString(ru ? "ru-RU" : "kk-KZ")}</span><ArrowRight size={16} className="shrink-0 text-muted" /></Link>) : <div className="px-5 py-9 text-center"><FileText className="mx-auto text-muted" size={26} /><h3 className="mt-3 text-sm font-medium">{query ? (ru ? "Ничего не найдено" : "Ештеңе табылмады") : (ru ? "Здесь будут ваши материалы" : "Материалдарыңыз осында сақталады")}</h3><p className="mt-2 text-xs text-muted">{ru ? "Создайте и сохраните первый документ, чтобы вернуться к нему позже." : "Алғашқы құжатты жасап, кейін жалғастыру үшін сақтаңыз."}</p></div>}</div></section>
    <aside className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border p-5"><div><h2 className="text-sm font-semibold">{ru ? "Пригласите класс в викторину" : "Сыныпты викторинаға шақырыңыз"}</h2><p className="mt-1 text-xs text-muted">{ru ? "Создайте вопросы по материалу и откройте комнату с QR-кодом." : "Материал бойынша сұрақ құрып, QR-коды бар бөлмені ашыңыз."}</p></div><Link href="/questions" className="ul-button ul-button-secondary">{ru ? "Создать викторину" : "Викторина жасау"}<ArrowRight size={15} /></Link></aside>
  </div>;
}
