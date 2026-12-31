import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = fileURLToPath(new URL("../", import.meta.url));
const auditPath = "scripts/verify-foundation-codebuild.mjs";
const webAuditPath = "scripts/verify-foundation-web-rc.mjs";
const runtimeTest = "tests/foundation-local-truth-invariants.test.ts";
const auditSource = [auditPath, webAuditPath].map((path) => readFileSync(join(root, path), "utf8")).join("\n");
const sourcePaths = [...new Set(Array.from(auditSource.matchAll(/\bread\("([^"]+)"\)/g), (match) => match[1]))];

type AuditReceipt = {
  passed: boolean;
  totalChecks: number;
  checks: Array<{ id: string; passed: boolean }>;
  deferredByOwner?: string[];
  nativeDistributionScope?: {
    preparationAuthorization: { status: string; recordedDate: string };
    nativeEvidence: string;
    publication: string;
  };
};

function runAudit(cwd: string, script = auditPath) {
  const result = spawnSync(process.execPath, [script], { cwd, encoding: "utf8", timeout: 45_000 });
  assert.equal(result.error, undefined, String(result.error));
  assert.notEqual(result.status, null, result.stderr);
  const receipt = JSON.parse(result.stdout) as AuditReceipt;
  return { receipt, status: result.status, stderr: result.stderr, failedIds: receipt.checks.filter((row) => !row.passed).map((row) => row.id) };
}

// Copy source into a throwaway fixture; the original checkout and dependencies
// remain unchanged. The real production generator/test run from copied sources,
// while the already installed and compiled workspace dependencies are reused.
function withFixture(fn: (fixture: string) => void) {
  const fixture = mkdtempSync(join(tmpdir(), "foundation-codebuild-audit-"));
  try {
    for (const path of ["client", "shared"]) cpSync(join(root, path), join(fixture, path), { recursive: true });
    for (const path of [...sourcePaths, auditPath, webAuditPath, "scripts/foundation-audit-runtime.mjs", runtimeTest, "package.json", "tsconfig.json"]) {
      const target = join(fixture, path);
      mkdirSync(dirname(target), { recursive: true });
      copyFileSync(join(root, path), target);
    }
    symlinkSync(join(root, "node_modules"), join(fixture, "node_modules"), "junction");
    fn(fixture);
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
}

function replaceOnce(fixture: string, file: string, before: string, after: string) {
  const path = join(fixture, file);
  const original = readFileSync(path, "utf8");
  assert.equal(original.split(before).length - 1, 1, `mutation target must occur exactly once in ${file}`);
  writeFileSync(path, original.replace(before, after));
}

function assertRejected(fixture: string, id: string) {
  const result = runAudit(fixture);
  assert.equal(result.status, 1, result.stderr);
  assert.equal(result.receipt.passed, false);
  assert.deepEqual(result.failedIds, [id], result.stderr);
  return result;
}

test("CodeBuild's actual audit passes all established invariant IDs with current disclosures and real unknown-time runtime", () => {
  const result = runAudit(root);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.receipt.passed, true);
  assert.equal(result.receipt.totalChecks, 36);
  assert.equal(new Set(result.receipt.checks.map((row) => row.id)).size, 36);
  for (const id of ["PRIVACY-03", "TRUTH-02", "COMPAT-03", "CI-02"]) {
    assert.equal(result.receipt.checks.find((row) => row.id === id)?.passed, true, id);
  }
});

test("CodeBuild rejects a fixture that drops its limited online verification payload disclosure", () => withFixture((fixture) => {
  replaceOnce(fixture, "client/src/pages/local-first-input-form.tsx",
    "Soul Codex sends only birth date, optional birth time, birthplace timezone, and available coordinates to the evidence endpoint.",
    "Online verification sends information to a server.");
  assertRejected(fixture, "PRIVACY-03");
}));

test("CodeBuild rejects a fixture that removes model probability and measurement limitations", () => withFixture((fixture) => {
  replaceOnce(fixture, "client/src/pages/CompatibilityExplorerPage.tsx",
    "not percentages, probabilities, or measured relationship outcomes", "displayed relationship scores");
  assertRejected(fixture, "COMPAT-03");
}));

test("CodeBuild rejects removal of the visible unknown-time disclosure", () => withFixture((fixture) => {
  replaceOnce(fixture, "client/src/pages/local-first-input-form.tsx",
    "Leave this blank if you do not know it. Exact time unlocks time-sensitive calculation candidates; it is never invented.",
    "Enter an exact birth time.");
  assertRejected(fixture, "TRUTH-02");
}));

test("CodeBuild runs the real local truth test and rejects invented midnight for unknown birth time", () => withFixture((fixture) => {
  replaceOnce(fixture, "client/src/lib/foundationOfflineCodex.ts",
    "birthTime: input.birthTime || null,", 'birthTime: input.birthTime || "00:00",');
  const result = assertRejected(fixture, "TRUTH-02");
  assert.match(result.stderr, /not ok \d+ - unknown time remains explicit from schema through generated narrative/);
  assert.match(result.stderr, /00:00/);
}));

test("CodeBuild fails closed when the independent runtime suite is missing in the fixture", () => withFixture((fixture) => {
  rmSync(join(fixture, runtimeTest));
  assertRejected(fixture, "TRUTH-02");
}));


test("both invariant receipts distinguish reopened native preparation from evidence and publication", () => {
  for (const [script, checks] of [[auditPath, 36], [webAuditPath, 38]] as const) {
    const result = runAudit(root, script);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.receipt.totalChecks, checks);
    assert.equal(result.receipt.passed, true);
    assert.equal(result.receipt.deferredByOwner, undefined, "obsolete deferral must not misrepresent the current native scope");
    assert.equal(result.receipt.nativeDistributionScope?.preparationAuthorization.status, "authorized");
    assert.equal(result.receipt.nativeDistributionScope?.preparationAuthorization.recordedDate, "2026-08-15");
    assert.equal(result.receipt.nativeDistributionScope?.nativeEvidence, "not_evaluated_by_this_audit");
    assert.equal(result.receipt.nativeDistributionScope?.publication, "requires_separate_authorization_and_evidence");
  }
});

function assertWebTruthRejected(fixture: string) {
  const result = runAudit(fixture, webAuditPath);
  assert.equal(result.status, 1, result.stderr);
  assert.equal(result.receipt.passed, false);
  assert.deepEqual(result.failedIds, ["TRUTH-01", "TRUTH-02"]);
  return result;
}

test("canonical web audit rejects actual invented birth time in a nested test context", () => withFixture((fixture) => {
  replaceOnce(fixture, "client/src/lib/foundationOfflineCodex.ts",
    "birthTime: input.birthTime || null,", 'birthTime: input.birthTime || "00:00",');
  const result = assertWebTruthRejected(fixture);
  assert.match(result.stderr, /not ok \d+ - unknown time remains explicit from schema through generated narrative/);
}));

test("both audits reject a present but empty runtime proof suite", () => withFixture((fixture) => {
  writeFileSync(join(fixture, runtimeTest), "// Intentionally empty isolated negative fixture.\n");
  assertRejected(fixture, "TRUTH-02");
  assertWebTruthRejected(fixture);
}));

test("canonical web audit rejects missing runtime proof suite", () => withFixture((fixture) => {
  rmSync(join(fixture, runtimeTest));
  assertWebTruthRejected(fixture);
}));
