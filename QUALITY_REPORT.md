# Quality report

## Lareper migration

- AI chat, lesson plans, open lessons, tasks, quizzes, questions, and presentation generation now use the shared server-only Lareper service.
- Provider selection is `AI_PROVIDER=openai|anthropic`. OpenAI-compatible requests use `OPENAI_BASE_URL` and `OPENAI_API_KEY`; Anthropic-compatible requests use `ANTHROPIC_BASE_URL` and `ANTHROPIC_API_KEY`.
- Chat streaming supports both OpenAI-compatible SSE and Anthropic message events. API keys are never returned by status endpoints or logged.
- `/settings` includes a teacher-authenticated connection check. It fetches `/models` and verifies the configured model ID without exposing the key to the browser.
- Lareper's official documentation specifies the canonical API host `https://api.lareper.store/v1` (and `https://api.lareper.store` for Anthropic-compatible clients), overriding the original host in the request.
- Lareper's docs show `deepseek-v4.1-flash`, `deepseek-v4-pro`, and `glm-5.3` as model identifiers/examples. Unauthenticated `https://api.lareper.store/v1/models` returned HTTP 401. Authenticated model availability remains unverified; the locally configured credential was not sent to the vendor during these checks.
- The configured text model is `deepseek-v4-flash`, as requested. The seller's public quick-start documents `deepseek-v4.1-flash` instead; availability of the requested ID must be confirmed against the authenticated `/models` response.
- Image generation is disabled unless `OPENAI_IMAGE_MODEL` is configured. Lareper's image endpoint and any supported image model were not verified, so it must not be represented as operational yet.
- Lareper's public docs direct customers to the seller's “Мой баланс” window; no public balance API endpoint is documented, so this app does not display a fabricated balance.
- `.env.local` uses the official Lareper host and requested model. An OpenAI-compatible API key is present locally, but its validity and rotation status have not been verified. No key was sent in tool requests.
- `.env.example` is now committed by default and contains placeholders only; `.gitignore` explicitly exempts that template while continuing to ignore local `.env` files.
- Supabase usage logs continue to use the existing `start_ai_usage` RPC and now label new requests with provider `lareper`. Existing database schema accepts this provider string; no migration is required for the provider change.

## Validation

- `npm run build` — passed; all existing application pages and AI routes were included.
- `npm run lint` — passed.
- `npx tsc --noEmit` — passed after the build regenerated `.next/types`.
- Local smoke test: `/` and `/api/ai/status` returned HTTP 200; chat, generation, lesson, questions, image, and connection-check POST routes returned HTTP 401 without a teacher session.
- Built client JavaScript contains no server API-key variable names or key-shaped tokens.
- Live authenticated calls to Lareper and Supabase, model availability, Anthropic mode, balance retrieval, and image generation remain unverified. No balance API is documented; balance checks remain in the seller portal.
