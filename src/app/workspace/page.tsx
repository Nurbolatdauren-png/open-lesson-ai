"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowDownUp, Clock3, Copy, FileText, Heart, LoaderCircle, Search, Trash2 } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { projectPlainText, projectRoutes, type Project, type ProjectType } from "@/lib/projects";

type DocumentIndex = { id: string; is_favorite: boolean };
type Filter = "Барлығы" | "Таңдаулылар" | ProjectType;

const filters: Filter[] = ["Барлығы", "Таңдаулылар", "ҚМЖ", "Ашық сабақ", "Презентация", "Тапсырма", "Тест", "Сұрақтар"];

function WorkSpaceContent() {
  const searchParams = useSearchParams();
  const { projects, hydrated, addProject, deleteProject, notify } = useApp();
  const [query, setQuery] = useState(searchParams.get("search") || "");
  const [filter, setFilter] = useState<Filter>("Барлығы");
  const [sort, setSort] = useState<"newest" | "oldest" | "title">("newest");
  const [favorites, setFavorites] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [syncError, setSyncError] = useState("");

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      void fetch("/api/workspace/documents", { cache: "no-store" })
        .then(async (response) => {
          const result: unknown = await response.json();
          if (!response.ok) throw new Error(readError(result, "Құжаттарды синхрондау мүмкін болмады."));
          if (!isDocumentList(result)) throw new Error("Құжаттар жауабы жарамсыз форматта.");
          if (active) setFavorites(Object.fromEntries(result.documents.map((item) => [item.id, item.is_favorite])));
        })
        .catch((error: unknown) => {
          if (active) setSyncError(error instanceof Error ? error.message : "Құжаттарды жүктеу мүмкін болмады.");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  const visible = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("kk");
    const items = projects.filter((project) => {
      const matchesQuery = `${project.title} ${project.subject} ${project.type}`.toLocaleLowerCase("kk").includes(normalized);
      const matchesFilter = filter === "Барлығы" || (filter === "Таңдаулылар" ? favorites[project.id] === true : project.type === filter);
      return matchesQuery && matchesFilter;
    });
    return items.sort((left, right) => {
      if (sort === "title") return left.title.localeCompare(right.title, "kk");
      return sort === "newest"
        ? right.createdAt.localeCompare(left.createdAt)
        : left.createdAt.localeCompare(right.createdAt);
    });
  }, [projects, query, filter, favorites, sort]);

  async function toggleFavorite(project: Project) {
    const next = !favorites[project.id];
    setFavorites((current) => ({ ...current, [project.id]: next }));
    try {
      const response = await fetch("/api/workspace/documents", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: project.id, isFavorite: next }),
      });
      const result: unknown = await response.json();
      if (!response.ok) throw new Error(readError(result, "Таңдаулы тізімді жаңарту мүмкін болмады."));
      notify(next ? "Таңдаулыға қосылды." : "Таңдаулыдан алынды.");
    } catch (error) {
      setFavorites((current) => ({ ...current, [project.id]: !next }));
      notify(error instanceof Error ? error.message : "Таңдаулы тізімді жаңарту мүмкін болмады.");
    }
  }

  async function duplicate(project: Project) {
    try {
      await addProject({
        title: `${project.title} (көшірме)`,
        subject: project.subject,
        type: project.type,
        form: { ...project.form },
        sections: project.sections.map((section) => ({ ...section })),
        document: project.document ? structuredClone(project.document) : undefined,
      });
      notify("Құжаттың көшірмесі жасалды.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Құжатты көшіру мүмкін болмады.");
    }
  }

  async function remove(project: Project) {
    if (!window.confirm(`«${project.title}» құжатын жоясыз ба?`)) return;
    try { if (await deleteProject(project.id)) {
      setFavorites((current) => {
        const next = { ...current };
        delete next[project.id];
        return next;
      });
      notify("Құжат жойылды.");
    } } catch (error) { notify(error instanceof Error ? error.message : "Құжат жойылмады."); }
  }

  const recent = [...projects].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3);

  return (
    <div className="mx-auto w-full max-w-[1450px] space-y-7 animate-fade-in">
      <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-purple-100 bg-purple-50 px-3 py-1.5 text-xs font-semibold text-purple-700"><FileText size={14} /> Жеке кітапхана</div>
          <h1 className="text-3xl font-extrabold tracking-tight text-navy">Жұмыс кеңістігі</h1>
          <p className="mt-2 text-sm text-slate-500">Құжаттарыңыз Supabase-та сақталып, аккаунтыңызбен бірге синхрондалады.</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600">Құжат саны: <span className="text-purple-600">{projects.length}</span></div>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        <SummaryCard title="Барлық құжат" value={projects.length} href="#documents" />
        <SummaryCard title="Таңдаулы" value={Object.values(favorites).filter(Boolean).length} href="#documents" />
        <SummaryCard title="Соңғы жобалар" value={recent.length} href="#recent" />
      </section>

      <section id="recent" className="dashboard-card p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2"><Clock3 size={17} className="text-[#315BD6]" /><h2 className="font-bold text-navy">Жақында ашылған жобалар</h2></div>
        {recent.length ? <div className="grid gap-3 md:grid-cols-3">{recent.map((project) => <Link key={project.id} href={`${projectRoutes[project.type]}?edit=${encodeURIComponent(project.id)}`} className="rounded-xl border border-slate-100 p-4 transition hover:border-[#C6CEC0] hover:bg-[#F8F9FC]"><p className="line-clamp-1 text-sm font-bold text-navy">{project.title}</p><p className="mt-1 text-xs text-slate-400">{project.type} · {project.subject}</p></Link>)}</div> : <p className="text-sm text-slate-400">Құжаттар жасалған соң осында көрсетіледі.</p>}
      </section>

      <section id="documents" className="dashboard-card space-y-5 p-5 sm:p-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <label className="relative block w-full max-w-xl">
            <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Құжат, пән немесе құрал бойынша іздеу..." aria-label="Құжаттарды іздеу" className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm outline-none focus:border-purple-300 focus:bg-white focus:ring-4 focus:ring-purple-50" />
          </label>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-500"><ArrowDownUp size={15} /> Сұрыптау
            <select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)} className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none">
              <option value="newest">Жаңасы алдымен</option><option value="oldest">Ескісі алдымен</option><option value="title">Атауы бойынша</option>
            </select>
          </label>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Құжаттарды сүзу">
          {filters.map((item) => <button key={item} type="button" onClick={() => setFilter(item)} aria-pressed={filter === item} className={`rounded-full px-3.5 py-2 text-xs font-semibold transition ${filter === item ? "bg-purple-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-purple-50 hover:text-purple-700"}`}>{item}</button>)}
        </div>
      </section>

      {syncError && <p role="status" className="rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-800">{syncError} Жергілікті жобалар әзірше көрсетіледі.</p>}
      {loading && !hydrated ? <div className="dashboard-card flex items-center justify-center gap-2 p-10 text-sm text-slate-500"><LoaderCircle size={17} className="animate-spin" /> Құжаттар жүктеліп жатыр...</div> : visible.length === 0 ? (
        <div className="dashboard-card flex min-h-64 flex-col items-center justify-center p-8 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50 text-slate-400"><FileText size={25} /></div>
          <h2 className="font-bold text-navy">{projects.length ? "Сүзгіге сай құжат табылмады" : "Әзірге құжат жоқ"}</h2>
          <p className="mt-2 max-w-md text-sm text-slate-400">{projects.length ? "Іздеу сөзін өзгертіп немесе басқа сүзгіні таңдаңыз." : "Алғашқы материалды AI құралдарында жасап, сақтаңыз. Ол осы кеңістікке синхрондалады."}</p>
          {!projects.length && <Link href="/planner" className="mt-4 rounded-xl bg-purple-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-purple-700">ҚМЖ жасау</Link>}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((project) => (
            <article key={project.id} className="dashboard-card group flex flex-col p-5 transition hover:-translate-y-1 hover:shadow-lg">
              <div className="flex items-start justify-between gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-purple-50 text-purple-600"><FileText size={21} /></div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-600">{project.type}</span>
                  <button type="button" onClick={() => void toggleFavorite(project)} aria-label={favorites[project.id] ? "Таңдаулыдан алу" : "Таңдаулыға қосу"} aria-pressed={favorites[project.id] === true} className={`rounded-lg p-2 transition ${favorites[project.id] ? "text-rose-600" : "text-slate-400 hover:text-rose-500"}`}><Heart size={16} fill={favorites[project.id] ? "currentColor" : "none"} /></button>
                </div>
              </div>
              <h2 className="mt-4 line-clamp-2 text-base font-bold text-navy">{project.title}</h2>
              <p className="mt-1 text-xs text-slate-400">{project.subject} · {new Date(project.createdAt).toLocaleDateString("kk-KZ")}</p>
              <p className="mt-3 line-clamp-3 min-h-[60px] text-xs leading-5 text-slate-500">{project.sections[0]?.content || "Материал мазмұны бос."}</p>
              <div className="mt-auto flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                <Link href={`${projectRoutes[project.type]}?edit=${encodeURIComponent(project.id)}`} className="rounded-lg bg-purple-600 px-3 py-2 text-xs font-bold text-white hover:bg-purple-700">Ашу / өңдеу</Link>
                <button type="button" onClick={() => void navigator.clipboard.writeText(projectPlainText(project)).then(() => notify("Құжат көшірілді.")).catch(() => notify("Көшіру мүмкін болмады."))} aria-label="Құжат мәтінін көшіру" className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50"><Copy size={15} /></button>
                <button type="button" onClick={() => void duplicate(project)} aria-label="Құжатты көшіру" className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50"><Copy size={15} /></button>
                <button type="button" onClick={() => remove(project)} aria-label="Құжатты жою" className="ml-auto rounded-lg border border-rose-100 p-2 text-rose-500 hover:bg-rose-50"><Trash2 size={15} /></button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function SummaryCard({ title, value, href }: { title: string; value: number; href: string }) {
  return <a href={href} className="dashboard-card block p-4 transition hover:-translate-y-0.5 hover:shadow-md"><p className="text-xs font-medium text-slate-400">{title}</p><p className="mt-2 text-2xl font-extrabold text-navy">{value}</p></a>;
}

function isDocumentList(value: unknown): value is { documents: DocumentIndex[] } {
  return !!value && typeof value === "object" && "documents" in value && Array.isArray(value.documents) &&
    value.documents.every((row) => !!row && typeof row === "object" && "id" in row && typeof row.id === "string" && "is_favorite" in row && typeof row.is_favorite === "boolean");
}

function readError(value: unknown, fallback: string) {
  return value && typeof value === "object" && "error" in value && typeof value.error === "string" ? value.error : fallback;
}

export default function WorkspacePage() {
  return <Suspense fallback={<div className="dashboard-card p-8 text-sm text-slate-500">Құжаттар жүктеліп жатыр...</div>}><WorkSpaceContent /></Suspense>;
}
