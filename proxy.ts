import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/lib/supabase/database.types";

const publicPages = new Set([
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/auth/callback",
]);

function isPublicQuizApi(pathname: string) {
  return /^\/api\/quiz-sessions\/[A-F0-9]{10}\/(join|answer)$/i.test(pathname);
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (
    publicPages.has(pathname) ||
    pathname.startsWith("/join/") ||
    isPublicQuizApi(pathname)
  ) {
    return NextResponse.next();
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    if (pathname.startsWith("/api/")) {
      return Response.json(
        { error: "Supabase сервер конфигурациясы толық емес." },
        { status: 503 },
      );
    }
    return NextResponse.redirect(new URL("/login?reason=supabase", request.url));
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient<Database>(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) {
    if (pathname.startsWith("/api/")) {
      return Response.json(
        { error: "Пайдаланушы сессиясын тексеру уақытша мүмкін болмады." },
        { status: 503 },
      );
    }
    return NextResponse.redirect(new URL("/login?reason=auth", request.url));
  }

  if (!user) {
    if (pathname.startsWith("/api/")) {
      return Response.json({ error: "Бұл әрекет үшін аккаунтқа кіріңіз." }, { status: 401 });
    }
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
