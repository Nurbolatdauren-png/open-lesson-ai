"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Clipboard, Copy, ExternalLink, FileText, FolderOpen, Search, Trash2 } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { projectPlainText, projectRoutes, type ProjectType } from "@/lib/projects";

const filters: Array<"Барлығы" | ProjectType> = ["Барлығы", "ҚМЖ", "Ашық сабақ", "Презентация", "Тапсырма", "Тест", "Сұрақтар"];

function ProjectsContent() {
  const { projects, hydrated, addProject, deleteProject, notify } = useApp();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(searchParams.get("search") || "");
  const [filter, setFilter] = useState<(typeof filters)[number]>("Барлығы");

  const visibleProjects = useMemo(() => projects.filter((project) => {
    const matchesType = filter === "Барлығы" || project.type === filter;
    const terms = `${project.title} ${project.subject} ${project.type}`.toLocaleLowerCase("kk");
    return matchesType && terms.includes(query.trim().toLocaleLowerCase("kk"));
  }), [projects, filter, query]);

  async function copyProject(projectId: string) {
    const project = projects.find((item) => item.id === projectId);
    if (!project) {
      notify("Көшіретін жоба табылмады.");
      return;
    }
    try {
      await navigator.clipboard.writeText(projectPlainText(project));
      notify("Жоба алмасу буферіне көшірілді.");
    } catch {
      notify("Көшіру мүмкін болмады. Браузердің алмасу буферіне рұқсатын тексеріңіз.");
    }
  }

  async function duplicateProject(projectId: string) {
    const project = projects.find((item) => item.id === projectId);
    if (!project) {
      notify("Көшіретін жоба табылмады.");
      return;
    }
    try {
      await addProject({
        title: `${project.title} (көшірме)`,
        subject: project.subject,
        type: project.type,
        form: { ...project.form },
        sections: project.sections.map((section) => ({ ...section })),
        document: project.document ? structuredClone(project.document) : undefined,
      });
      notify("Жобаның көшірмесі жасалды.");
    } catch {
      notify("Жобаны көшіру мүмкін болмады. Браузер жадын тексеріңіз.");
    }
  }

  async function removeProject(projectId: string) {
    const project = projects.find((item) => item.id === projectId);
    if (!project || !window.confirm(`«${project.title}» жобасын жоясыз ба?`)) return;
    try { if (await deleteProject(projectId)) notify("Жоба жойылды."); }
    catch (error) { notify(error instanceof Error ? error.message : "Жоба жойылмады."); }
  }

  return (
    <div className="mx-auto w-full max-w-[1320px] space-y-7 animate-fade-in">
      <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-purple-100 bg-purple-50 px-3 py-1.5 text-xs font-semibold text-purple-700"><FolderOpen size={14} /> Жеке кітапхана</div>
          <h1 className="text-3xl font-extrabold tracking-tight text-navy">Менің жобаларым</h1>
          <p className="mt-2 text-sm text-slate-500">Жобалар аккаунтыңызға тіркеліп, Supabase-та сақталады; жергілікті көшірме де қолжетімді.</p>
        </div>
        <p className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600">Барлығы: <span className="text-purple-600">{projects.length}</span></p>
      </section>

      <section className="dashboard-card space-y-5 p-5 sm:p-6">
        <label className="relative block max-w-lg">
          <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Жоба атауы немесе пән бойынша іздеу..." aria-label="Жобаларды іздеу" className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm outline-none focus:border-purple-300 focus:bg-white focus:ring-4 focus:ring-purple-50" />
        </label>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Жобаларды түрі бойынша сүзу">
          {filters.map((item) => <button key={item} type="button" onClick={() => setFilter(item)} aria-pressed={filter === item} className={`rounded-full px-3.5 py-2 text-xs font-semibold transition ${filter === item ? "bg-purple-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-purple-50 hover:text-purple-700"}`}>{item}</button>)}
        </div>
      </section>

      {!hydrated ? (
        <div className="dashboard-card p-10 text-center text-sm text-slate-500">Жобалар жүктеліп жатыр...</div>
      ) : visibleProjects.length === 0 ? (
        <div className="dashboard-card flex min-h-64 flex-col items-center justify-center p-8 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50 text-slate-400"><FileText size={25} /></div>
          <h2 className="font-bold text-navy">{projects.length ? "Сүзгіге сай жоба табылмады" : "Әзірге жоба жоқ"}</h2>
          <p className="mt-2 text-sm text-slate-400">{projects.length ? "Іздеу сөзін өзгертіп немесе басқа сүзгіні таңдаңыз." : "Алғашқы материалыңызды жасап, «Сақтау» батырмасын басыңыз."}</p>
          {!projects.length && <Link href="/planner" className="mt-4 rounded-xl bg-purple-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-purple-700">ҚМЖ жасау</Link>}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visibleProjects.map((project) => (
            <article key={project.id} className="dashboard-card group flex flex-col p-5 transition hover:-translate-y-1 hover:shadow-lg">
              <div className="flex items-start justify-between gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-purple-50 text-purple-600"><FileText size={21} /></div>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-600">{project.type}</span>
              </div>
              <h2 className="mt-4 line-clamp-2 text-base font-bold text-navy">{project.title}</h2>
              <p className="mt-1 text-xs text-slate-400">{project.subject} · {new Date(project.createdAt).toLocaleDateString("kk-KZ")}</p>
              <p className="mt-3 line-clamp-3 min-h-[60px] text-xs leading-5 text-slate-500">{project.sections[0]?.content || "Материал мазмұны бос."}</p>
              <div className="mt-auto flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                <Link href={`${projectRoutes[project.type]}?edit=${encodeURIComponent(project.id)}`} className="inline-flex items-center gap-1.5 rounded-lg bg-purple-600 px-3 py-2 text-xs font-bold text-white hover:bg-purple-700"><ExternalLink size={14} /> Ашу / өңдеу</Link>
                <button type="button" onClick={() => copyProject(project.id)} aria-label="Жобаны көшіру" title="Мазмұнын көшіру" className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50"><Clipboard size={15} /></button>
                <button type="button" onClick={() => duplicateProject(project.id)} aria-label="Жобаның көшірмесін жасау" title="Көшірмесін жасау" className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50"><Copy size={15} /></button>
                <button type="button" onClick={() => removeProject(project.id)} aria-label="Жобаны жою" title="Жою" className="ml-auto rounded-lg border border-rose-100 p-2 text-rose-500 hover:bg-rose-50"><Trash2 size={15} /></button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ProjectsPage() {
  return <Suspense fallback={<div className="dashboard-card p-8 text-sm text-slate-500">Жобалар жүктеліп жатыр...</div>}><ProjectsContent /></Suspense>;
}
