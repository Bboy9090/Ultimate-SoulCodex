import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
const source = readFileSync(new URL("../client/src/hooks/useProductAccess.ts", import.meta.url), "utf8");
test("explicit HTTP rejection cannot use offline Plus except transient server failures", () => {
  assert.match(source, /if \(!response\.ok\) \{\s*\/\/[^\n]+\n\s*if \(response\.status >= 500 && response\.status <= 599\) return readBoundedOfflinePlus\(\) \?\? FREE_ACCESS;\s*clearOfflineEntitlementCache\(\);\s*return FREE_ACCESS;/);
});
test("invalid successful response clears cache and truthy strings are not verification", () => {
  assert.match(source, /if \(!payload \|\| \(payload\.tier !== "free" && payload\.tier !== "plus"\)\) \{\s*clearOfflineEntitlementCache\(\);\s*return FREE_ACCESS;/);
  assert.match(source, /verified: payload\.verified === true/);
  assert.doesNotMatch(source, /Boolean\(payload\.verified\)/);
});
