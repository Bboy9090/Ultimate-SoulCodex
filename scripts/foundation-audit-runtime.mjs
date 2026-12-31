import { spawnSync } from "node:child_process";

/** Authorization scope from governance/FOUNDATION-WEB-RELEASE-v1.md, not runtime evidence. */
export const nativeDistributionScope = {
  preparationAuthorization: {
    status: "authorized",
    recordedDate: "2026-08-15",
    scope: ["packaging", "signing", "archive", "tester", "store-validation preparation"],
  },
  nativeEvidence: "not_evaluated_by_this_audit",
  publication: "requires_separate_authorization_and_evidence",
};

/**
 * Run the actual local-profile unknown-time truth suite independently, even
 * when the verifier is called from node:test. Status alone is not proof:
 * inherited NODE_TEST_CONTEXT can cause a nested runner to exit zero without
 * executing its tests. Missing/empty/skipped/todo tests must fail closed.
 */
export function runFoundationLocalTruth(root) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const result = spawnSync(process.execPath, [
    "--import", "tsx", "--test", "--test-reporter=tap", "tests/foundation-local-truth-invariants.test.ts",
  ], { cwd: root, env, encoding: "utf8", timeout: 30_000 });
  const output = result.stdout ?? "";
  const count = Number(output.match(/^# tests (\d+)$/m)?.[1]);
  const passed = Number(output.match(/^# pass (\d+)$/m)?.[1]);
  const accepted = result.status === 0 && !result.error &&
    count >= 2 && passed === count &&
    /^# fail 0$/m.test(output) && /^# cancelled 0$/m.test(output) &&
    /^# skipped 0$/m.test(output) && /^# todo 0$/m.test(output);
  if (!accepted) console.error(result.stdout, result.stderr, result.error ?? "");
  return accepted;
}
