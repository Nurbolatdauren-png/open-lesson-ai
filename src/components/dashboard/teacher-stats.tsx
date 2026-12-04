"use client";

import Link from "next/link";
import { ArrowUpRight, BookOpen, ClipboardCheck, FolderOpen, Presentation } from "lucide-react";
import { useApp } from "@/components/app-provider";

export default function TeacherStats() {
  const { projects } = useApp();
  const stats = [
    { title: "Барлық жоба", value: projects.length, icon: FolderOpen, color: "text-purple-600", bg: "bg-purple-50", href: "/projects" },
    { title: "Құрылған ҚМЖ", value: projects.filter((project) => project.type === "ҚМЖ").length, icon: BookOpen, color: "text-blue-600", bg: "bg-blue-50", href: "/planner" },
    { title: "Ашық сабақ", value: projects.filter((project) => project.type === "Ашық сабақ").length, icon: Presentation, color: "text-emerald-600", bg: "bg-emerald-50", href: "/open-lesson" },
    { title: "Тапсырма және тест", value: projects.filter((project) => project.type === "Тапсырма" || project.type === "Тест" || project.type === "Сұрақтар").length, icon: ClipboardCheck, color: "text-orange-600", bg: "bg-orange-50", href: "/questions" },
  ];

  return (
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map((stat) => {
        const Icon = stat.icon;
        return (
          <Link key={stat.title} href={stat.href} className="dashboard-card group flex items-center justify-between p-5 transition hover:-translate-y-1 hover:shadow-lg">
            <div>
              <p className="text-xs font-medium text-slate-400">{stat.title}</p>
              <p className="mt-2 text-3xl font-extrabold tracking-tight text-navy">{stat.value}</p>
              <p className="mt-1 text-[10px] text-slate-400">Сақталған материалдар</p>
            </div>
            <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${stat.bg} ${stat.color}`}><Icon size={22} /><ArrowUpRight size={13} className="absolute ml-9 -mt-9 opacity-0 transition group-hover:opacity-100" /></div>
          </Link>
        );
      })}
    </section>
  );
}
