import { z } from "zod";
import { ApiError, errorResponse, requireUser } from "@/lib/supabase/auth";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { removeUserStorageFiles } from "@/lib/supabase/storage-cleanup";

const confirmationSchema = z.object({ confirmation: z.literal("DELETE") });

export async function DELETE(request: Request) {
  try {
    const user = await requireUser();
    let raw: unknown;
    try {
      raw = await request.json();
    } catch {
      throw new ApiError("Сұрау JSON пішімінде болуы керек.", 400);
    }
    const parsed = confirmationSchema.safeParse(raw);
    if (!parsed.success) throw new ApiError("Аккаунтты жоюды растау үшін DELETE сөзін енгізіңіз.", 400);

    const admin = getSupabaseAdminClient();
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) throw new ApiError("Аккаунтты жою мүмкін болмады. Сервер конфигурациясын тексеріңіз.", 503);

    const cleanupWarnings = await removeUserStorageFiles(admin, user.id);
    return Response.json({ deleted: true, cleanupWarnings });
  } catch (error) {
    return errorResponse(error);
  }
}
