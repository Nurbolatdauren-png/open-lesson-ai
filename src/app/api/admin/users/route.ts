import { z } from "zod";
import { ApiError, errorResponse, requireRole } from "@/lib/supabase/auth";
import { logSafeError } from "@/lib/supabase/diagnostics";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { removeUserStorageFiles } from "@/lib/supabase/storage-cleanup";

const changeSchema = z.object({
  userId: z.uuid(),
  action: z.enum(["block", "unblock", "set_role"]),
  role: z.enum(["super_admin", "admin", "teacher"]).optional(),
}).refine((value) => value.action !== "set_role" || value.role, {
  message: "Рөлді таңдаңыз.",
});

const deleteSchema = z.object({
  userId: z.uuid(),
  confirmation: z.literal("DELETE"),
});

async function getTarget(admin: ReturnType<typeof getSupabaseAdminClient>, userId: string) {
  const [{ data: authData, error: authError }, { data: profile, error: profileError }] = await Promise.all([
    admin.auth.admin.getUserById(userId),
    admin.from("profiles").select("id, full_name, role").eq("id", userId).maybeSingle(),
  ]);
  if (authError || !authData.user) throw new ApiError("Пайдаланушы табылмады.", 404);
  if (profileError || !profile) throw new ApiError("Пайдаланушы профилі табылмады.", 404);
  return { authUser: authData.user, profile };
}

async function logAdminAction(
  admin: ReturnType<typeof getSupabaseAdminClient>,
  actorId: string,
  targetId: string | null,
  action: string,
  metadata: Record<string, string>,
) {
  const { error } = await admin.from("activity_logs").insert({
    actor_id: actorId,
    target_user_id: targetId,
    action,
    metadata,
  });
  if (error) logSafeError("Admin activity write failed", error);
}

async function readJson(request: Request) {
  try {
    return await request.json();
  } catch {
    throw new ApiError("Сұрау JSON пішімінде болуы керек.", 400);
  }
}

export async function GET(request: Request) {
  try {
    const { role: actorRole } = await requireRole(["admin", "super_admin"]);
    const params = new URL(request.url).searchParams;
    const query = (params.get("q") || "").trim().toLocaleLowerCase("en-US");
    const parsedPage = z.coerce.number().int().min(1).max(1000).safeParse(params.get("page") || "1");
    if (!parsedPage.success) throw new ApiError("Бет нөмірі жарамсыз.", 400);
    const admin = getSupabaseAdminClient();
    const { data, error } = await admin.auth.admin.listUsers({ page: parsedPage.data, perPage: 100 });
    if (error) throw new ApiError("Пайдаланушылар тізімін жүктеу мүмкін болмады.", 503);

    const profilesResult = await admin.from("profiles")
      .select("id, full_name, role, created_at, last_activity_at")
      .in("id", data.users.map((user) => user.id));
    if (profilesResult.error) throw new ApiError("Профильдер тізімін жүктеу мүмкін болмады. Migration-ды тексеріңіз.", 503);
    const profileById = new Map((profilesResult.data || []).map((profile) => [profile.id, profile]));
    const users = data.users.map((user) => {
      const profile = profileById.get(user.id);
      return {
        id: user.id,
        email: user.email || "",
        fullName: profile?.full_name || "",
        role: profile?.role || "teacher",
        registeredAt: profile?.created_at || user.created_at,
        lastActivityAt: profile?.last_activity_at || user.last_sign_in_at || null,
        emailConfirmed: Boolean(user.email_confirmed_at),
        blocked: Boolean(user.banned_until && new Date(user.banned_until).getTime() > Date.now()),
      };
    }).filter((user) => !query || `${user.email} ${user.fullName}`.toLocaleLowerCase("en-US").includes(query));

    return Response.json({
      users,
      page: parsedPage.data,
      hasMore: data.users.length === 100,
      actorRole,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const { user: actor, role: actorRole } = await requireRole(["admin", "super_admin"]);
    const parsed = changeSchema.safeParse(await readJson(request));
    if (!parsed.success) throw new ApiError(parsed.error.issues[0]?.message || "Әкімші әрекеті жарамсыз.", 400);
    const { userId, action, role } = parsed.data;
    if (action === "set_role" && actorRole === "admin" && role === "super_admin") {
      throw new ApiError("Қарапайым әкімші super_admin рөлін тағайындай алмайды.", 403);
    }

    const admin = getSupabaseAdminClient();
    const target = await getTarget(admin, userId);
    if (target.authUser.email?.toLowerCase() === "nurbolatdauren12@gmail.com") {
      throw new ApiError("Платформа иесінің аккаунтын бұл панельден өзгертуге болмайды.", 403);
    }
    if (target.profile.role === "super_admin") {
      throw new ApiError("Super Admin аккаунтын бұл панельден басқаруға болмайды.", 403);
    }

    if (action === "set_role" && role) {
      const { error } = await admin.from("profiles").update({ role }).eq("id", userId);
      if (error) throw new ApiError("Пайдаланушы рөлін жаңарту мүмкін болмады.", 503);
      await logAdminAction(admin, actor.id, userId, "user_role_changed", { role });
    } else {
      const { error } = await admin.auth.admin.updateUserById(userId, {
        ban_duration: action === "block" ? "876000h" : "none",
      });
      if (error) throw new ApiError("Аккаунт күйін өзгерту мүмкін болмады.", 503);
      await logAdminAction(admin, actor.id, userId, action === "block" ? "user_blocked" : "user_unblocked", {});
    }

    return Response.json({ updated: true });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const { user: actor } = await requireRole(["admin", "super_admin"]);
    const parsed = deleteSchema.safeParse(await readJson(request));
    if (!parsed.success) throw new ApiError("Пайдаланушыны жою үшін DELETE растауы қажет.", 400);
    const admin = getSupabaseAdminClient();
    const target = await getTarget(admin, parsed.data.userId);
    if (target.authUser.email?.toLowerCase() === "nurbolatdauren12@gmail.com" || target.profile.role === "super_admin") {
      throw new ApiError("Super Admin аккаунтын жоюға болмайды.", 403);
    }
    const { error } = await admin.auth.admin.deleteUser(parsed.data.userId);
    if (error) throw new ApiError("Аккаунтты жою мүмкін болмады.", 503);
    const cleanupWarnings = await removeUserStorageFiles(admin, parsed.data.userId);
    await logAdminAction(admin, actor.id, null, "user_deleted", { deletedUserId: parsed.data.userId });
    return Response.json({ deleted: true, cleanupWarnings });
  } catch (error) {
    return errorResponse(error);
  }
}
