import { isOpenRouterConfigured } from "@/lib/ai/openrouter";

export async function GET() {
  return Response.json({
    openRouterConfigured: isOpenRouterConfigured(),
    supabaseConfigured: Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
        (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    ),
  });
}
