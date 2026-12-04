import "server-only";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import type { PublicQuizQuestion } from "@/lib/realtime-quiz";

export async function broadcastSessionUpdate(
  code: string,
  payload: { status: "waiting" | "active" | "closed"; question: PublicQuizQuestion | null; participantCount?: number },
) {
  const supabase = getSupabaseAdminClient();
  const channel = supabase.channel(`quiz:${code}`, { config: { broadcast: { self: false } } });
  try {
    const result = await channel.send({ type: "broadcast", event: "session_update", payload });
    if (result !== "ok") throw new Error("Realtime арнасына жаңарту жіберілмеді.");
  } finally {
    await supabase.removeChannel(channel);
  }
}
