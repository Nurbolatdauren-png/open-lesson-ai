import { z } from "zod";
import { ApiError, errorResponse, requireTeacher } from "@/lib/supabase/auth";
import { getSupabaseServerClient } from "@/lib/supabase/server";

const paramsSchema = z.uuid();
const titleSchema = z.object({ title: z.string().trim().min(1).max(80) });

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const user = await requireTeacher();
    const { id } = await params;
    if (!paramsSchema.safeParse(id).success) throw new ApiError("Диалог идентификаторы жарамсыз.", 400);
    const supabase = await getSupabaseServerClient();
    if (!supabase) throw new ApiError("Supabase конфигурациясы бапталмаған.", 503);

    const { data: conversation, error: conversationError } = await supabase
      .from("ai_conversations")
      .select("id, title, mode, created_at, updated_at")
      .eq("id", id)
      .eq("teacher_id", user.id)
      .maybeSingle();
    if (conversationError) throw new ApiError("Диалогты оқу мүмкін болмады.", 503);
    if (!conversation) throw new ApiError("Диалог табылмады.", 404);

    const { data: messages, error: messagesError } = await supabase
      .from("ai_messages")
      .select("id, role, content, status, created_at")
      .eq("conversation_id", id)
      .eq("teacher_id", user.id)
      .order("created_at", { ascending: true })
      .limit(200);
    if (messagesError) throw new ApiError("Хабарламаларды жүктеу мүмкін болмады.", 503);
    return Response.json({ conversation, messages });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const user = await requireTeacher();
    const { id } = await params;
    if (!paramsSchema.safeParse(id).success) throw new ApiError("Диалог идентификаторы жарамсыз.", 400);
    let raw: unknown;
    try {
      raw = await request.json();
    } catch {
      throw new ApiError("JSON сұрауын жіберіңіз.", 400);
    }
    const parsed = titleSchema.safeParse(raw);
    if (!parsed.success) throw new ApiError("Диалог атауын 1–80 таңба аралығында енгізіңіз.", 400);
    const supabase = await getSupabaseServerClient();
    if (!supabase) throw new ApiError("Supabase конфигурациясы бапталмаған.", 503);
    const { data, error } = await supabase
      .from("ai_conversations")
      .update({ title: parsed.data.title })
      .eq("id", id)
      .eq("teacher_id", user.id)
      .select("id, title, mode, created_at, updated_at")
      .maybeSingle();
    if (error) throw new ApiError("Диалог атауын сақтау мүмкін болмады.", 503);
    if (!data) throw new ApiError("Диалог табылмады.", 404);
    return Response.json({ conversation: data });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  try {
    const user = await requireTeacher();
    const { id } = await params;
    if (!paramsSchema.safeParse(id).success) throw new ApiError("Диалог идентификаторы жарамсыз.", 400);
    const supabase = await getSupabaseServerClient();
    if (!supabase) throw new ApiError("Supabase конфигурациясы бапталмаған.", 503);
    const { data, error } = await supabase
      .from("ai_conversations")
      .delete()
      .eq("id", id)
      .eq("teacher_id", user.id)
      .select("id")
      .maybeSingle();
    if (error) throw new ApiError("Диалогты жою мүмкін болмады.", 503);
    if (!data) throw new ApiError("Диалог табылмады.", 404);
    return Response.json({ deleted: true });
  } catch (error) {
    return errorResponse(error);
  }
}
