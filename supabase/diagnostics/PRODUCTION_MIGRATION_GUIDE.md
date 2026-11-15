# OPEN LESSON AI — Supabase and Vercel recovery guide

## What this audit establishes

This is a local review of repository SQL and application code only. No
Supabase/Vercel account was queried, no Production connection was made, and no
SQL or vendor API request was executed. The live migration history, missing
columns, policies, bucket settings, and Vercel values therefore remain
unverified. Run the read-only preflight in
[`production_preflight.sql`](./production_preflight.sql) in the intended
project before applying state-changing SQL.

The reported symptoms have separate causes:

- The AI chat route requires `OPENAI_API_KEY` and a valid `AI_PROVIDER`,
  `OPENAI_BASE_URL`, and `OPENAI_MODEL` on the Vercel server. Those are not
  inherited when creating a new Vercel project.
- The conversation list queries `public.ai_conversations`.
- The saved-image list queries `public.generated_assets` and creates signed
  URLs from the private `generated-images` bucket.
- Image generation also requires `public.ai_usage_logs`, Storage, and an
  `OPENAI_IMAGE_MODEL` supported by the provider. A text model is not assumed
  to support image generation.
- `PGRST205` means PostgREST cannot resolve a requested relation in its
  exposed schema/cache. The repository alone cannot prove which live relation
  is missing or whether the cache is stale.

## Application data model found in code

| App feature | Actual persistence | Required objects |
|---|---|---|
| User profile and settings | Supabase Auth + `public.profiles` | `profiles`, `auth.users`, `user-avatars` |
| AI conversations | `public.ai_conversations`, `public.ai_messages` | Both tables |
| AI usage/rate limit | `public.ai_usage_logs`, `start_ai_usage()` | Table and RPC |
| Generated image history | `public.generated_assets` + Storage object path | Table and `generated-images` bucket |
| Projects / workspace / planner / tasks / presentations | `public.user_documents`; document type/content are stored in JSONB | `user_documents`; there are no separate `projects`, `workspace`, `tasks`, `presentations`, or `planner` tables in application queries |
| Support | `public.support_conversations`, `public.support_messages` | Both tables and support RPCs |
| Notifications | `public.notifications` | Table and notification RPCs |
| Admin dashboard/settings | `public.profiles`, `public.activity_logs`, `public.platform_settings`, plus AI/document tables | Tables and analytics/admin RPCs |
| Live quiz | `public.quiz_sessions`, `public.quiz_participants`, `public.quiz_answers` | Three quiz tables and Supabase Realtime Broadcast |

Quiz Realtime uses Broadcast channels in application code, not
`postgres_changes`; the quiz migration does not add its tables to a Realtime
publication. The quiz routes use a server-only service-role client, while
direct `anon`/`authenticated` table grants are revoked.

## Migration order for a new Supabase project

First run the read-only preflight and confirm the project is the intended
project. If this is a genuinely empty application schema, apply each migration
once, in this exact timestamp order, from Supabase SQL Editor:

1. [`20260601000000_realtime_quiz.sql`](../migrations/20260601000000_realtime_quiz.sql)
2. [`20261115000000_ai_workspace.sql`](../migrations/20261115000000_ai_workspace.sql)
3. [`20261115010000_ai_usage_storage_repair.sql`](../migrations/20261115010000_ai_usage_storage_repair.sql)
4. [`20261115020000_platform_workspace.sql`](../migrations/20261115020000_platform_workspace.sql)
5. [`20261115030000_profiles_repair.sql`](../migrations/20261115030000_profiles_repair.sql)
6. [`20261115040000_ensure_own_profile_rpc.sql`](../migrations/20261115040000_ensure_own_profile_rpc.sql)
7. [`20261115050000_owner_admin_assignment.sql`](../migrations/20261115050000_owner_admin_assignment.sql)
8. [`20261115060000_notification_preferences.sql`](../migrations/20261115060000_notification_preferences.sql)
9. [`20261115070000_production_runtime_repair.sql`](../migrations/20261115070000_production_runtime_repair.sql)
10. [`20261116000000_profiles_mutation_guard.sql`](../migrations/20261116000000_profiles_mutation_guard.sql)

### Reported existing-project state

