import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

const guestCookieMaxAge = 60 * 60 * 24 * 7;

function getSigningKey() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("Supabase сервер конфигурациясы толық емес.");
  return key;
}

function signature(code: string, participantId: string) {
  return createHmac("sha256", getSigningKey())
    .update(`${code.toUpperCase()}.${participantId}`)
    .digest("base64url");
}

export function quizGuestCookieName(code: string) {
  return `olai_quiz_${code.toUpperCase()}`;
}

export function createQuizGuestCookie(code: string, participantId: string) {
  const name = quizGuestCookieName(code);
  const value = `${participantId}.${signature(code, participantId)}`;
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${name}=${value}; Path=/api/quiz-sessions; HttpOnly; SameSite=Lax; Max-Age=${guestCookieMaxAge}${secure}`;
}

export function readQuizGuestParticipantId(request: Request, code: string) {
  const name = quizGuestCookieName(code);
  const cookie = request.headers.get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  const value = cookie?.slice(name.length + 1);
  if (!value) return null;

  const separator = value.lastIndexOf(".");
  if (separator <= 0) return null;
  const participantId = value.slice(0, separator);
  const providedSignature = value.slice(separator + 1);
  if (!z.uuid().safeParse(participantId).success || !providedSignature) return null;

  try {
    const expected = Buffer.from(signature(code, participantId), "base64url");
    const provided = Buffer.from(providedSignature, "base64url");
    return expected.length === provided.length && timingSafeEqual(expected, provided)
      ? participantId
      : null;
  } catch {
    return null;
  }
}
