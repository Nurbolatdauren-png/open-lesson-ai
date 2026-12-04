import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

test("real PostgreSQL engine: usage migration isolates two users and prevents limit bypass", async () => {
  const db = new PGlite();
  const a = "123e4567-e89b-42d3-a456-426614174000", b = "123e4567-e89b-42d3-a456-426614174001";
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth;
      create table auth.users(id uuid primary key);
      insert into auth.users values ('${a}'),('${b}');
      create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;
      create function auth.role() returns text language sql as $$ select current_setting('test.role',true) $$;
      grant usage on schema public,auth to anon,authenticated,service_role;
    `);
    const original = readFileSync(new URL("../supabase/migrations/20261115000000_ai_workspace.sql",import.meta.url),"utf8");
    const table = original.slice(original.indexOf("create table if not exists public.ai_usage_logs"),original.indexOf("create index if not exists ai_conversations"));
    await db.exec(table);
    await db.exec(`
      alter table public.ai_usage_logs enable row level security;
      grant select,insert,update on public.ai_usage_logs to authenticated;
      grant update(created_at) on public.ai_usage_logs to authenticated;
      create policy ai_usage_owner_select on public.ai_usage_logs for select to authenticated using (teacher_id = auth.uid());
      create policy ai_usage_owner_insert on public.ai_usage_logs for insert to authenticated with check (teacher_id = auth.uid());
      create policy ai_usage_owner_update on public.ai_usage_logs for update to authenticated using (teacher_id = auth.uid());
    `);
    for (const file of ["20261204000000_trusted_ai_usage.sql","20261204010000_request_limits.sql"]) {
      await db.exec(readFileSync(new URL(`../supabase/migrations/${file}`,import.meta.url),"utf8"));
    }
    await db.exec("set role service_role; set test.role='service_role';");
    const start = teacher => db.query("select public.start_ai_usage($1,'lareper','mock','test','{}') as id",[teacher]);
    const outcomes = await Promise.allSettled(Array.from({length:11},()=>start(a)));
    assert.equal(outcomes.filter(result=>result.status==="fulfilled").length,10);
    assert.equal(outcomes.filter(result=>result.status==="rejected").length,1);
    assert.match(outcomes.find(result=>result.status==="rejected").reason.message,/AI_RATE_LIMIT/);
    await start(b);
    await db.exec(`reset role; set role authenticated; set test.role='authenticated'; set test.uid='${a}';`);
    assert.equal((await db.query("select * from public.ai_usage_logs")).rows.length,10);
    await assert.rejects(db.query("update public.ai_usage_logs set created_at=now()-interval '1 hour'"),error=>error.code==="42501");
    await assert.rejects(db.query("delete from public.ai_usage_logs"),error=>error.code==="42501");
    await assert.rejects(start(a),error=>error.code==="42501");
    await assert.rejects(db.query("select * from public.request_limit_buckets"),error=>error.code==="42501");
    await db.exec(`set test.uid='${b}'`);
    assert.equal((await db.query("select * from public.ai_usage_logs")).rows.length,1);
    await db.exec("reset role; set role service_role; set test.role='service_role'");
    const key="a".repeat(64);
    for (const expected of [true,true,false]) {
      const result=await db.query("select public.consume_request_limit($1,2) as allowed",[key]);
      assert.equal(result.rows[0].allowed,expected);
    }
    await assert.rejects(start(a),/AI_RATE_LIMIT/);
  } finally { await db.close(); }
});
