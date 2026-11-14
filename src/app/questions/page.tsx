import { Suspense } from "react";
import QuestionsWorkspace from "@/components/questions-workspace";

export default function QuestionsPage() {
  return <Suspense fallback={<div className="dashboard-card p-8 text-sm text-slate-500">Сұрақтар құрастырушысы жүктеліп жатыр...</div>}><QuestionsWorkspace /></Suspense>;
}
