# Production migration guide

## Scope and evidence

This guide is based on a local, read-only review of the migration files. No
Production connection was made, no SQL was executed, and no Production state was
verified. Treat the current Production schema, applied migration versions,
policies, grants, triggers, and stored function bodies as **unknown** until the
preflight queries have been run by an authorized operator.

The migration directory contains **eight** SQL files, not six. In addition to
the seven `20261115...` migrations, it contains the independent quiz migration
`20260601000000_realtime_quiz.sql`.

## Exact execution order

Apply each required file individually, in this order, only after preflight
confirms its prerequisites and that it has not already been applied:

1. [`20260601000000_realtime_quiz.sql`](../migrations/20260601000000_realtime_quiz.sql) — quiz tables, RLS, and validation triggers; independent of the other files.
2. [`20261115000000_ai_workspace.sql`](../migrations/20261115000000_ai_workspace.sql) — AI workspace tables, policies, grants, and usage function.
3. [`20261115010000_ai_usage_storage_repair.sql`](../migrations/20261115010000_ai_usage_storage_repair.sql) — requires the AI tables and Supabase Storage objects/buckets.
4. [`20261115020000_platform_workspace.sql`](../migrations/20261115020000_platform_workspace.sql) — platform tables, profile bootstrap, policies, and Storage rules; depends on AI usage and Storage.
5. [`20261115030000_profiles_repair.sql`](../migrations/20261115030000_profiles_repair.sql) — profile/data repair; depends on the platform schema from 0200.
6. [`20261115040000_ensure_own_profile_rpc.sql`](../migrations/20261115040000_ensure_own_profile_rpc.sql) — profile constraints and `ensure_own_profile()`; depends on profiles.
7. [`20261115050000_owner_admin_assignment.sql`](../migrations/20261115050000_owner_admin_assignment.sql) — forward replacement of the profile sync and own-profile functions plus the database-owner-only initial super-admin assignment RPC.
8. [`20261115060000_notification_preferences.sql`](../migrations/20261115060000_notification_preferences.sql) — requires profiles, notifications, and support tables/columns; applies saved notification preferences and restricts notification creation to administrators or the server-only service role.

Do not infer that a file is unapplied from a missing `schema_migrations`
relation. Establish the migration history through the actual deployment process
and compare it with the live schema before running anything. If a migration is
already represented by live objects but no reliable history exists, do not
replay it blindly.

## Preconditions and backup

1. Confirm the Supabase project/ref and environment in the Dashboard before
   opening SQL Editor.
2. Take a current, restorable database backup/snapshot using the project’s
   normal Supabase backup process. Confirm restore access before proceeding.
3. Export or otherwise preserve schema and data for the existing AI tables:
   `ai_conversations`, `ai_messages`, `ai_usage_logs`, and `generated_assets`.
   Preserve existing `profiles` data too if that table is present.
4. Run [`production_preflight.sql`](./production_preflight.sql) and save its
   results outside the SQL Editor. Compare actual AI columns, types, keys,
   constraints, indexes, RLS policies, grants, Storage state, migration history,
   and `auth.users` triggers with the migration assumptions.
5. Resolve incompatible table definitions, missing required columns/keys,
   unexpected policies/grants, or unreviewed triggers before applying a file.
   Do not drop an existing policy just because its name differs; permissive RLS
   policies combine with OR semantics.
6. Confirm `storage.objects`, `storage.buckets`, and RLS on Storage are present
   before running the AI/Platform migrations that depend on them.

## Local migration review: facts and limits

- The reviewed `20261115050000` replaces the named
  `sync_profile_after_auth_user_change` trigger and its function, and replaces
  `ensure_own_profile()`. New profiles default to `teacher`; updates read and
  preserve the existing profile role. It does not backfill, demote, or update
  existing profile rows.
- The new profile bootstrap functions do not promote a user based on email.
  `assign_initial_super_admin(uuid)` is a separate invoker function whose
  execution is revoked from app roles. It requires a confirmed auth user and
  refuses assignment if a super-admin already exists.
- 0500 replaces only the named trigger. Preflight must find and review any
  additional/nonstandard triggers on `auth.users` that could still implement
  older role logic.
