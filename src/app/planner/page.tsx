import { Suspense } from "react";
import LessonWorkspace from "@/components/lesson-workspace";

export default function PlannerPage() {
  return <Suspense fallback={<div className="dashboard-card p-8 text-sm text-slate-500">ҚМЖ құрастырушы жүктеліп жатыр...</div>}><LessonWorkspace route="planner" /></Suspense>;
}
