import { z } from "zod";
import type { Json } from "@/lib/supabase/database.types";
import { ApiError, errorResponse, requireUser } from "@/lib/supabase/auth";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { createUserNotification } from "@/lib/supabase/notifications";
import { gameDocumentSchema } from "@/lib/games";

const projectSchema = z.object({
  id: z.uuid(),
  title: z.string().trim().min(1).max(500),
  subject: z.string().max(120),
  type: z.enum(["ҚМЖ", "Ашық сабақ", "Презентация", "Тапсырма", "Тест", "Сұрақтар", "Ойын"]),
  createdAt: z.iso.datetime({offset: true}),
  updatedAt: z.iso.datetime({offset: true}).optional(),
  form: z.record(z.string(), z.string()),
  sections: z.array(z.object({
    title: z.string().max(200),
    content: z.string().max(50_000),
  })).max(100),
  document: z.unknown().optional(),
});

async function readBody(request: Request): Promise<unknown> {
  try { return await request.json(); }
  catch { throw new ApiError("Сұрау JSON пішімінде болуы керек. / Запрос должен содержать JSON.", 400); }
}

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
    if (error) throw new ApiError("Құжаттарды жүктеу мүмкін болмады. Supabase migration/RLS баптауын тексеріңіз.", 503);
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
    const parsed = projectSchema.safeParse(await readBody(request));
    if (!parsed.success) throw new ApiError(parsed.error.issues[0]?.message || "Құжат пішімі жарамсыз.", 400);
    const project = parsed.data;
    if (project.type === "Ойын") {
      const game = gameDocumentSchema.safeParse(project.document);
      if (!game.success) throw new ApiError(game.error.issues[0]?.message || "Ойын пішімі жарамсыз.", 400);
      project.document = game.data;
    }
    const { data: existing, error: existingError } = await supabase
      .from("user_documents")
      .select("id, updated_at")
      .eq("id", project.id)
      .eq("user_id", user.id)
      .maybeSingle();
    if (existingError) throw new ApiError("Құжат күйін тексеру мүмкін болмады.", 503);
    const conflict = "Құжат басқа қойындыда өзгерген. Осы нұсқаны бөлек көшірме ретінде сақтаңыз немесе соңғы нұсқаны қайта ашыңыз. / Документ изменён в другой вкладке. Сохраните свою копию или откройте последнюю версию.";
    if (existing && !project.updatedAt) throw new ApiError(conflict, 409);
    if (!existing && project.updatedAt) throw new ApiError("Құжат жойылған немесе қолжетімсіз. Көшірме ретінде сақтаңыз. / Документ удалён или недоступен. Сохраните копию.", 409);
    const content = {
      form: project.form,
      sections: project.sections,
      document: project.document ?? null,
    } as Json;

    const payload = {
        id: project.id,
        user_id: user.id,
        title: project.title,
        document_type: project.type,
        subject: project.subject,
        content,
        updated_at: new Date(Math.max(Date.now(), existing ? Date.parse(existing.updated_at) + 1 : 0)).toISOString(),
      };
    const mutation = existing
      ? supabase.from("user_documents").update(payload).eq("id",project.id).eq("user_id",user.id).eq("updated_at",project.updatedAt!)
      : supabase.from("user_documents").insert(payload);
    const { data, error } = await mutation
      .select("id, title, document_type, subject, content, is_favorite, created_at, updated_at")
      .maybeSingle();
    if (error?.code === "23505" || (!error && !data)) throw new ApiError(conflict, 409);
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
    }).safeParse(await readBody(request));
    if (!parsed.success) throw new ApiError("Құжат параметрлері жарамсыз.", 400);

    const { data, error } = await supabase
      .from("user_documents")
      .update({ is_favorite: parsed.data.isFavorite })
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
    const parsed = z.object({ id: z.uuid() }).safeParse(await readBody(request));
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
