import { z } from "zod";
import { ApiError, errorResponse, requireRole, requireUser } from "@/lib/supabase/auth";
import { logSafeError } from "@/lib/supabase/diagnostics";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";

const messageSchema = z.object({ body: z.string().trim().min(1).max(10000) });

export async function GET(_request: Request, context: RouteContext<"/api/support/conversations/[id]">) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    if (!z.uuid().safeParse(id).success) throw new ApiError("Қолдау сұрауының ID жарамсыз.", 400);
    const supabase = await getSupabaseServerClient();
    if (!supabase) throw new ApiError("Supabase конфигурациясы бапталмаған.", 503);

    const { data: conversation, error } = await supabase
      .from("support_conversations")
      .select("id, user_id, subject, status, created_at, updated_at")
      .eq("id", id)
      .maybeSingle();
    if (error) throw new ApiError("Қолдау сұрауын жүктеу мүмкін болмады.", 503);
    if (!conversation) throw new ApiError("Қолдау сұрауы табылмады.", 404);

    const { error: readError } = await supabase
      .from("support_messages")
      .update({ read_at: new Date().toISOString() })
      .eq("conversation_id", id)
      .neq("sender_id", user.id)
      .is("read_at", null);
    if (readError) throw new ApiError("Хабарламаны оқылды деп белгілеу мүмкін болмады.", 503);

    const { data: messages, error: messagesError } = await supabase
      .from("support_messages")
      .select("id, conversation_id, sender_id, body, read_at, created_at")
      .eq("conversation_id", id)
      .order("created_at", { ascending: true })
      .limit(500);
    if (messagesError) throw new ApiError("Хабарламалар тарихын жүктеу мүмкін болмады.", 503);

    return Response.json({ conversation, messages: messages || [] });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request, context: RouteContext<"/api/support/conversations/[id]">) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    if (!z.uuid().safeParse(id).success) throw new ApiError("Қолдау сұрауының ID жарамсыз.", 400);
    const parsed = messageSchema.safeParse(await request.json());
    if (!parsed.success) throw new ApiError(parsed.error.issues[0]?.message || "Хабарлама пішімі жарамсыз.", 400);
    const supabase = await getSupabaseServerClient();
    if (!supabase) throw new ApiError("Supabase конфигурациясы бапталмаған.", 503);

    const { data: conversation, error: conversationError } = await supabase
      .from("support_conversations")
      .select("id, user_id, subject, status")
      .eq("id", id)
      .maybeSingle();
    if (conversationError) throw new ApiError("Қолдау сұрауын тексеру мүмкін болмады.", 503);
    if (!conversation) throw new ApiError("Қолдау сұрауы табылмады.", 404);
    if (conversation.status !== "open") throw new ApiError("Бұл сұрау жабылған. Жаңа сұрау ашыңыз.", 409);

    const { data: message, error } = await supabase
      .from("support_messages")
      .insert({ conversation_id: id, sender_id: user.id, body: parsed.data.body })
      .select("id, conversation_id, sender_id, body, read_at, created_at")
      .single();
    if (error) {
      logSafeError("Support message insert failed", error);
      throw new ApiError("Хабарламаны жіберу мүмкін болмады.", 503);
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    const isAdminReply = profile?.role === "admin" || profile?.role === "super_admin";
    const notification = isAdminReply
      ? await supabase.rpc("create_platform_notification", {
          p_user_id: conversation.user_id,
          p_kind: "admin_reply",
          p_title: "Қолдау орталығынан жауап келді",
          p_body: conversation.subject,
          p_href: `/support?conversation=${id}`,
          p_metadata: { conversationId: id },
        })
      : await supabase.rpc("notify_platform_admins", {
          p_kind: "support_message",
          p_title: "Қолдау сұрауында жаңа хабарлама",
          p_body: conversation.subject,
          p_href: `/admin?tab=support&conversation=${id}`,
          p_metadata: { conversationId: id, senderId: user.id },
        });
    if (notification.error) logSafeError("Support message notification failed", notification.error);

    return Response.json({ message }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request, context: RouteContext<"/api/support/conversations/[id]">) {
  try {
    const { user } = await requireRole(["admin", "super_admin"]);
    const { id } = await context.params;
    if (!z.uuid().safeParse(id).success) throw new ApiError("Қолдау сұрауының ID жарамсыз.", 400);
    const parsed = z.object({ status: z.literal("closed") }).safeParse(await request.json());
    if (!parsed.success) throw new ApiError("Тек қолдау сұрауын жабуға болады.", 400);
    const supabase = await getSupabaseServerClient();
    if (!supabase) throw new ApiError("Supabase конфигурациясы бапталмаған.", 503);
    const { data, error } = await supabase
      .from("support_conversations")
      .update({ status: "closed" })
      .eq("id", id)
      .select("id, user_id, subject, status")
      .maybeSingle();
    if (error) throw new ApiError("Қолдау сұрауын жабу мүмкін болмады.", 503);
    if (!data) throw new ApiError("Қолдау сұрауы табылмады.", 404);

    const { error: notificationError } = await supabase.rpc("create_platform_notification", {
      p_user_id: data.user_id,
      p_kind: "support_closed",
      p_title: "Қолдау сұрауы жабылды",
      p_body: data.subject,
      p_href: `/support?conversation=${id}`,
      p_metadata: { conversationId: id },
    });
    if (notificationError) logSafeError("Support close notification failed", notificationError);
    try {
      const admin = getSupabaseAdminClient();
      const { error: activityError } = await admin.from("activity_logs").insert({
        actor_id: user.id,
        target_user_id: data.user_id,
        action: "support_conversation_closed",
        metadata: { conversationId: id },
      });
      if (activityError) logSafeError("Admin activity write failed", activityError);
    } catch (activityError) {
      logSafeError("Admin activity write failed", activityError);
    }
    return Response.json({ conversation: data });
  } catch (error) {
    return errorResponse(error);
  }
}
