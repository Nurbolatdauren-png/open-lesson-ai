import Link from "next/link";
import { ArrowRight, CheckCircle2, LockKeyhole, Sparkles } from "lucide-react";

const updates = [
  {
    icon: Sparkles,
    title: "OPEN LESSON AI генерациясы",
    text: "Серверде Lareper API кілті мен қолжетімді модель бапталғанда сабақ материалдарын жасаңыз.",
    href: "/settings",
    color: "text-purple-600",
    bg: "bg-purple-50",
  },
  {
    icon: CheckCircle2,
    title: "Материалдар автоматты сақталады",
    text: "Жобаларыңыз аккаунтыңызға байланыстырылып Supabase-та сақталады және жергілікті көшірмемен синхрондалады.",
    href: "/projects",
    color: "text-emerald-600",
    bg: "bg-emerald-50",
  },
  {
    icon: LockKeyhole,
    title: "AI қауіпсіздігі",
    text: "Lareper API кілті серверде сақталады; Supabase миграциясы чат пен сурет қоймасын қосады.",
    href: "/settings",
    color: "text-blue-600",
    bg: "bg-blue-50",
  },
];

export default function PlatformUpdates() {
  return (
    <section className="dashboard-card p-5 sm:p-6">
      <div className="mb-4">
        <h2 className="text-lg font-bold tracking-tight text-navy">Жаңартулар</h2>
        <p className="mt-1 text-xs text-slate-400">Платформаның негізгі мүмкіндіктері</p>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {updates.map((update) => {
          const Icon = update.icon;
          return (
            <Link key={update.title} href={update.href} className="group flex gap-3 rounded-xl border border-slate-100 p-4 transition hover:border-purple-100 hover:bg-purple-50/30">
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${update.bg} ${update.color}`}><Icon size={17} /></span>
              <span>
                <span className="block text-xs font-bold text-navy">{update.title}</span>
                <span className="mt-1 block text-[11px] leading-5 text-slate-400">{update.text}</span>
                <span className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold text-purple-600">Толығырақ <ArrowRight size={12} className="transition group-hover:translate-x-1" /></span>
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
