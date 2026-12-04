import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { ApiError } from "@/lib/supabase/auth";
import type { Database, Json } from "@/lib/supabase/database.types";
import { logSafeError, supabaseFailureMessage } from "@/lib/supabase/diagnostics";

export async function startAiUsage(
  supabase: SupabaseClient<Database>,
  teacherId: string,
  model: string,
  operation: string,
  usageMetadata: Json,
) {
  // The caller authenticates the teacher; usage accounting never uses browser grants.
  void supabase;
  const { data, error } = await getAiUsageClient().rpc("start_ai_usage", {
    p_teacher_id: teacherId,
    p_provider: "lareper",
    p_model: model,
    p_operation: operation,
    p_usage_metadata: usageMetadata,
  });
  if (error?.message.includes("AI_RATE_LIMIT")) {
    throw new ApiError("Бір минуттағы AI сұрау лимитіне жеттіңіз. Сәлден соң қайталаңыз.", 429);
  }
  if (error) {
    logSafeError("Supabase start_ai_usage RPC failed", error);
    throw new ApiError(
      supabaseFailureMessage(error, "AI сұрауын тіркеу мүмкін болмады."),
      503,
    );
  }
  if (!data) {
    logSafeError("Supabase start_ai_usage RPC returned no usage id", new Error("RPC returned null data."));
    throw new ApiError("AI сұрауын тіркеу мүмкін болмады: Supabase RPC сұрау идентификаторын қайтармады.", 503);
  }
  return { id: data };
}

export function getAiUsageClient() {
  try {
    return getSupabaseAdminClient();
  } catch {
    throw new ApiError("AI есебін жүргізу үшін сервер конфигурациясы толық емес.", 503);
  }
}
