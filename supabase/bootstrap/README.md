# Empty-project installation

[NEW_PROJECT_SETUP.sql](./NEW_PROJECT_SETUP.sql) is prepared for the newly created UstazLab project. A read-only live preflight confirmed zero public tables, zero Auth users and enabled Storage RLS before preparation. **It has not been applied to live Supabase.**

The script uses a single transaction and refuses to run if the public schema or Auth users are nonempty. It combines the 12 existing migrations in timestamp order; the historical migration files are unchanged. It creates no Auth account, assigns no super-admin, and keeps email confirmation and RLS enabled.

Two compatibility fixes are included in this bootstrap copy:

1. PostgreSQL stores an empty function search path as `search_path=""`. `pg_options_to_table` returns the value as two double quotes. The old platform preflight accepted only a zero-length string and rejected its own newly created helper. The bootstrap accepts either empty representation while retaining all owner, function-body and EXECUTE checks.
2. The old platform migration creates an ALL policy for super-admin settings writes, while the later runtime migration rejects unexpected ALL/SELECT policies. The bootstrap splits this known policy into INSERT, UPDATE and DELETE policies before that audit. The runtime migration provides the admin SELECT policy. Access is not broadened.

`tests/bootstrap-security.test.mjs` executes the whole script in an isolated PGlite PostgreSQL with minimal Supabase-managed schema fixtures and default service grants. It checks table installation, that malicious signup metadata cannot assign admin, and that authenticated cannot mutate roles or bypass AI accounting. This does not replace live Supabase validation.

Apply only after the owner approves initializing this new empty project. Do not use this file on an existing production database or rerun it after signup; use reviewed incremental migrations instead. Never disable the empty-schema guard to force execution.
