"use client";

import { Suspense } from "react";
import GeneratorPage from "@/components/generator-page";
import { Skeleton } from "@/components/ui/feedback";

export default function GeneratorRoute({ route }: { route: string }) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-[1440px] space-y-5" aria-busy="true">
          <Skeleton className="h-9 w-64 max-w-full" />
          <div className="grid gap-5 lg:grid-cols-[minmax(320px,0.85fr)_minmax(0,1.15fr)]">
            <Skeleton className="h-[420px]" />
            <Skeleton className="h-[420px]" />
          </div>
        </div>
      }
    >
      <GeneratorPage route={route} />
    </Suspense>
  );
}
