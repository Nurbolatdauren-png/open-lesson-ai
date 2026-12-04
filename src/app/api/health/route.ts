export function GET() {
  // Liveness only. Do not expose keys, provider details or database diagnostics.
  return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
}
