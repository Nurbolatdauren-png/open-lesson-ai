import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/lib/supabase/database.types";
import { logSafeError } from "@/lib/supabase/diagnostics";

const publicPages = new Set([
  "/",
  "/support-project",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/auth/callback",
  "/robots.txt",
  "/sitemap.xml",
  "/manifest.webmanifest",
  "/api/health",
]);

function isPublicQuizApi(pathname: string) {
  return /^\/api\/quiz-sessions\/[A-F0-9]{10}\/(join|answer)$/i.test(pathname);
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (
    publicPages.has(pathname) ||
    pathname.startsWith("/join/") || pathname === "/games" || pathname.startsWith("/games/") || pathname === "/arena" ||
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

  let authResult: Awaited<ReturnType<typeof supabase.auth.getUser>>;
  try {
    authResult = await supabase.auth.getUser();
  } catch (requestError) {
    logSafeError("Proxy session validation failed", requestError, {
      operation: "proxy.auth.getUser",
      httpStatus: 503,
    });
    if (pathname.startsWith("/api/")) {
      return Response.json(
        { error: "Пайдаланушы сессиясын тексеру уақытша мүмкін болмады." },
        { status: 503 },
      );
    }
    return NextResponse.redirect(new URL("/login?reason=auth", request.url));
  }

  const { data: { user }, error } = authResult;
  const missingSession = error?.name === "AuthSessionMissingError";
  if (error && !missingSession) {
    logSafeError("Proxy session validation failed", error, {
      operation: "proxy.auth.getUser",
      httpStatus: 503,
    });
    if (pathname.startsWith("/api/")) {
      return Response.json(
        { error: "Пайдаланушы сессиясын тексеру уақытша мүмкін болмады." },
        { status: 503 },
      );
    }
    return NextResponse.redirect(new URL("/login?reason=auth", request.url));
  }

  if (!user || missingSession) {
    if (pathname.startsWith("/api/")) {
      return Response.json({ error: "Бұл әрекет үшін аккаунтқа кіріңіз." }, { status: 401 });
    }
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
