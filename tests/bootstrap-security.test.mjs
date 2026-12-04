import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { test } from "node:test";

for (const existingUser of [false, true]) test(`${existingUser ? "empty-schema recovery preserves existing Auth accounts" : "empty-project bootstrap installs the full schema"} and enforces teacher-only signup`, async () => {
  const db = new PGlite();
  try {
    // Supabase-managed schemas and default server grants, represented locally.
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls; create role supabase_auth_admin;
      create schema auth; create schema storage;
      create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb default '{}', raw_app_meta_data jsonb default '{}', email_confirmed_at timestamptz, last_sign_in_at timestamptz, created_at timestamptz default now());
      create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;
      create function auth.role() returns text language sql as $$ select current_setting('test.role',true) $$;
      create function auth.jwt() returns jsonb language sql as $$ select '{}'::jsonb $$;
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,owner uuid,owner_id text);
      alter table storage.objects enable row level security;
      create function storage.foldername(text) returns text[] language sql as $$ select string_to_array($1,'/') $$;
      grant usage on schema public,auth,storage to anon,authenticated,service_role;
      alter default privileges in schema public grant all on tables to service_role;
    `);
    const existingId = "123e4567-e89b-42d3-a456-426614174001";
    if (existingUser) await db.query("insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values ($1,'existing@example.test',now(),'{\"full_name\":\"Existing teacher\",\"role\":\"super_admin\"}')", [existingId]);
    const sql = readFileSync(new URL(`../supabase/bootstrap/${existingUser ? "RECOVER_EMPTY_SCHEMA" : "NEW_PROJECT_SETUP"}.sql`, import.meta.url), "utf8");
    await db.exec(sql);
    const tables = await db.query("select count(*)::int as count from pg_catalog.pg_tables where schemaname='public'");
    assert.equal(tables.rows[0].count, 15);
    if (existingUser) {
      assert.equal((await db.query("select role from public.profiles where id=$1", [existingId])).rows[0].role, "teacher");
      assert.equal((await db.query("select email from auth.users where id=$1", [existingId])).rows[0].email, "existing@example.test");
    }
    const id = "123e4567-e89b-42d3-a456-426614174000";
    await db.query("insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values ($1,'teacher@example.test',now(),'{\"full_name\":\"Teacher\",\"role\":\"super_admin\"}')", [id]);
    const profile = await db.query("select role from public.profiles where id=$1", [id]);
    assert.equal(profile.rows[0].role, "teacher");
    await db.exec(`set role authenticated; set test.uid='${id}'; set test.role='authenticated'`);
    assert.equal((await db.query("select count(*)::int as n from public.profiles")).rows[0].n, 1);
    await db.query("update public.profiles set full_name='Updated teacher', locale='ru', theme='dark' where id=$1", [id]);
    assert.equal((await db.query("select locale from public.profiles where id=$1", [id])).rows[0].locale, "ru");
    const documentId = "223e4567-e89b-42d3-a456-426614174000";
    await db.query("insert into public.user_documents(id,user_id,title,document_type,content) values($1,$2,'Test lesson','ҚМЖ','{}')", [documentId,id]);
    await db.query("update public.user_documents set title='Saved lesson' where id=$1", [documentId]);
    const version = (await db.query("select updated_at::text as version from public.user_documents where id=$1",[documentId])).rows[0].version;
    const firstSave = await db.query("update public.user_documents set updated_at=updated_at+interval '1 millisecond' where id=$1 and updated_at=$2::timestamptz returning id",[documentId,version]);
    const staleSave = await db.query("update public.user_documents set title='Stale overwrite' where id=$1 and updated_at=$2::timestamptz returning id",[documentId,version]);
    assert.equal(firstSave.rows.length,1);
    assert.equal(staleSave.rows.length,0);
    await db.query("update public.user_documents set title=$2 where id=$1",[documentId,"А".repeat(280)]);
    await assert.rejects(db.query("update public.user_documents set title=$2 where id=$1",[documentId,"А".repeat(501)]),error=>error.code==="23514");
    await db.query("update public.user_documents set title='Saved lesson' where id=$1",[documentId]);
    const support = await db.query("select public.create_support_conversation('Test support','Test question') as id");
    assert.ok(support.rows[0].id);
    assert.equal((await db.query("select count(*)::int as n from public.support_messages")).rows[0].n,1);
    // A second teacher cannot read or alter the first teacher's documents/support.
    await db.exec(`reset role; insert into auth.users(id,email,email_confirmed_at) values ('323e4567-e89b-42d3-a456-426614174000','other@example.test',now()); set role authenticated; set test.uid='323e4567-e89b-42d3-a456-426614174000'`);
    assert.equal((await db.query("select count(*)::int as n from public.user_documents")).rows[0].n,0);
    assert.equal((await db.query("select count(*)::int as n from public.support_messages")).rows[0].n,0);
    await db.query("update public.user_documents set title='Attack' where id=$1",[documentId]);
    await db.exec(`set test.uid='${id}'`);
    assert.equal((await db.query("select title from public.user_documents where id=$1",[documentId])).rows[0].title,"Saved lesson");
    await assert.rejects(db.query("update public.profiles set role='super_admin' where id=$1", [id]), error => error.code === "42501");
    await assert.rejects(db.query("select public.start_ai_usage($1,'lareper','mock','test','{}')", [id]), error => error.code === "42501");
    await db.exec("reset role");
    await assert.rejects(db.exec(sql), /public schema is not empty/);
  } finally { await db.close(); }
});
