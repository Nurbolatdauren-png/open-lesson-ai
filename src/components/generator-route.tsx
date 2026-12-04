"use client";

import { Suspense } from "react";
import GeneratorPage from "@/components/generator-page";

export default function GeneratorRoute({ route }: { route: string }) {
  return (
    <Suspense fallback={<div className="dashboard-card p-8 text-sm text-slate-500">Бет жүктеліп жатыр...</div>}>
      <GeneratorPage route={route} />
    </Suspense>
  );
}
