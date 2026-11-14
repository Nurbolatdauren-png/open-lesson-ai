import type { SupabaseClient } from "@supabase/supabase-js";
import { ApiError } from "@/lib/supabase/auth";
import type { Database, Json } from "@/lib/supabase/database.types";

export async function startAiUsage(
  supabase: SupabaseClient<Database>,
  teacherId: string,
  model: string,
  operation: string,
  usageMetadata: Json,
) {
  const { data, error } = await supabase.rpc("start_ai_usage", {
    p_teacher_id: teacherId,
    p_provider: "google",
    p_model: model,
    p_operation: operation,
    p_usage_metadata: usageMetadata,
  });
  if (error?.message.includes("AI_RATE_LIMIT")) {
    throw new ApiError("Бір минуттағы AI сұрау лимитіне жеттіңіз. Сәлден соң қайталаңыз.", 429);
  }
  if (error) {
    throw new ApiError("AI сұрауын тіркеу мүмкін болмады. Supabase миграциясын орындаңыз.", 503);
  }
  if (!data) throw new ApiError("AI сұрауын тіркеу мүмкін болмады.", 503);
  return { id: data };
}
