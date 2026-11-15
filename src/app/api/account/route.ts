import { z } from "zod";
import { ApiError, errorResponse, requireUser } from "@/lib/supabase/auth";
import { getSupabaseServerClient } from "@/lib/supabase/server";

const preferencesSchema = z.object({
  new_messages: z.boolean(),
  admin_replies: z.boolean(),
  system: z.boolean(),
});

const updateSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  avatarPath: z.string().max(300).nullable().optional(),
  locale: z.enum(["kk", "ru"]).optional(),
  theme: z.enum(["light", "dark"]).optional(),
  notificationPreferences: preferencesSchema.optional(),
}).refine((value) => Object.keys(value).length > 0, {
  message: "Өзгертетін профиль өрісін таңдаңыз.",
});

export async function GET() {
  try {
    const user = await requireUser();
    const supabase = await getSupabaseServerClient();
    if (!supabase) throw new ApiError("Supabase конфигурациясы бапталмаған.", 503);

    const now = new Date().toISOString();
    const { data: profile, error } = await supabase
      .from("profiles")
      .update({ last_activity_at: now })
      .eq("id", user.id)
      .select("id, full_name, avatar_path, role, locale, theme, notification_preferences, created_at, last_activity_at")
      .maybeSingle();
    if (error) throw new ApiError("Профильді жүктеу мүмкін болмады. Supabase миграциясын тексеріңіз.", 503);
    if (!profile) throw new ApiError("Пайдаланушы профилі табылмады. Supabase миграциясын орындаңыз.", 503);

    let avatarUrl: string | null = null;
    if (profile.avatar_path) {
      const { data, error: avatarError } = await supabase.storage
        .from("user-avatars")
        .createSignedUrl(profile.avatar_path, 3600);
      if (avatarError) {
        return Response.json({
          profile: { ...profile, email: user.email ?? "", avatar_url: null },
          warning: "Аватар сілтемесін жасау мүмкін болмады. Storage migration саясатын тексеріңіз.",
        });
      }
      avatarUrl = data.signedUrl;
    }

    return Response.json({
      profile: { ...profile, email: user.email ?? "", avatar_url: avatarUrl },
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireUser();
    const supabase = await getSupabaseServerClient();
    if (!supabase) throw new ApiError("Supabase конфигурациясы бапталмаған.", 503);
    const parsed = updateSchema.safeParse(await request.json());
    if (!parsed.success) throw new ApiError(parsed.error.issues[0]?.message || "Профиль мәліметтері жарамсыз.", 400);

    const updates: {
      full_name?: string;
      avatar_path?: string | null;
      locale?: "kk" | "ru";
      theme?: "light" | "dark";
      notification_preferences?: z.infer<typeof preferencesSchema>;
      updated_at: string;
    } = { updated_at: new Date().toISOString() };

    if (parsed.data.fullName !== undefined) updates.full_name = parsed.data.fullName;
    if (parsed.data.avatarPath !== undefined) {
      if (parsed.data.avatarPath && !parsed.data.avatarPath.startsWith(`${user.id}/`)) {
        throw new ApiError("Тек өз аватарыңызды ғана байланыстыруға болады.", 403);
      }
      updates.avatar_path = parsed.data.avatarPath;
    }
    if (parsed.data.locale !== undefined) updates.locale = parsed.data.locale;
    if (parsed.data.theme !== undefined) updates.theme = parsed.data.theme;
    if (parsed.data.notificationPreferences !== undefined) {
      updates.notification_preferences = parsed.data.notificationPreferences;
    }

    const { data, error } = await supabase
      .from("profiles")
      .update(updates)
      .eq("id", user.id)
      .select("id, full_name, avatar_path, role, locale, theme, notification_preferences, created_at, last_activity_at")
      .single();
    if (error) throw new ApiError("Профильді сақтау мүмкін болмады. Supabase миграциясын және RLS саясатын тексеріңіз.", 503);

    return Response.json({
      profile: { ...data, email: user.email ?? "" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
