import { z } from "zod";
import type { Json } from "@/lib/supabase/database.types";
import { ApiError, errorResponse, requireRole } from "@/lib/supabase/auth";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { BRAND_NAME } from "@/config/brand";

const settingsSchema = z.object({
  siteName: z.string().trim().min(2).max(80),
  platformInfo: z.string().trim().max(1000),
});

export async function GET() {
  try {
    const { role } = await requireRole(["admin", "super_admin"]);
    const supabase = await getSupabaseServerClient();
    if (!supabase) throw new ApiError("Supabase конфигурациясы бапталмаған.", 503);
    const { data, error } = await supabase
      .from("platform_settings")
      .select("value, updated_at")
      .eq("key", "platform")
      .maybeSingle();
    if (error) throw new ApiError("Платформа параметрлерін жүктеу мүмкін болмады.", 503);
    const value = data?.value;
    const settings = value && typeof value === "object" && !Array.isArray(value)
      ? {
          siteName: "siteName" in value && typeof value.siteName === "string" ? value.siteName : BRAND_NAME,
          platformInfo: "platformInfo" in value && typeof value.platformInfo === "string" ? value.platformInfo : "Қазақстан мұғалімдеріне арналған AI білім беру платформасы.",
        }
      : { siteName: BRAND_NAME, platformInfo: "Қазақстан мұғалімдеріне арналған AI білім беру платформасы." };
    return Response.json({ settings, updatedAt: data?.updated_at || null, role });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const { user } = await requireRole(["super_admin"]);
    const supabase = await getSupabaseServerClient();
    if (!supabase) throw new ApiError("Supabase конфигурациясы бапталмаған.", 503);
    const parsed = settingsSchema.safeParse(await request.json());
    if (!parsed.success) throw new ApiError(parsed.error.issues[0]?.message || "Параметрлер жарамсыз.", 400);
    const value = {
      siteName: parsed.data.siteName,
      platformInfo: parsed.data.platformInfo,
    } as Json;
    const { data, error } = await supabase
      .from("platform_settings")
      .upsert({
        key: "platform",
        value,
        updated_by: user.id,
        updated_at: new Date().toISOString(),
      }, { onConflict: "key" })
      .select("value, updated_at")
      .single();
    if (error) throw new ApiError("Платформа параметрлерін сақтау мүмкін болмады.", 503);
    return Response.json({ settings: data.value, updatedAt: data.updated_at });
  } catch (error) {
    return errorResponse(error);
  }
}