The operator reports that `20261115000000` and `20261115010000` have already
been applied and that the AI tables and `profiles` exist. This was not verified
against the live project. Do not rerun those files based only on their presence
in the repository. Confirm their migration-history entries and inspect the
actual schema with the preflight first. The application state of
`20260601000000_realtime_quiz.sql` is unknown; inspect its history and quiz
tables before deciding whether it is still needed. If the reported migrations
are confirmed and `20260601000000` is either confirmed applied or safely
resolved, apply only the unapplied `0200`–`0700` files, in order, and stop if
any migration fails or the schema differs from its preconditions. Apply
`20261116000000_profiles_mutation_guard.sql` after `0700`. If earlier
migrations are already recorded as applied, do not replay them; apply only
unapplied versions, with the forward repair last.

For the currently reported database, `00000` and `0100` are already applied.
The quiz tables are reported missing, so apply `20260601000000` once after
checking that all three are absent. The `0800` mutation-guard file was also
applied earlier, before `0200`–`0700`; rerun it after `0700`. Its final pass
reasserts and validates the trigger body and effective profile UPDATE ACLs.
There is no migration-history relation, so use the operator-confirmed schema
facts and read-only catalog checks rather than filenames as proof of execution.

Run one file at a time, wait for a successful result, and save the result/version
record. Stop at the first error. Inspect actual catalog state before any retry.
Do not mark a migration version applied manually based only on the file being
present. The quiz migration and profile repair/RPC migrations use transactions;
other historical migrations may still leave earlier statements applied if a
failure occurs.

Executing SQL text in SQL Editor does **not** create the Supabase CLI migration
history record. Do not later run `supabase db push` against this manually
migrated database until its history has been deliberately reconciled. This
guide does not run or link to a project.

The `CREATE TABLE IF NOT EXISTS` statements do not compare or repair columns
on an existing table. If the preflight reports an existing relation with
missing/mismatched columns, stop and prepare a reviewed, data-preserving
forward migration instead of assuming rerunning the create statement will
repair it.

Do not run
[`supabase/production-recovery/02_profiles_recovery.sql`](../production-recovery/02_profiles_recovery.sql)
as part of the normal new-project sequence. It is a separate profile-only
recovery script, not a replacement for the complete migration chain. Do not
combine it with the migrations or replay it on a database with an unknown
schema/history.

### Redundant-looking migrations

- `20261115010000_ai_usage_storage_repair.sql` repeats selected AI grants,
  policies, indexes, the generated-images bucket upsert, and usage RPC from
  `00000`; it is a deliberate repair/hardening step. Keep it in the historical
  sequence rather than deleting or skipping it.
- `20261115030000_profiles_repair.sql` repairs/checks profiles and replaces
  profile, platform-settings, and Storage rules created in `0200`.
- `20261115040000`, `0500`, and `0600` successively replace/harden profile and
  notification functions. They are ordered updates, not safe candidates for
  removal from an existing migration history.
- `20261116000000_profiles_mutation_guard.sql` is a forward-only repair. It
  reasserts the immutable profile `id` guard, permits `role` changes only for
  `service_role` or a `postgres` session, updates `updated_at` only when
  `full_name`, `avatar_path`, `role`, `locale`, `theme`,
  `notification_preferences`, `created_at`, or `last_activity_at` changes,
  limits authenticated column UPDATE rights to profile settings, and validates
  service_role/postgres UPDATE access.
  It does not alter existing rows, triggers, or RLS policies.
- `20260601000000_realtime_quiz.sql` is independent of the platform tables but
  its tables are used by application routes, so it is included in a complete
  setup.
- The separate `production-recovery/01_preflight.sql` and
  `02_profiles_recovery.sql` are not migrations and are not part of this
  sequence.

## Schema, RLS, and Storage findings

- AI migrations define the exact `ai_conversations`, `ai_messages`,
  `ai_usage_logs`, and `generated_assets` columns used by routes. They create
  owner-scoped RLS policies and indexes; `ai_messages` policies also check
  ownership of the parent conversation for reads/inserts.
- The platform migration defines profiles, user documents, support,
  notifications, activity logs, and settings. Profile writes are column
  restricted; the profile/Auth trigger and `ensure_own_profile()` create
  ordinary `teacher` profiles and do not trust user metadata for role.
