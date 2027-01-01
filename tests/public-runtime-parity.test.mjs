import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { evaluateRuntimeParity, inspectPublicRuntime, evaluateDeploymentAdmission, inspectDeploymentAdmission } from "../scripts/audit-public-runtime-parity.mjs";

const SHA = "d8c8fd6487f89ad23618faa101df3d1138a83947";
const OLD_SHA = "337f53abb1a9a1942a50b831a5b0a23c1f9e4c26";
const health = {
  status: "ok",
  appVersion: "4.1.0",
  releaseSha: SHA,
  apiContract: "foundation-v4",
  persistence: { mode: "postgres", durable: true, durableFeaturesAvailable: true },
};
const ready = {
  status: "ready",
  appVersion: "4.1.0",
  releaseSha: SHA,
  apiContract: "foundation-v4",
  persistence: { ready: true, mode: "postgres", durable: true, connected: true },
};
const evalWith = (options = {}) => evaluateRuntimeParity({
  expectedSha: SHA, health, ready, healthHttpStatus: 200, readyHttpStatus: 200, ...options,
});

test("a verified public source and readiness pair is current, but never store-qualified", () => {
  const result = evalWith();
  assert.equal(result.status, "CURRENT_READY");
  assert.equal(result.observedSha, SHA);
  assert.equal(result.railwayServiceIdentityQualified, false);
  assert.equal(result.appStoreBinaryQualified, false);
});

test("stale but healthy public runtime is not current release", () => {
  const result = evalWith({ expectedSha: OLD_SHA });
  assert.equal(result.status, "STALE_READY");
  assert.equal(result.observedSha, SHA);
  assert.equal(result.expectedSha, OLD_SHA);
});

test("invalid expected source SHA is incomplete, never inferred current", () => {
  for (const expectedSha of ["", "unknown", "d8c8fd64", null]) {
    assert.equal(evalWith({ expectedSha }).status, "INCOMPLETE");
  }
});

test("invalid public response or non-durable storage prevents a current verdict", () => {
  const cases = [
    { healthHttpStatus: 503 },
    { readyHttpStatus: 503 },
    { health: { ...health, releaseSha: "unknown" } },
    { health: { ...health, apiContract: "other" } },
    { health: { ...health, persistence: { mode: "memory", durable: false } } },
    { ready: { ...ready, releaseSha: OLD_SHA } },
    { ready: { ...ready, persistence: { ready: false } } },
    { ready: { ...ready, persistence: { ...ready.persistence, mode: "memory" } } },
    { ready: { ...ready, persistence: { ...ready.persistence, connected: false } } },
    { ready: { ...ready, persistence: { ...ready.persistence, durable: false } } },
    { health: { ...health, persistence: { ...health.persistence, durableFeaturesAvailable: false } } },
    { ready: { ...ready, appVersion: "4.1.2" } },
    { health: null },
    { ready: null },
  ];
  for (const item of cases) {
    assert.equal(evalWith(item).status, "INCOMPLETE", JSON.stringify(item));
  }
});

test("public inspector accepts only JSON and preserves both exact endpoint URLs", async () => {
  const calls = [];
  const result = await inspectPublicRuntime(SHA, async (url, options) => {
    calls.push({ url, options });
    const payload = url.endsWith("/health") ? health : ready;
    return new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } });
  });
  assert.equal(result.status, "CURRENT_READY");
  assert.equal(result.publicBase, "https://soulcodex.up.railway.app");
  assert.deepEqual(calls.map((x) => x.url).sort(), [
    "https://soulcodex.up.railway.app/health",
    "https://soulcodex.up.railway.app/ready",
  ]);
  assert.ok(calls.every((x) => x.options.redirect === "error"));
});

test("HTML SPA fallback, network errors, redirects, and malformed JSON never qualify", async () => {
  const cases = [
    async () => new Response("<html>app</html>", { status: 200, headers: { "content-type": "text/html" } }),
    async () => { throw Error("offline"); },
    async () => new Response("broken JSON", { status: 200, headers: { "content-type": "application/json" } }),
  ];
  for (const fetchImpl of cases) {
    const result = await inspectPublicRuntime(SHA, fetchImpl);
    assert.equal(result.status, "INCOMPLETE");
    assert.equal(result.observedSha, null);
  }
});

