import { z } from "zod";
import { ApiError, errorResponse, requireUser } from "@/lib/supabase/auth";
import { logSafeError, supabaseFailureMessage } from "@/lib/supabase/diagnostics";
import { getSupabaseServerClient } from "@/lib/supabase/server";

const preferencesSchema = z.object({
  new_messages: z.boolean(),
  admin_replies: z.boolean(),
  system: z.boolean(),
});

const educationTypeSchema = z.enum(["school", "college", "university"]);

const updateSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  avatarPath: z.string().max(300).nullable().optional(),
  locale: z.enum(["kk", "ru"]).optional(),
  theme: z.enum(["light", "dark"]).optional(),
  notificationPreferences: preferencesSchema.optional(),
  educationType: educationTypeSchema.optional(),
  educationYear: z.number().int().min(1).max(11).optional(),
}).superRefine((value, context) => {
  if ((value.educationType === undefined) !== (value.educationYear === undefined)) {
    context.addIssue({ code: "custom", path: ["educationYear"], message: "Білім түрі мен сынып/курс қатар берілуі керек." });
    return;
  }
  if (value.educationType && value.educationYear !== undefined) {
    const maximum = value.educationType === "school" ? 11 : 4;
    if (value.educationYear > maximum) {
      context.addIssue({
        code: "custom",
        path: ["educationYear"],
        message: value.educationType === "school" ? "Сынып 1–11 аралығында болуы керек." : "Курс 1–4 аралығында болуы керек.",
      });
    }
  }
}).refine((value) => Object.keys(value).length > 0, {
  message: "Өзгертетін профиль өрісін таңдаңыз.",
});

const profileColumns = "id, full_name, avatar_path, role, locale, theme, notification_preferences, created_at, last_activity_at";

function getEducationMetadata(metadata: Record<string, unknown> | undefined) {
  const type = educationTypeSchema.safeParse(metadata?.education_type);
  const year = metadata?.education_year;
  if (!type.success || typeof year !== "number" || !Number.isInteger(year)) {
    return { education_type: null, education_year: null };
  }
  const maximum = type.data === "school" ? 11 : 4;
  if (year < 1 || year > maximum) return { education_type: null, education_year: null };
  return { education_type: type.data, education_year: year };
}

async function parseRequestBody(request: Request) {
  try {
    return await request.json();
  } catch {
    throw new ApiError("Сұрау JSON пішімінде болуы керек.", 400);
  }
}

export async function GET() {
  try {
    const user = await requireUser();
    const supabase = await getSupabaseServerClient();
    if (!supabase) throw new ApiError("Supabase конфигурациясы бапталмаған.", 503);

    let { data: profile, error } = await supabase
      .from("profiles")
      .select(profileColumns)
      .eq("id", user.id)
      .maybeSingle();
    if (error) {
      logSafeError("Profile load query failed", error, {
        operation: "profiles.select own profile",
        httpStatus: 503,
      });
      throw new ApiError(
        supabaseFailureMessage(error, "Профильді жүктеу мүмкін болмады."),
        503,
      );
    }
    if (!profile) {
      const { error: ensureError } = await supabase.rpc("ensure_own_profile");
      if (ensureError) {
        logSafeError("Profile recovery RPC failed", ensureError, {
          operation: "ensure_own_profile",
          httpStatus: 503,
        });
        throw new ApiError(
          supabaseFailureMessage(ensureError, "Профильді қалпына келтіру мүмкін болмады."),
          503,
        );
      }

      const retry = await supabase
        .from("profiles")
        .select(profileColumns)
        .eq("id", user.id)
        .maybeSingle();
      profile = retry.data;
      error = retry.error;
      if (error) {
        logSafeError("Profile reload after recovery failed", error, {
          operation: "profiles.select after ensure_own_profile",
          httpStatus: 503,
        });
        throw new ApiError(
          supabaseFailureMessage(error, "Қалпына келтірілген профильді оқу мүмкін болмады."),
          503,
        );
      }
      if (!profile) {
        console.error("ensure_own_profile completed without a profile row", {
          operation: "profiles.select",
          httpStatus: 503,
          code: "PROFILE_NOT_FOUND",
        });
        throw new ApiError("Профиль жасалмады. Supabase миграцияларын тексеріңіз (PROFILE_NOT_FOUND).", 503);
      }
    }

    const { error: activityError } = await supabase.rpc("touch_profile_activity");
    if (activityError) {
      logSafeError("Profile activity timestamp update failed", activityError, {
        operation: "touch_profile_activity",
        httpStatus: 200,
      });
    }

    let avatarUrl: string | null = null;
    if (profile.avatar_path) {
      const { data, error: avatarError } = await supabase.storage
        .from("user-avatars")
        .createSignedUrl(profile.avatar_path, 3600);
      if (avatarError) {
        logSafeError("Profile avatar signed URL creation failed", avatarError, {
          operation: "user-avatars.createSignedUrl",
          httpStatus: 200,
        });
        return Response.json({
          profile: { ...profile, email: user.email ?? "", avatar_url: null },
          warning: supabaseFailureMessage(avatarError, "Аватар сілтемесін жасау мүмкін болмады."),
        });
      }
      avatarUrl = data.signedUrl;
    }

    return Response.json({
      profile: {
        ...profile,
        ...getEducationMetadata(user.user_metadata),
        email: user.email ?? "",
        avatar_url: avatarUrl,
      },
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
    const parsed = updateSchema.safeParse(await parseRequestBody(request));
    if (!parsed.success) throw new ApiError(parsed.error.issues[0]?.message || "Профиль мәліметтері жарамсыз.", 400);

    const updates: {
      full_name?: string;
      avatar_path?: string | null;
      locale?: "kk" | "ru";
      theme?: "light" | "dark";
      notification_preferences?: z.infer<typeof preferencesSchema>;
    } = {};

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

    if (parsed.data.educationType !== undefined && parsed.data.educationYear !== undefined) {
      const { error: metadataError } = await supabase.auth.updateUser({
        data: {
          ...user.user_metadata,
          education_type: parsed.data.educationType,
          education_year: parsed.data.educationYear,
        },
      });
      if (metadataError) {
        logSafeError("Profile education metadata update failed", metadataError, {
          operation: "auth.updateUser education metadata",
          httpStatus: 503,
        });
        throw new ApiError("Білім деңгейін сақтау мүмкін болмады.", 503);
      }
    }

    const profileQuery = Object.keys(updates).length
      ? supabase.from("profiles").update(updates).eq("id", user.id).select(profileColumns).maybeSingle()
      : supabase.from("profiles").select(profileColumns).eq("id", user.id).maybeSingle();
    const { data, error } = await profileQuery;
    if (error) {
      logSafeError("Profile update query failed", error, {
        operation: "profiles.update own profile",
        httpStatus: 503,
      });
      throw new ApiError(
        supabaseFailureMessage(error, "Профильді сақтау мүмкін болмады."),
        503,
      );
    }
    if (!data) throw new ApiError("Профиль жазбасы табылмады (PROFILE_NOT_FOUND).", 404);

    return Response.json({
      profile: {
        ...data,
        ...getEducationMetadata({
          ...user.user_metadata,
          ...(parsed.data.educationType !== undefined && parsed.data.educationYear !== undefined
            ? {
                education_type: parsed.data.educationType,
                education_year: parsed.data.educationYear,
              }
            : {}),
        }),
        email: user.email ?? "",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
