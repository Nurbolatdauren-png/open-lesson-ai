import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { logSafeError } from "@/lib/supabase/diagnostics";

type NotificationInput = {
  userId: string;
  kind: string;
  title: string;
  body?: string;
  href?: string;
  metadata?: Database["public"]["Tables"]["notifications"]["Insert"]["metadata"];
};

export async function createUserNotification(
  supabase: SupabaseClient<Database>,
  input: NotificationInput,
) {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user || user.id !== input.userId) {
    logSafeError("User notification authorization failed", authError);
    return;
  }

  try {
    const admin = getSupabaseAdminClient();
    const { error } = await admin.rpc("create_platform_notification", {
      p_user_id: input.userId,
      p_kind: input.kind,
      p_title: input.title,
      p_body: input.body || "",
      p_href: input.href || null,
      p_metadata: input.metadata || {},
    });
    if (error) logSafeError("User notification insert failed", error);
  } catch (error) {
    logSafeError("User notification insert failed", error);
  }
}
