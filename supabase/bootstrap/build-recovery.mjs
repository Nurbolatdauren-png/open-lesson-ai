import { readFileSync, writeFileSync } from "node:fs";

// Separate reviewed path for an empty application schema with existing Auth accounts.
// Never remove the original new-project bootstrap's no-users guard.
const original = readFileSync(new URL("./NEW_PROJECT_SETUP.sql", import.meta.url), "utf8");
const guard = " IF EXISTS (SELECT 1 FROM auth.users) THEN\n  RAISE EXCEPTION 'STOP: Auth users already exist. Review initialization manually.';\n END IF;";
if (!original.includes(guard)) throw new Error("Bootstrap guard changed; review recovery generator.");
const recovery = original.replace(guard, ` -- Existing Auth accounts are preserved. The reviewed migrations below backfill
 -- profiles as teacher, ignoring role claims in user-controlled metadata.
 IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_class WHERE oid = 'storage.objects'::regclass AND relrowsecurity) THEN
  RAISE EXCEPTION 'STOP: Storage RLS must be enabled.';
 END IF;`);
writeFileSync(new URL("./RECOVER_EMPTY_SCHEMA.sql", import.meta.url),
  "-- Recovery: public schema MUST be empty; existing Auth accounts are preserved.\n" + recovery);
