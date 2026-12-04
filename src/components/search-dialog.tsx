"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Search, X, FileText } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { tools } from "@/lib/tool-catalog";
import { projectRoutes } from "@/lib/projects";

export default function SearchDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  const { locale, projects } = useApp();
  const [query, setQuery] = useState("");
  const ru = locale === "ru";
  useEffect(() => {
    function open() { dialog.current?.showModal(); }
    function key(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (dialog.current?.open) dialog.current.close(); else open();
      }
    }
    window.addEventListener("keydown", key);
    window.addEventListener("ustazlab:search", open);
    return () => { window.removeEventListener("keydown", key); window.removeEventListener("ustazlab:search", open); };
  }, []);
  const normalized = query.trim().toLocaleLowerCase();
  const matches = tools.filter(tool => `${tool.title[locale]} ${tool.description[locale]}`.toLocaleLowerCase().includes(normalized));
  const documents = projects.filter(project => `${project.title} ${project.subject}`.toLocaleLowerCase().includes(normalized)).slice(0, 12);
  return <dialog ref={dialog} className="ul-search-dialog" onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
    <div className="ul-search-header"><Search size={20} className="shrink-0 text-muted" /><input autoFocus aria-label={ru ? "Поиск инструментов и материалов" : "Құралдар мен материалдарды іздеу"} placeholder={ru ? "Инструменты, документы, темы…" : "Құралдар, құжаттар, тақырыптар…"} value={query} onChange={event => setQuery(event.target.value)} /><button type="button" className="ul-icon-button" onClick={() => dialog.current?.close()} aria-label={ru ? "Закрыть поиск" : "Іздеуді жабу"}><X size={18} /></button></div>
    <h2 className="sr-only">{ru ? "Поиск" : "Іздеу"}</h2><div className="max-h-[60dvh] overflow-y-auto p-3"><p className="px-3 py-2 text-xs text-muted">{ru ? "Инструменты" : "Құралдар"}</p>{matches.map(tool => <Link key={tool.href} href={tool.href} onClick={() => dialog.current?.close()} className="ul-search-result"><tool.icon size={18} /><span>{tool.title[locale]}</span></Link>)}{documents.length > 0 && <p className="px-3 pb-2 pt-4 text-xs text-muted">{ru ? "Ваши материалы" : "Сіздің материалдарыңыз"}</p>}{documents.map(project => <Link href={`${projectRoutes[project.type]}?edit=${project.id}`} key={project.id} onClick={() => dialog.current?.close()} className="ul-search-result"><FileText size={18} /><span className="truncate">{project.title}</span></Link>)}{!matches.length && !documents.length && <p role="status" className="p-6 text-center text-sm text-muted">{ru ? "Ничего не найдено" : "Ештеңе табылмады"}</p>}</div><p className="border-t border-border px-5 py-3 text-xs text-muted">Esc · {ru ? "Закрыть" : "Жабу"} &nbsp; Tab · {ru ? "Выбрать результат" : "Нәтижені таңдау"}</p>
  </dialog>;
}