test("the scheduled workflow is read-only and does not fetch live websites in a PR", () => {
  const workflow = readFileSync(new URL("../.github/workflows/public-runtime-parity.yml", import.meta.url), "utf8");
  assert.ok(workflow.includes('cron: "37 15 * * 1"'));
  assert.ok(workflow.includes("workflow_dispatch:"));
  assert.ok(workflow.includes("permissions:\n  contents: read"));
  assert.ok(workflow.includes("if: github.event_name != 'pull_request'"));
  assert.ok(workflow.includes("retention-days: 30"));
  for (const forbidden of ["id-token: write", "deploy", "railway up", "AWS_ACCESS_KEY_ID"]) {
    assert.equal(workflow.includes(forbidden), false, forbidden);
  }
});

const admitWith = (options = {}) => evaluateDeploymentAdmission({
  expectedSha: SHA, deploymentSha: SHA, expectedVersion: "4.1.0", health, ready,
  healthHttpStatus: 200, readyHttpStatus: 200, ...options,
});

test("matching independently supplied deployment, runtime, and readiness admit only consistency", () => {
  const result = admitWith();
  assert.equal(result.status, "ADMITTED");
  assert.deepEqual(result.reasons, []);
  assert.equal(result.deploymentSha, SHA);
  assert.equal(result.observedHealthSha, SHA);
  assert.equal(result.observedReadySha, SHA);
  assert.equal(result.publicParityStatus, "CURRENT_READY");
  assert.equal(result.railwayServiceIdentityQualified, false);
  assert.equal(result.appStoreBinaryQualified, false);
  assert.equal(result.scope, "deployment_identity_and_readiness_consistency_only");
});

test("exact historical staging discrepancy is blocked even though both endpoint statuses are ready", () => {
  const candidate = "349f20226372560163a655ba82551f1fbf67bab3";
  const provider = "a19ffc0c1d030f1811fbda9a9581b5503b524942";
  const runtime = "5b3a40cd202285cd7c1e9deefde901418ca7ea4f";
  const result = admitWith({
    expectedSha: candidate, deploymentSha: provider, expectedVersion: "4.1.3",
    health: { ...health, releaseSha: runtime, appVersion: "4.1.3" },
    ready: { ...ready, releaseSha: runtime, appVersion: "4.1.3" },
  });
  assert.equal(result.status, "BLOCKED");
  assert.equal(result.publicParityStatus, "STALE_READY");
  assert.deepEqual(result.reasons, [
    "DEPLOYMENT_SHA_DIFFERS_FROM_EXPECTED",
    "RUNTIME_SHA_DIFFERS_FROM_EXPECTED",
    "DEPLOYMENT_RUNTIME_SHA_CONFLICT",
  ]);
});

test("matching runtime alone, stale provider, or missing deployment metadata cannot admit", () => {
  for (const deploymentSha of ["", "unknown", SHA.slice(0, 7), undefined, OLD_SHA]) {
    const result = admitWith({ deploymentSha });
    assert.equal(result.publicParityStatus, "CURRENT_READY");
    assert.equal(result.status, "BLOCKED");
    assert.ok(result.reasons.includes(deploymentSha === OLD_SHA
      ? "DEPLOYMENT_RUNTIME_SHA_CONFLICT" : "INVALID_DEPLOYMENT_SHA"));
  }
});

test("stale ready identity, version drift, wrong contract and absent durable Postgres are blocked", () => {
  const cases = [
    [{ ready: { ...ready, releaseSha: OLD_SHA } }, "HEALTH_READY_SHA_CONFLICT"],
    [{ ready: { ...ready, appVersion: "4.1.3" } }, "HEALTH_READY_VERSION_CONFLICT"],
    [{ expectedVersion: "4.1.3" }, "RUNTIME_VERSION_DIFFERS_FROM_EXPECTED"],
    [{ ready: { ...ready, apiContract: "other" } }, "READY_UNQUALIFIED"],
    [{ ready: { ...ready, persistence: { ...ready.persistence, mode: "memory" } } }, "READY_UNQUALIFIED"],
    [{ ready: null, readyHttpStatus: 404 }, "READY_UNQUALIFIED"],
    [{ ready: { ...ready, status: "not_ready", persistence: { ...ready.persistence, ready: false } }, readyHttpStatus: 503 }, "READY_UNQUALIFIED"],
  ];
  for (const [options, reason] of cases) {
    const result = admitWith(options);
    assert.equal(result.status, "BLOCKED", reason);
    assert.ok(result.reasons.includes(reason), JSON.stringify(result));
  }
});

function sendJson(res, payload, status = 200) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(payload));
}

