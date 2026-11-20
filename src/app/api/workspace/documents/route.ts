import { z } from "zod";
import type { Json } from "@/lib/supabase/database.types";
import { ApiError, errorResponse, requireUser } from "@/lib/supabase/auth";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { createUserNotification } from "@/lib/supabase/notifications";
import { logSafeError, supabaseFailureMessage } from "@/lib/supabase/diagnostics";

const projectSchema = z.object({
  id: z.uuid(),
  title: z.string().trim().min(1).max(200),
  subject: z.string().max(120),
  type: z.enum(["ҚМЖ", "Ашық сабақ", "Презентация", "Тапсырма", "Тест", "Сұрақтар"]),
  createdAt: z.string().datetime(),
  form: z.record(z.string(), z.string()),
  sections: z.array(z.object({
    title: z.string().max(200),
    content: z.string().max(50_000),
  })).max(100),
  document: z.unknown().optional(),
});

export async function GET() {
  try {
    const user = await requireUser();
    const supabase = await getSupabaseServerClient();
    if (!supabase) throw new ApiError("Supabase конфигурациясы бапталмаған.", 503);

    const { data, error } = await supabase
      .from("user_documents")
      .select("id, title, document_type, subject, content, is_favorite, created_at, updated_at")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(500);
    if (error) {
      logSafeError("Supabase user_documents select failed", error, {
        operation: "user_documents.select",
        httpStatus: 503,
      });
      throw new ApiError(
        supabaseFailureMessage(error, "Құжаттарды жүктеу мүмкін болмады. Supabase migration/RLS баптауын тексеріңіз."),
        503,
      );
    }
    return Response.json({ documents: data });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(request: Request) {
  try {
    const user = await requireUser();
    const supabase = await getSupabaseServerClient();
    if (!supabase) throw new ApiError("Supabase конфигурациясы бапталмаған.", 503);
    const parsed = projectSchema.safeParse(await request.json());
    if (!parsed.success) throw new ApiError(parsed.error.issues[0]?.message || "Құжат пішімі жарамсыз.", 400);
    const project = parsed.data;
    const { data: existing, error: existingError } = await supabase
      .from("user_documents")
      .select("id")
      .eq("id", project.id)
      .eq("user_id", user.id)
      .maybeSingle();
    if (existingError) throw new ApiError("Құжат күйін тексеру мүмкін болмады.", 503);
    const content = {
      form: project.form,
      sections: project.sections,
      document: project.document ?? null,
    } as Json;

    const { data, error } = await supabase
      .from("user_documents")
      .upsert({
        id: project.id,
        user_id: user.id,
        title: project.title,
        document_type: project.type,
        subject: project.subject,
        content,
        updated_at: new Date().toISOString(),
      }, { onConflict: "id" })
      .select("id, title, document_type, subject, content, is_favorite, created_at, updated_at")
      .single();
    if (error) throw new ApiError("Құжат Supabase-та сақталмады. RLS migration және желіні тексеріңіз.", 503);
    if (!existing) {
      await createUserNotification(supabase, {
        userId: user.id,
        kind: "document_created",
        title: "Жаңа оқу материалы сақталды",
        body: project.title,
        href: "/workspace",
      });
    }
    return Response.json({ document: data });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireUser();
    const supabase = await getSupabaseServerClient();
    if (!supabase) throw new ApiError("Supabase конфигурациясы бапталмаған.", 503);
    const parsed = z.object({
      id: z.uuid(),
      isFavorite: z.boolean(),
    }).safeParse(await request.json());
    if (!parsed.success) throw new ApiError("Құжат параметрлері жарамсыз.", 400);

    const { data, error } = await supabase
      .from("user_documents")
      .update({ is_favorite: parsed.data.isFavorite, updated_at: new Date().toISOString() })
      .eq("id", parsed.data.id)
      .eq("user_id", user.id)
      .select("id, is_favorite")
      .maybeSingle();
    if (error) throw new ApiError("Таңдаулы күйін сақтау мүмкін болмады.", 503);
    if (!data) throw new ApiError("Құжат табылмады.", 404);
    return Response.json({ document: data });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await requireUser();
    const supabase = await getSupabaseServerClient();
    if (!supabase) throw new ApiError("Supabase конфигурациясы бапталмаған.", 503);
    const parsed = z.object({ id: z.uuid() }).safeParse(await request.json());
    if (!parsed.success) throw new ApiError("Құжат ID жарамсыз.", 400);

    const { data, error } = await supabase
      .from("user_documents")
      .delete()
      .eq("id", parsed.data.id)
      .eq("user_id", user.id)
      .select("id")
      .maybeSingle();
    if (error) throw new ApiError("Құжатты жою мүмкін болмады.", 503);
    if (!data) throw new ApiError("Құжат табылмады.", 404);
    return Response.json({ deleted: true });
  } catch (error) {
    return errorResponse(error);
  }
}
