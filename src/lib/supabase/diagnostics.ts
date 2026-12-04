type DiagnosticRecord = Record<string, unknown>;

function asRecord(value: unknown): DiagnosticRecord | null {
  return value !== null && typeof value === "object" ? value as DiagnosticRecord : null;
}

function textField(record: DiagnosticRecord | null, field: string) {
  const value = record?.[field];
  return typeof value === "string" ? value : undefined;
}

function diagnosticField(record: DiagnosticRecord | null, field: string) {
  const value = record?.[field];
  if (typeof value === "string") return sanitizeLogText(value);
  if (typeof value === "number") return value;
  return undefined;
}

function sanitizeLogText(value: string) {
  return value
    .replace(/(?:AIza|AQ\.)[A-Za-z0-9._-]{16,}/g, "[redacted-key]")
    .replace(/\bsk-[A-Za-z0-9_-]{16,}\b/g, "[redacted-key]")
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, "[redacted-token]")
    .replace(/\bBearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/\b(access_token|refresh_token|api_key|apikey|cookie)=\S+/gi, "$1=[redacted]")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[redacted-email]")
    .replace(/\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b/gi, "[redacted-id]")
    .replace(/[\r\n\t]+/g, " ")
    .slice(0, 500);
}

export function getDiagnosticCode(error: unknown) {
  const record = asRecord(error);
  return textField(record, "code")
    || textField(record, "statusCode")
    || textField(record, "status");
}

export function logSafeError(
  scope: string,
  error: unknown,
  context: { operation?: string; httpStatus?: number } = {},
) {
  const record = asRecord(error);
  const message = error instanceof Error ? error.message : textField(record, "message");
  console.error(scope, {
    operation: context.operation ?? scope,
    httpStatus: context.httpStatus,
    name: error instanceof Error ? error.name : textField(record, "name"),
    code: diagnosticField(record, "code") || diagnosticField(record, "statusCode"),
    status: diagnosticField(record, "status"),
    message: message ? sanitizeLogText(message) : "No error message provided.",
    details: diagnosticField(record, "details"),
    hint: diagnosticField(record, "hint"),
  });
}

export function supabaseFailureMessage(error: unknown, fallback: string) {
  const code = getDiagnosticCode(error);
  if (code === "PGRST202" || code === "42883") {
    return `${fallback} Supabase функциясы табылмады (${code}); байланысты миграцияны тексеріңіз.`;
  }
  if (code === "42P01" || code === "PGRST205") {
    return `${fallback} Supabase кестесі табылмады (${code}); миграцияны тексеріңіз.`;
  }
  if (code === "PGRST204") {
    return `${fallback} Дерекқор бағаны табылмады (${code}); schema миграциясын тексеріңіз.`;
  }
  if (code === "42501" || code === "403") {
    return `${fallback} Supabase рұқсаты немесе RLS саясаты сұрауға жол бермеді (${code}).`;
  }
  return code ? `${fallback} (Supabase қатесі: ${code}).` : fallback;
}
