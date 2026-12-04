import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

// Static regressions, not a substitute for the live two-account RLS test.
test("AI usage mutations use only the trusted server client", () => {
  for (const dir of readdirSync(new URL("../src/app/api/ai/",import.meta.url))) {
    let source; try { source = readFileSync(new URL(`../src/app/api/ai/${dir}/route.ts`,import.meta.url),"utf8"); } catch { continue; }
    assert.doesNotMatch(source,/supabase\s*\.from\("ai_usage_logs"\)/);
  }
});
test("migration revokes browser mutations and RPC execution", () => {
  const sql = readFileSync(new URL("../supabase/migrations/20261204000000_trusted_ai_usage.sql",import.meta.url),"utf8");
  assert.match(sql,/revoke insert, update, delete on public.ai_usage_logs from public, anon, authenticated/i);
  assert.match(sql,/auth.role\(\) is distinct from 'service_role'/);
  assert.match(sql,/pg_advisory_xact_lock/);
  assert.match(sql,/revoke all on function public.start_ai_usage.*from public, anon, authenticated/);
  assert.doesNotMatch(sql,/delete from|truncate|disable row level security/i);
});
