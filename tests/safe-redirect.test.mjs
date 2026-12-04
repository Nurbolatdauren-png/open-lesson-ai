import assert from "node:assert/strict";
import { test } from "node:test";
import { safeNextPath } from "../src/lib/safe-redirect.ts";
test("redirects stay on this origin even with backslashes or control characters", () => {
  for (const value of [null,"https://evil.test","//evil.test","/\\evil.test","/\t/evil.test","/\n/evil.test","javascript:alert(1)"]) assert.equal(safeNextPath(value),"/dashboard");
  assert.equal(safeNextPath("/planner?topic=fractions"),"/planner?topic=fractions");
  assert.equal(safeNextPath("/reset-password"),"/reset-password");
});
