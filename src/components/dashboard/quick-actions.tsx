import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { quickActions } from "@/lib/data";

export default function QuickActions() {
  return (
    <section className="animate-slide-up [animation-delay:100ms]">

      <div className="mb-5 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-navy">
            Жылдам әрекеттер
          </h2>

          <p className="mt-1 text-xs text-slate-400">
            Қажетті құралды таңдап, жұмысты бастаңыз
          </p>
        </div>

        <span className="hidden text-xs font-semibold text-purple-600 sm:block">
          {quickActions.length} AI құралы қолжетімді
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        {quickActions.map((action) => {
          const Icon = action.icon;

          return (
            <Link
              key={action.id}
              href={action.href}
              className="dashboard-card group relative flex min-h-[175px] flex-col items-start p-5 text-left transition-all duration-300 hover:-translate-y-2 hover:border-purple-200 hover:shadow-xl hover:shadow-purple-100/70"
            >
              {/* Icon */}
              <div
                className={`mb-5 flex h-12 w-12 items-center justify-center rounded-2xl ${action.bg} ${action.color} transition-transform duration-300 group-hover:scale-110`}
              >
                <Icon size={23} strokeWidth={1.9} />
              </div>

              {/* Content */}
              <h3 className="text-sm font-bold text-navy transition-colors group-hover:text-purple-700">
                {action.title}
              </h3>

              <p className="mt-2 max-w-[240px] text-xs leading-relaxed text-slate-400">
                {action.description}
              </p>

              {/* Arrow */}
              <div className="absolute right-5 top-5 text-slate-300 transition-all group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-purple-600">
                <ArrowUpRight size={19} />
              </div>
            </Link>
          );
        })}

      </div>
    </section>
  );
}