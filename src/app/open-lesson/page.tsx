import { Suspense } from "react";
import LessonWorkspace from "@/components/lesson-workspace";
import { Skeleton } from "@/components/ui/feedback";

export default function OpenLessonPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-[1440px] space-y-5" aria-busy="true">
          <Skeleton className="h-9 w-64 max-w-full" />
          <div className="grid gap-5 lg:grid-cols-[minmax(320px,0.85fr)_minmax(0,1.15fr)]">
            <Skeleton className="h-[520px]" />
            <Skeleton className="h-[520px]" />
          </div>
        </div>
      }
    >
      <LessonWorkspace route="open-lesson" />
    </Suspense>
  );
}
