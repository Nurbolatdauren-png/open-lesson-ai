import { Suspense } from "react";
import LessonWorkspace from "@/components/lesson-workspace";

export default function OpenLessonPage() {
  return <Suspense fallback={<div className="dashboard-card p-8 text-sm text-slate-500">Ашық сабақ құрастырушы жүктеліп жатыр...</div>}><LessonWorkspace route="open-lesson" /></Suspense>;
}