- `platform_settings` must be admin-only for reads. The migration sequence
  replaces its temporary broad `USING (true)` policy, and the new `0700`
  migration repeats that named correction. Before doing so, `0700` aborts if
  it finds another unexpected permissive SELECT/ALL policy; it does not delete
  unknown policies.
- The notification RPC in `0600` checks for the `service_role` in its first
  authorization guard but then continues to the authenticated-user recipient
  check. With the server-only service key, `auth.uid()` is normally null, so
  server-created notifications can be rejected. `0700` fixes this by keeping
  the recipient restriction for authenticated callers while allowing trusted
  service-role calls to pass it. The TypeScript helper first verifies the
  authenticated user's identity before using the server-only client.
- `assign_initial_super_admin(uuid)` from `0500` has no app-role EXECUTE grant
  and is not called by application code. After the new Auth user is verified
  and email-confirmed, a database owner may assign the initial owner once using
  that confirmed user's UUID:

  ```sql
  select public.assign_initial_super_admin('<confirmed-auth-user-uuid>'::uuid);
  ```

  This is state-changing SQL, not a migration or diagnostic. Do not run it if a
  `super_admin` already exists; the function rejects that case.
- `generated-images` is private, with a 10 MiB limit and PNG/JPEG/WEBP
  allowlist. `user-avatars` is private, with a 5 MiB limit and the same MIME
  allowlist. Policies scope object paths to the user's UUID folder. The
  existing migrations use `ON CONFLICT DO UPDATE` on bucket metadata: that
  does not delete stored objects, but it does overwrite a pre-existing
  bucket's visibility/limits/MIME configuration. Inspect and record existing
  bucket settings before applying migrations to a non-empty project.
- Restrictive Storage guards apply only to `generated-images` and
  `user-avatars`; they do not narrow other bucket IDs. The actual complete
  policy inventory still must be reviewed because permissive policies combine
  with OR semantics.
- Foreign keys and indexes are defined in the migrations. `0300` validates
  the profile-to-Auth foreign key, checks existing role values, and validates
  the rebuilt role constraint. AI and quiz ownership references use
  `auth.users`; child records cascade from their owning parent as defined in
  the files.

## Vercel environment

Set these in the **Production** environment of the new Vercel project, then
redeploy:

| Variable | Value / requirement |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | New Supabase project's URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | New project's browser-safe publishable key; `NEXT_PUBLIC_SUPABASE_ANON_KEY` is a legacy fallback accepted by the code |
| `SUPABASE_SERVICE_ROLE_KEY` | New project's server-only service-role secret; required by admin routes, quiz routes, account cleanup, and server-generated notifications |
| `AI_PROVIDER` | `openai` |
| `OPENAI_BASE_URL` | `https://lareper.store/v1` |
| `OPENAI_MODEL` | `deepseek-v4.1-flash` |
| `OPENAI_API_KEY` | Valid Lareper secret; server-only, never `NEXT_PUBLIC_` |
| `OPENAI_IMAGE_MODEL` | Optional; set only to a model the provider confirms supports its image endpoint |

The server code validates the OpenAI-compatible host and `/v1` path, sends
`POST /v1/chat/completions`, and checks `GET /v1/models` when an authenticated
teacher uses the connection-check button. A successful configuration check
does not prove an image model is available. The Lareper credential was not
tested in this audit. If a key has been shared in chat/logs, rotate it before
putting a replacement into Vercel.

## Verification SQL

- [`production_preflight.sql`](./production_preflight.sql) is read-only. It
  lists expected relations, required columns, actual types, constraints,
  indexes, RLS/policies, grants, Auth/profile triggers, functions, migration
  history, and Storage availability. It does not repair anything.
- [`post_migration_verify.sql`](./post_migration_verify.sql) is read-only and
  is for after all required migrations. It checks the required objects,
  policies, grants, profiles, functions, and bucket metadata.
- A catalog query cannot verify Vercel environment values, a PostgREST
  in-memory schema cache, external model access, or that a user flow works.
  After SQL, redeploy Vercel and test profile load, chat history, saved-image
  history, and a user-owned Storage object with a non-production account.

The migrations and new `0700` file are state-changing SQL; preflight and
post-migration verification are SELECT-only. None of these files has been
executed here. The project is not declared production-ready until the operator
has applied the correct migration versions and verified actual Supabase and
Vercel state.