- Existing `super_admin` rows are intentionally preserved. If an earlier
  migration already elevated a profile, 0500 does not decide whether that
  assignment was legitimate and does not demote it.
- `20261115060000` only replaces notification RPC functions and their grants;
  it does not rewrite existing notifications. It makes notifications respect
  recipients' saved preferences. The generic notification RPC accepts
  service-role calls from server routes and admin calls, but rejects ordinary
  authenticated users. Verify the server-only service-role variable is
  configured before relying on notifications created by AI/document routes.
- The AI `CREATE TABLE IF NOT EXISTS` statements do not reconcile the schema
  of an already-existing table. The repair migration also assumes referenced
  columns exist.
- The platform migration contains backfills and policy/trigger/constraint
  replacement. The reviewed SQL has no table drops, `TRUNCATE`, or row
  `DELETE`; it can still update existing profile fields during repair/backfill.
- 0300 and 0500 are transaction-wrapped. The quiz migration, 0000, 0100, 0200,
  and 0400 are not wholly transaction-wrapped, so an error may leave earlier
  statements applied.

## Manual application

1. Run the preflight SQL manually in Supabase SQL Editor. It is read-only.
2. Decide which migrations are actually needed based on reliable migration
   records and schema inspection. Do not apply a duplicate migration solely
   because the local file exists.
3. Apply each needed migration as a separate SQL Editor run, using the exact
   local file contents linked above. Never combine all files into one pasted
   batch. Record the version and outcome after each run.
4. If any statement errors, stop. Do not blindly rerun the file: first inspect
   which objects/statements persisted, then choose a reviewed recovery path.
5. After 0500 is installed and the intended account has been verified, a
   database owner may assign the initial super-admin using the separate RPC:

   ```sql
   select public.assign_initial_super_admin('<confirmed-auth-user-uuid>'::uuid);
   ```

   Do not run this as an application user. Do not substitute an email for the
   UUID. The function refuses to run if a `super_admin` already exists.
6. Run [`post_migration_verify.sql`](./post_migration_verify.sql), save the
   actual results, and review all policies/triggers/function definitions rather
   than treating a successful migration run as proof of security.

## Production risks and recovery

- **Unknown migration history:** current applied versions cannot be established
  from local files. A missing history table is not proof that no migrations ran.
- **Existing AI tables:** `IF NOT EXISTS` can leave a structurally incompatible
  table untouched; subsequent statements may fail or policies may target an
  unexpected schema.
- **Unexpected RLS policies/grants:** migration files replace policies by
  specific names. Other permissive policies or direct grants can broaden access.
- **Legacy auth triggers/functions:** 0500 replaces the trigger with the
  expected name, not unknown triggers installed under other names. Verify every
  `auth.users` trigger and its function body.
- **Partial application:** several files are not transactional as a whole.
  Stop on first error and inspect catalog state before retrying.
- **Profile changes:** repairs/backfills can update null/blank profile fields
  and timestamps. Keep the backup and compare before/after snapshots; do not
  use a broad rollback that demotes roles or deletes data.

There is no universally safe automatic rollback for these migrations. For a
failed transactional migration, confirm PostgreSQL rolled back the transaction.
For a partially applied non-transactional migration, preserve the current
database, inspect its objects and data, and use a reviewed forward corrective
migration or restore the verified backup. Do not restore the old
email-promotion function as a rollback. Do not drop tables, delete profiles, or
bulk-demote roles as generic recovery.

## Verification

`post_migration_verify.sql` is read-only. Confirm that:

- all required relations, columns, constraints, and indexes exist and have
  expected types/definitions;
- RLS is enabled where required and all existing policies have been reviewed;
- `profiles` roles are limited to `teacher`, `admin`, and `super_admin`, and
  profile IDs correspond to Auth users;
- profile bootstrap function definitions do not contain email-based role
  promotion, and the auth trigger inventory has no unexpected legacy trigger;
- `authenticated` can execute `ensure_own_profile`, but app roles cannot execute
  `assign_initial_super_admin`;
- users cannot directly update protected role/activity timestamp columns;
- Storage policies and bucket configuration match the intended private access.

The verification queries report observed state; they cannot prove that rows
were unchanged without a saved pre-migration snapshot. Do not claim Production
is secure until an authorized operator has applied the reviewed migrations and
verified the actual results.
