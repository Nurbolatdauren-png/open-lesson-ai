import { getSupabaseServerClient } from "@/lib/supabase/server";
import { logSafeError } from "@/lib/supabase/diagnostics";

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "ApiError";
  }
}

export async function requireTeacher() {
  const supabase = await getSupabaseServerClient();
  if (!supabase) throw new ApiError("Supabase URL және anon key конфигурацияланбаған.", 503);
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) throw new ApiError("Бұл әрекет үшін мұғалім аккаунтына кіріңіз.", 401);
  return user;
}

export function errorResponse(error: unknown) {
  if (error instanceof ApiError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  logSafeError("API request failed", error);
  return Response.json({ error: "Сұрауды орындау кезінде сервер қатесі пайда болды." }, { status: 500 });
}