async function withFixture(handler, run) {
  const calls = [];
  const server = createServer((req, res) => {
    calls.push({ path: req.url, method: req.method, authorization: req.headers.authorization, cookie: req.headers.cookie });
    handler(req, res);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    return await run(`http://127.0.0.1:${server.address().port}`, calls);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
}

const inspectFixture = (baseUrl, options = {}) => inspectDeploymentAdmission({
  baseUrl, expectedSha: SHA, deploymentSha: SHA, expectedVersion: "4.1.0", ...options,
});

test("actual loopback HTTP exercises the two read-only endpoint requests, no auth or cookies", async () => {
  await withFixture((req, res) => sendJson(res, req.url === "/health" ? health : ready), async (base, calls) => {
    const result = await inspectFixture(base);
    assert.equal(result.status, "ADMITTED");
    assert.deepEqual(calls.sort((a, b) => a.path.localeCompare(b.path)), [
      { path: "/health", method: "GET", authorization: undefined, cookie: undefined },
      { path: "/ready", method: "GET", authorization: undefined, cookie: undefined },
    ]);
  });
});

test("actual HTTP missing, malformed, oversized, redirected, timed-out, and not-ready responses fail closed", async () => {
  const cases = [
    [(_req, res) => res.writeHead(404).end("missing"), "READY_UNQUALIFIED"],
    [(_req, res) => res.writeHead(200, { "content-type": "application/json" }).end("invalid JSON"), "READY_UNQUALIFIED"],
    [(_req, res) => res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ ...ready, padding: "x".repeat(20_000) })), "READY_UNQUALIFIED"],
    [(_req, res) => res.writeHead(302, { location: "/redirect-target" }).end(), "READY_UNQUALIFIED"],
    [(_req, res) => sendJson(res, { ...ready, status: "not_ready", persistence: { ...ready.persistence, ready: false } }, 503), "READY_UNQUALIFIED"],
  ];
  for (const [respond, reason] of cases) {
    await withFixture((req, res) => {
      if (req.url === "/health") sendJson(res, health);
      else respond(req, res);
    }, async (base, calls) => {
      const result = await inspectFixture(base);
      assert.equal(result.status, "BLOCKED");
      assert.ok(result.reasons.includes(reason));
      assert.deepEqual(calls.map((c) => c.path).sort(), ["/health", "/ready"]);
    });
  }
  await withFixture((req, res) => {
    if (req.url === "/health") sendJson(res, health);
    // Keep /ready unfinished to exercise the actual deadline.
  }, async (base) => {
    const result = await inspectFixture(base, { timeoutMs: 80 });
    assert.equal(result.status, "BLOCKED");
    assert.equal(result.readyHttpStatus, null);
    assert.ok(result.reasons.includes("READY_UNQUALIFIED"));
  });
});

test("invalid inputs are rejected before network requests; no secrets in the origin", async () => {
  let requests = 0;
  const stub = async () => { requests += 1; throw new Error("unexpected request"); };
  const input = { baseUrl: "https://example.test", expectedSha: SHA, deploymentSha: SHA };
  for (const options of [
    { baseUrl: "https://user:pass@example.test" },
    { baseUrl: "https://example.test?token=not-allowed" },
    { baseUrl: "https://example.test/subpath" },
    { baseUrl: "http://example.test" },
    { expectedSha: "unknown" },
    { deploymentSha: undefined },
    { expectedVersion: "unvalidated value" },
    { timeoutMs: 60_000 },
  ]) {
    await assert.rejects(inspectDeploymentAdmission({ ...input, ...options }, stub));
  }
  assert.equal(requests, 0);
});

async function runAdmissionCli(base, provider) {
  const child = spawn(process.execPath, [
    "scripts/audit-public-runtime-parity.mjs", "--admit",
    "--base-url", base, "--expected-sha", SHA, "--deployment-sha", provider,
    "--expected-version", "4.1.0",
  ], { stdio: ["ignore", "pipe", "pipe"] });
  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (chunk) => { stdout += chunk; });
  child.stderr.on("data", (chunk) => { stderr += chunk; });
  const [code] = await once(child, "close");
  return { code, report: JSON.parse(stdout), stderr };
}

test("actual admission CLI exits nonzero on independently observed source conflict", async () => {
  await withFixture((req, res) => sendJson(res, req.url === "/health" ? health : ready), async (base) => {
    const pass = await runAdmissionCli(base, SHA);
    assert.equal(pass.code, 0, pass.stderr);
    assert.equal(pass.report.status, "ADMITTED");
    const blocked = await runAdmissionCli(base, OLD_SHA);
    assert.equal(blocked.code, 1, blocked.stderr);
    assert.equal(blocked.report.status, "BLOCKED");
    assert.ok(blocked.report.reasons.includes("DEPLOYMENT_RUNTIME_SHA_CONFLICT"));
  });
});
