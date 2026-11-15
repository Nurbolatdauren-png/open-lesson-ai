# OPEN LESSON AI deployment guide

## Requirements

- Node.js 20.9 or later and npm.
- A Supabase project with Email authentication enabled.
- A Lareper API credential if AI features are required.
- A Vercel project connected to this repository for hosted deployment.

## Environment variables

Set these in Vercel Project Settings → Environment Variables. Keep all keys
server-only; never add `NEXT_PUBLIC_` to a secret.

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Browser-safe Supabase publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes for admin operations, account deletion, and server-generated notifications | Server-only Supabase privileged client |
| `AI_PROVIDER` | Yes for AI | `openai` or `anthropic` |
| `OPENAI_API_KEY` | For `AI_PROVIDER=openai` | Server-only Lareper credential |
| `OPENAI_BASE_URL` | For `AI_PROVIDER=openai` | `https://api.lareper.store/v1` |
| `OPENAI_MODEL` | For `AI_PROVIDER=openai` | `deepseek-v4-pro` by default; verify access through authenticated `/models` |
| `ANTHROPIC_API_KEY` | For `AI_PROVIDER=anthropic` | Server-only Lareper credential |
| `ANTHROPIC_BASE_URL` | For `AI_PROVIDER=anthropic` | `https://api.lareper.store` |
| `ANTHROPIC_MODEL` | For `AI_PROVIDER=anthropic` | Seller-confirmed model identifier |
| `OPENAI_IMAGE_MODEL` | Optional | Leave empty unless Lareper confirms image API/model support |

Use `.env.example` as the local template. Do not paste credentials into source
files, client-side settings, build arguments, or logs. If a credential was
shared outside the secret manager, rotate it with its provider.

## Supabase setup

1. Confirm the project and environment in the Supabase Dashboard.
2. Take a restorable backup, then run the read-only preflight and follow the
   manual application guidance in
   [`supabase/diagnostics/PRODUCTION_MIGRATION_GUIDE.md`](./supabase/diagnostics/PRODUCTION_MIGRATION_GUIDE.md).
   Do not assume migrations are unapplied because a migration-history table is
   missing. The guide requires resolving the actual schema/history first.
3. Configure Auth → URL Configuration with the local and production callback
   URLs ending in `/auth/callback`; enable email confirmation for signup.
4. Configure the Email provider and its confirmation/recovery email templates.
5. After the reviewed migrations are manually applied, run the post-migration
   verification SQL. The repository has not connected to or applied SQL to
   Production.
6. Follow the migration guide for a database-owner-only initial
   `super_admin` assignment. Never grant that role based only on a client-side
   email comparison.

## Vercel deployment

1. Add the environment variables for the intended Vercel environments
   (Development, Preview, and Production) separately; do not copy production
   secrets into untrusted Preview deployments.
2. Confirm Preview and Production environment scopes and rotate secrets if
   they were exposed.
3. Deploy through the normal Vercel Git integration or CLI.
4. After deployment, verify `/login`, registration/email confirmation, password
   recovery, sign-in, and protected page redirects.
5. As an authenticated teacher, check the AI connection in Settings and test a
   real generation; check the model against the authenticated Lareper `/models`
   response. The repository does not treat an unconfigured or unavailable
   provider as a successful mock.
6. Test profile loading/update, Storage upload, documents, notifications,
   support, and admin actions using test accounts with their intended roles.

## Local checks

```powershell
npm ci
npm run lint
npx tsc --noEmit
npm run build
```

The application build and route smoke checks do not prove that Supabase RLS,
Storage, Auth email delivery, production secrets, or Lareper credentials work.
Test those against a non-production Supabase project first. Do not use
Production for destructive tests.
