import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

/**
 * vitest is not a dependency and no workflow runs it. A test file that imports
 * it fails at module resolution under `node --import tsx --test`, so none of its
 * assertions execute. These files were written that way and have since drifted
 * from the product (2026-12-04 audit: reviving them as-is gives 10 failures). They
 * stay listed here until each one is reconciled with the current product and
 * moved to node:test with ./support/expect. The list may only shrink.
 */
const KNOWN_DRIFTED_VITEST_CONTRACTS = new Set([
  "clarity-reading-route-contract.test.ts",
  "compatibility-claims-contract.test.ts",
  "depth-engine.test.ts",
  "human-depth-surfaces.test.ts",
  "human-depth.test.ts",
  "v4-recording-regressions.test.ts",
]);

const importsVitest = /from\s+["']vitest["']/;

test("no new test file depends on the uninstalled vitest runner", () => {
  const dir = new URL("./", import.meta.url);
  const offenders = readdirSync(dir)
    .filter((name) => /\.test\.(ts|mjs|js)$/.test(name))
    .filter((name) => importsVitest.test(readFileSync(new URL(name, dir), "utf8")));
  assert.deepEqual(offenders.filter((name) => !KNOWN_DRIFTED_VITEST_CONTRACTS.has(name)), []);
  for (const name of KNOWN_DRIFTED_VITEST_CONTRACTS) {
    assert.ok(offenders.includes(name), `${name} no longer imports vitest; remove it from the drifted list`);
  }
});

test("vitest is still absent, so the drifted list describes tests that cannot run", () => {
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  assert.equal(pkg.dependencies?.vitest, undefined);
  assert.equal(pkg.devDependencies?.vitest, undefined);
});
