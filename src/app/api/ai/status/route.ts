export async function GET() {
  return Response.json({
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    supabaseConfigured: Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
        (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    ),
  });
}
