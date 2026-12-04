import { z } from "zod";
import { ApiError, errorResponse, requireUser } from "@/lib/supabase/auth";
import { logSafeError } from "@/lib/supabase/diagnostics";
import { getSupabaseServerClient } from "@/lib/supabase/server";

const createSchema = z.object({
  subject: z.string().trim().min(1).max(160),
  body: z.string().trim().min(1).max(10000),
});

export async function GET() {
  try {
    const user = await requireUser();
    const supabase = await getSupabaseServerClient();
    if (!supabase) throw new ApiError("Supabase конфигурациясы бапталмаған.", 503);
    const { data: profile, error: roleError } = await supabase
      .from("profiles")
      .select("role, full_name")
      .eq("id", user.id)
      .maybeSingle();
    if (roleError || !profile) throw new ApiError("Пайдаланушы рөлін тексеру мүмкін болмады.", 503);

    const { data: conversations, error } = await supabase
      .from("support_conversations")
      .select("id, user_id, subject, status, created_at, updated_at")
      .order("updated_at", { ascending: false })
      .limit(100);
    if (error) throw new ApiError("Қолдау хабарламаларын жүктеу мүмкін болмады. Supabase migration/RLS баптауын тексеріңіз.", 503);
    const rows = conversations || [];
    if (!rows.length) return Response.json({ conversations: [] });

    const ids = rows.map((conversation) => conversation.id);
    const { data: messages, error: messagesError } = await supabase
      .from("support_messages")
      .select("id, conversation_id, sender_id, body, read_at, created_at")
      .in("conversation_id", ids)
      .order("created_at", { ascending: false });
    if (messagesError) throw new ApiError("Хабарламалар тізімін жүктеу мүмкін болмады.", 503);

    const profileIds = profile.role === "admin" || profile.role === "super_admin"
      ? [...new Set(rows.map((conversation) => conversation.user_id))]
      : [];
    const names = new Map<string, string>();
    if (profileIds.length) {
      const { data: userProfiles, error: namesError } = await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", profileIds);
      if (namesError) throw new ApiError("Қолданушы профильдерін жүктеу мүмкін болмады.", 503);
      for (const item of userProfiles || []) names.set(item.id, item.full_name);
    }

    const latestMessage = new Map<string, (typeof messages)[number]>();
    for (const message of messages || []) {
      if (!latestMessage.has(message.conversation_id)) latestMessage.set(message.conversation_id, message);
    }
    return Response.json({
      conversations: rows.map((conversation) => ({
        ...conversation,
        user_name: names.get(conversation.user_id) || (conversation.user_id === user.id ? profile.full_name : "Мұғалім"),
        latest_message: latestMessage.get(conversation.id) || null,
        unread_count: (messages || []).filter((message) =>
          message.conversation_id === conversation.id &&
          message.sender_id !== user.id &&
          message.read_at === null
        ).length,
      })),
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const supabase = await getSupabaseServerClient();
    if (!supabase) throw new ApiError("Supabase конфигурациясы бапталмаған.", 503);
    const parsed = createSchema.safeParse(await request.json());
    if (!parsed.success) throw new ApiError(parsed.error.issues[0]?.message || "Хабарлама пішімі жарамсыз.", 400);

    const { data: conversationId, error } = await supabase.rpc("create_support_conversation", {
      p_subject: parsed.data.subject,
      p_body: parsed.data.body,
    });
    if (error || !conversationId) {
      logSafeError("Support conversation creation failed", error);
      throw new ApiError("Қолдау сұрауын сақтау мүмкін болмады. Supabase migration/RLS баптауын тексеріңіз.", 503);
    }
    const { data: initialMessage, error: messageLookupError } = await supabase
      .from("support_messages")
      .select("id")
      .eq("conversation_id", conversationId)
      .eq("sender_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (messageLookupError) {
      logSafeError("Initial support message lookup failed", messageLookupError);
    } else if (initialMessage) {
      const { error: notificationError } = await supabase.rpc("notify_support_admins", {
        p_conversation_id: conversationId,
        p_message_id: initialMessage.id,
      });
      if (notificationError) logSafeError("Admin support notification failed", notificationError);
    }

    return Response.json({ conversationId }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
