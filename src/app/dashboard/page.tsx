"use client";

import WelcomeSection from "@/components/dashboard/welcome-section";
import QuickActions from "@/components/dashboard/quick-actions";
import RecentProjects from "@/components/dashboard/recent-projects";
import AiPromotion from "@/components/dashboard/ai-promotion";
import TeacherStats from "@/components/dashboard/teacher-stats";
import { useApp } from "@/components/app-provider";
import PlatformUpdates from "@/components/dashboard/platform-updates";

export default function DashboardPage() {
  const { teacherName, hydrated, locale } = useApp();
  if (!hydrated) {
    return (
      <div
        className="mx-auto w-full max-w-[1600px] space-y-8"
        aria-busy="true"
        aria-label={locale === "ru" ? "Загрузка панели" : "Басқару тақтасы жүктелуде"}
      >
        <span className="sr-only">{locale === "ru" ? "Загрузка" : "Жүктелуде"}</span>
        <div className="skeleton h-32 rounded-3xl" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="dashboard-card space-y-4 p-5">
              <div className="skeleton h-3 w-28 rounded-full" />
              <div className="skeleton h-8 w-16 rounded-lg" />
              <div className="skeleton h-3 w-36 rounded-full" />
            </div>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="dashboard-card h-40 p-5">
              <div className="skeleton h-10 w-10 rounded-2xl" />
              <div className="skeleton mt-5 h-4 w-32 rounded-full" />
              <div className="skeleton mt-3 h-3 w-44 max-w-full rounded-full" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-8 animate-fade-in">
      <WelcomeSection teacherName={teacherName} />
      <TeacherStats />
      <QuickActions />
      <RecentProjects />
      <AiPromotion />
      <PlatformUpdates />
    </div>
  );
}
