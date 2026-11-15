import { registerHooks } from "node:module";

const serverOnly = new URL("../node_modules/next/dist/compiled/server-only/empty.js", import.meta.url);

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "server-only") {
      return { url: serverOnly.href, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
