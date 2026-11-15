import { z } from "zod";
import { ApiError, errorResponse, requireUser } from "@/lib/supabase/auth";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

const confirmationSchema = z.object({ confirmation: z.literal("DELETE") });

async function removeUserFiles(
  admin: ReturnType<typeof getSupabaseAdminClient>,
  bucket: "user-avatars" | "generated-images",
  userId: string,
) {
  const storage = admin.storage.from(bucket);
  let offset = 0;
  while (true) {
    const { data, error } = await storage.list(userId, { limit: 1000, offset });
    if (error) throw new ApiError(`Аккаунт файлдарын ${bucket} қоймасынан тазарту мүмкін болмады.`, 503);
    const paths = (data || [])
      .filter((file) => file.name.length > 0 && !file.name.includes("/") && !file.name.includes("\\"))
      .map((file) => `${userId}/${file.name}`);
    if (paths.length) {
      const { error: removeError } = await storage.remove(paths);
      if (removeError) throw new ApiError(`Аккаунт файлдарын ${bucket} қоймасынан жою мүмкін болмады.`, 503);
    }
    if (!data || data.length < 1000) break;
    offset += 1000;
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await requireUser();
    const parsed = confirmationSchema.safeParse(await request.json());
    if (!parsed.success) throw new ApiError("Аккаунтты жоюды растау үшін DELETE сөзін енгізіңіз.", 400);

    const admin = getSupabaseAdminClient();
    await removeUserFiles(admin, "user-avatars", user.id);
    await removeUserFiles(admin, "generated-images", user.id);
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) throw new ApiError("Аккаунтты жою мүмкін болмады. Сервер конфигурациясын тексеріңіз.", 503);

    return Response.json({ deleted: true });
  } catch (error) {
    return errorResponse(error);
  }
}
