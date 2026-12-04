import "server-only";
import { createHmac } from "node:crypto";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { ApiError } from "@/lib/supabase/auth";

export async function enforceRequestLimit(action: "quiz_join" | "quiz_answer" | "quiz_poll" | "material_extract", identity: string) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new ApiError("Сервер конфигурациясы толық емес.", 503);
  const digest = createHmac("sha256", key).update(`${action}:${identity}`).digest("hex");
  const limits = { quiz_join: 60, quiz_answer: 60, quiz_poll: 120, material_extract: 10 };
  const { data, error } = await getSupabaseAdminClient().rpc("consume_request_limit", { p_key: digest, p_limit: limits[action] });
  if (error) throw new ApiError("Сұрау шектеуін тексеру мүмкін болмады. Сервер баптауын тексеріңіз.", 503);
  if (!data) throw new ApiError("Сұрау лимитіне жеттіңіз. Бір минуттан кейін қайталаңыз.", 429);
}

export function publicRequestIdentity(request: Request) {
  // Vercel's trusted proxy supplies this header. Other deployments share a
  // conservative bucket until an explicitly trusted ingress is configured.
  return process.env.VERCEL ? request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim().slice(0, 100) || "unknown" : "local-ingress";
}
