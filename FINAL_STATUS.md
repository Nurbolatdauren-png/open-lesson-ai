# OPEN LESSON AI readiness status

## Local implementation and validation

- Next.js production build: passed.
- ESLint: passed with no warnings after the final code changes.
- `npx tsc --noEmit`: passed.
- Production-build route smoke test: `/login` returned 200; unauthenticated
  `/settings` and `/admin` redirected to `/login`; `/api/account` and
  `/api/ai/chat` returned 401.
- Client static bundle scan: no server API-key environment variable names or
  key-shaped tokens were found.
- `.env.local` is ignored by Git. Local environment variable names were checked
  without printing their values.

## Changes in this readiness pass

- The Supabase admin client is explicitly server-only and accepts the current
  publishable-key setup for configuration checks.
- Material extraction has its own server-side user authentication gate.
- User and administrator account deletion now removes stored files after Auth
  deletion, logs cleanup failures safely, and returns a cleanup warning rather
  than reporting a total failure after the account has already been deleted.
- Notification creation from AI/document server routes uses the server-only
  Supabase admin client after verifying the authenticated user. Migration
  `20261115060000_notification_preferences.sql` adds the corresponding
  service-role-only path, rejects non-admin generic RPC callers, and enforces
  saved notification preferences.
- Added deployment and migration guidance, including an explicit statement
  that Production was not accessed.

## Not verified / manual work required

- No connection was made to Production Supabase; no SQL was executed. Production
  schema, migration history, RLS, grants, Storage, and Auth triggers remain
  unverified. Run the read-only preflight and follow the manual migration
  guide before applying any migration.
- Auth email delivery, profile persistence, Storage upload/deletion,
  notifications, support, role restrictions, and admin workflows were not
  tested against a configured Supabase project.
- No authenticated Lareper request or generation was made. Local configuration
  names for the OpenAI-compatible provider and model are present, but vendor
  authentication, model availability, streaming, balance, and generation
  remain unverified. The model endpoint must be tested with the rotated,
  server-only credential.
- Image generation remains disabled until Lareper support and a model are
  confirmed.
- Vercel environment configuration and deployment were not inspected or
  performed.
- The database migration is a forward SQL file and must be applied manually
  only after its prerequisites and Production schema are confirmed.

This report describes local code and build checks only. It is not a claim that
Production is secure or that external integrations are operational.
