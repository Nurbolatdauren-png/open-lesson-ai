import { redirect } from "next/navigation";
import AdminWorkspace from "@/components/admin-workspace";
import { requireRole } from "@/lib/supabase/auth";

export default async function AdminPage() {
  try {
    await requireRole(["admin", "super_admin"]);
  } catch {
    redirect("/dashboard");
  }
  return <AdminWorkspace />;
}
