import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { logSafeError } from "@/lib/supabase/diagnostics";

const userBuckets = ["user-avatars", "generated-images"] as const;
const pageSize = 1000;

export async function removeUserStorageFiles(
  supabase: SupabaseClient<Database>,
  userId: string,
) {
  const failedBuckets: string[] = [];

  for (const bucket of userBuckets) {
    const storage = supabase.storage.from(bucket);
    const paths: string[] = [];
    let offset = 0;
    let failed = false;

    while (true) {
      const { data, error } = await storage.list(userId, { limit: pageSize, offset });
      if (error) {
        logSafeError("User Storage cleanup listing failed", error, { operation: `bucket=${bucket}` });
        failedBuckets.push(bucket);
        failed = true;
        break;
      }

      for (const file of data || []) {
        if (
          file.name.length > 0 &&
          !file.name.includes("/") &&
          !file.name.includes("\\") &&
          file.id
        ) {
          paths.push(`${userId}/${file.name}`);
        }
      }
      if (!data || data.length < pageSize) break;
      offset += data.length;
    }

    if (failed || !paths.length) continue;

    for (let index = 0; index < paths.length; index += pageSize) {
      const { error } = await storage.remove(paths.slice(index, index + pageSize));
      if (error) {
        logSafeError("User Storage cleanup removal failed", error, { operation: `bucket=${bucket}` });
        failedBuckets.push(bucket);
        break;
      }
    }
  }

  return failedBuckets;
}
