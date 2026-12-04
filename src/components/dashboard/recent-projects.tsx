"use client";

import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Clock3, FileText } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { projectRoutes } from "@/lib/projects";

export default function RecentProjects() {
  const { projects, hydrated } = useApp();
  const recent = projects.slice(0, 4);

  return (
    <section className="animate-slide-up [animation-delay:200ms]">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-navy">Соңғы жобалар</h2>
          <p className="mt-1 text-xs text-slate-400">Жақында жасаған оқу материалдарыңыз</p>
        </div>
        <Link href="/projects" className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold text-purple-600 transition hover:bg-purple-50">Барлығын көру <ArrowRight size={15} /></Link>
      </div>

      {!hydrated ? (
        <div className="dashboard-card p-6 text-sm text-slate-400">Жобалар жүктеліп жатыр...</div>
      ) : recent.length ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {recent.map((project) => (
            <Link key={project.id} href={`${projectRoutes[project.type]}?edit=${encodeURIComponent(project.id)}`} className="dashboard-card group overflow-hidden p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-slate-200/70">
              <div className="flex items-start justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-50 text-purple-600"><FileText size={22} /></div>
                <span className="rounded-lg bg-purple-50 px-2 py-1 text-[9px] font-bold text-purple-600">{project.type}</span>
              </div>
              <div className="mt-5">
                <h3 className="text-sm font-bold text-navy transition-colors group-hover:text-purple-700">{project.title}</h3>
                <p className="mt-2 min-h-[36px] text-xs leading-relaxed text-slate-400">{project.subject}</p>
              </div>
              <div className="my-4 h-px bg-slate-100" />
              <div className="flex items-center gap-1.5 text-[10px] text-slate-400"><Clock3 size={12} />{new Date(project.createdAt).toLocaleString("kk-KZ", { dateStyle: "medium", timeStyle: "short" })}</div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="dashboard-card flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex items-center gap-4">
            <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-xl bg-[#eaf1e9]">
              <Image src="/images/ai-generated/teacher-materials.webp" alt="Оқу материалдары" fill sizes="112px" className="object-cover" />
            </div>
            <div><h3 className="text-sm font-bold text-navy">Алғашқы жобаңызды жасаңыз</h3><p className="mt-1 max-w-md text-xs leading-5 text-slate-400">Сақталған ҚМЖ, тапсырмалар және презентациялар осында көрсетіледі.</p></div>
          </div>
          <Link href="/planner" className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-purple-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-purple-700">ҚМЖ жасау<ArrowRight size={14} /></Link>
        </div>
      )}
    </section>
  );
}
