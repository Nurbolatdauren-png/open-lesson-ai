import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const serverOnly = new URL("../node_modules/next/dist/compiled/server-only/empty.js", import.meta.url);

/**
 * Алиас `@/*` -> `src/*` из tsconfig.json.
 * Node не читает tsconfig paths, поэтому резолвим вручную, чтобы модули,
 * импортирующие внутренние пути проекта (например src/lib/i18n.ts),
 * оставались тестируемыми через --experimental-strip-types.
 */
function resolveProjectAlias(specifier) {
  if (!specifier.startsWith("@/")) return null;
  const base = new URL(`../src/${specifier.slice(2)}`, import.meta.url);
  const candidates = [
    new URL(`${base.href}.ts`),
    new URL(`${base.href}.tsx`),
    new URL(`${base.href}/index.ts`),
    base,
  ];
  for (const candidate of candidates) {
    if (existsSync(fileURLToPath(candidate))) return candidate.href;
  }
  return null;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "server-only") {
      return { url: serverOnly.href, shortCircuit: true };
    }
    const aliased = resolveProjectAlias(specifier);
    if (aliased) {
      return { url: aliased, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
