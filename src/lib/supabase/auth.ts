import { getSupabaseServerClient } from "@/lib/supabase/server";
import { logSafeError } from "@/lib/supabase/diagnostics";

export type PlatformRole = "super_admin" | "admin" | "teacher";

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "ApiError";
  }
}

export async function requireUser() {
  const supabase = await getSupabaseServerClient();
  if (!supabase) throw new ApiError("Supabase URL және anon key конфигурацияланбаған.", 503);
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) {
    if (error.name === "AuthSessionMissingError" || error.status === 401) {
      throw new ApiError("Бұл әрекет үшін мұғалім аккаунтына кіріңіз.", 401);
    }
    logSafeError("Authenticated user lookup failed", error, {
      operation: "auth.getUser",
      httpStatus: 503,
    });
    throw new ApiError("Сессияны тексеру уақытша мүмкін болмады.", 503);
  }
  if (!user) throw new ApiError("Бұл әрекет үшін мұғалім аккаунтына кіріңіз.", 401);
  return user;
}

export const requireTeacher = requireUser;

export async function requireRole(allowedRoles: readonly PlatformRole[]) {
  const user = await requireUser();
  const supabase = await getSupabaseServerClient();
  if (!supabase) throw new ApiError("Supabase конфигурациясы бапталмаған.", 503);

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (error) {
    logSafeError("Profile role lookup failed", error);
    throw new ApiError("Пайдаланушы рөлін тексеру мүмкін болмады. Supabase миграциясын тексеріңіз.", 503);
  }
  if (!profile || !allowedRoles.includes(profile.role)) {
    throw new ApiError("Бұл бөлімге кіруге рұқсатыңыз жоқ.", 403);
  }
  return { user, role: profile.role };
}

export function errorResponse(error: unknown) {
  const headers: Record<string, string> = { "Cache-Control": "no-store", "X-Request-Id": crypto.randomUUID() };
  if (error instanceof ApiError) {
    if (error.status === 429) headers["Retry-After"] = "60";
    return Response.json({ error: error.message }, { status: error.status, headers });
  }
  logSafeError("API request failed", error);
  return Response.json({ error: "Сұрауды орындау кезінде сервер қатесі пайда болды." }, { status: 500, headers });
}
