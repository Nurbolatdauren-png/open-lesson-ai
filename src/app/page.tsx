"use client";

import WelcomeSection from "@/components/dashboard/welcome-section";
import QuickActions from "@/components/dashboard/quick-actions";
import RecentProjects from "@/components/dashboard/recent-projects";
import AiPromotion from "@/components/dashboard/ai-promotion";
import TeacherStats from "@/components/dashboard/teacher-stats";
import { useApp } from "@/components/app-provider";
import PlatformUpdates from "@/components/dashboard/platform-updates";

export default function DashboardPage() {
  const { teacherName } = useApp();
  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-8 animate-fade-in">

      {/* Welcome */}
      <WelcomeSection teacherName={teacherName} />

      <TeacherStats />

      {/* Quick Actions */}
      <QuickActions />

      {/* Recent Projects */}
      <RecentProjects />

      {/* AI Promotion */}
      <AiPromotion />

      <PlatformUpdates />

    </div>
  );
}