import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  checkBackendDiagnostics,
  describeProductionEntitlementEvidence,
  DIAGNOSTIC_RESOLUTION_MAX_AGE_MS,
  pendingBackendDiagnosticCheck,
} from "../client/src/lib/diagnosticsEvidence";
import type { ProductAccessResponse } from "../client/src/hooks/useProductAccess";

const diagnostics = readFileSync("client/src/pages/DiagnosticsPage.tsx", "utf8");

test("billing qualification diagnostics expose provider readiness and entitlement state", () => {
  for (const marker of [
    "billing-qualification-diagnostics",
    "Provider readiness without payment secrets",
    "Server verifier",
    "Monthly catalog",
    "Annual catalog",
    "Production subscription entitlement",
    "Current tier",
    "Entitlement source",
    "Last verification",
  ]) {
    assert.match(diagnostics, new RegExp(marker));
  }
});

test("billing diagnostics use provider-localized native product prices when available", () => {
  assert.match(diagnostics, /loadNativeBillingCatalog/);
  assert.match(diagnostics, /loadNativeBillingProducts/);
  assert.match(diagnostics, /monthlyDisplayPrice/);
  assert.match(diagnostics, /annualDisplayPrice/);
});

test("billing diagnostics never render raw provider evidence or payment secrets", () => {
  assert.doesNotMatch(
    diagnostics,
    /{[^\n}]*(transactionId|purchaseToken|signedTransaction|identityToken|accessToken|refreshToken|cardNumber|cvc|cvv)[^\n}]*}/i,
  );
  assert.match(diagnostics, /Transaction IDs, purchase tokens, signed payloads, card data, and provider secrets are never rendered here/);
});

test("diagnostics explicitly refuse to equate configuration with purchase qualification", () => {
  assert.match(diagnostics, /configuration evidence only/);
  assert.match(diagnostics, /A provider subscription entitlement is not payment settlement or lifecycle proof/);
  assert.match(diagnostics, /real sandbox\/TestFlight\/internal-test evidence/);
  assert.match(diagnostics, /before production activation/);
});


test("iOS diagnostics visibly distinguish qualification mode from normal production billing", () => {
  assert.match(diagnostics, /Qualification path/);
  assert.match(diagnostics, /TestFlight sandbox qualification active/);
  assert.match(diagnostics, /normal production path/);
  assert.match(diagnostics, /catalog\.qualificationMode/);
});


const now = Date.parse("2026-12-31T12:00:00Z");
const date = (offset: number) => new Date(now + offset).toISOString();
type Access = Pick<ProductAccessResponse, "tier" | "source" | "verified" | "plan" | "status" | "expiresAt" | "lastVerifiedAt" | "resolvedAt" | "offlineCache">;
const fresh = { isFetching: false, isStale: false, isError: false };
const providerAccess: Access = {
  tier: "plus",
  source: "stripe",
  verified: true,
  plan: "monthly",
  status: "active",
  expiresAt: date(86_400_000),
  lastVerifiedAt: date(-86_400_000),
  resolvedAt: date(-1_000),
  offlineCache: false,
};

function describe(change: Partial<Access> = {}, queryChange: Partial<typeof fresh> = {}) {
  return describeProductionEntitlementEvidence({ ...providerAccess, ...change }, { ...fresh, ...queryChange }, now);
}

test("fresh production provider entitlement is evidence, never proof of a paid transaction or lifecycle", () => {
  for (const [source, provider] of [["stripe", "Stripe"], ["apple", "Apple"], ["google_play", "Google Play"]] as const) {
    for (const plan of ["monthly", "annual"] as const) {
      for (const status of ["active", "trialing", "grace_period", "canceled_pending_expiry"] as const) {
        const result = describe({ source, plan, status });
        assert.equal(result.ok, true, `${provider}/${plan}/${status}`);
        assert.ok(result.detail.includes(`${provider} · ${plan} · ${status}`));
        assert.match(result.detail, /not payment or lifecycle proof/);
      }
    }
  }
});

test("owner lifetime access and expiring complimentary grants never impersonate production subscription evidence", () => {
  for (const [source, status, expiresAt] of [
    ["owner", "complimentary_lifetime", null],
    ["complimentary", "complimentary_time_limited", date(86_400_000)],
  ] as const) {
    const result = describe({ source, status, expiresAt, plan: null });
    assert.equal(result.ok, false);
    assert.match(result.detail, /complimentary access · not a purchase/);
    // Even a mislabeled provider-like plan and status cannot promote these sources.
    assert.equal(describe({ source }).ok, false);
  }
});

test("offline cache, ongoing refresh, stale or errored access queries are not fresh production entitlement evidence", () => {
  assert.match(describe({ offlineCache: true }).detail, /Cached prior access/);
  assert.equal(describe({ offlineCache: true }).ok, false);
  assert.match(describe({}, { isFetching: true }).detail, /Checking current server entitlement/);
  assert.match(describe({}, { isStale: true }).detail, /stale or unavailable/);
  assert.match(describe({}, { isError: true }).detail, /stale or unavailable/);
  for (const flag of ["isFetching", "isStale", "isError"] as const) {
    assert.equal(describe({}, { [flag]: true }).ok, false, flag);
  }
  assert.equal(describe({ resolvedAt: date(-DIAGNOSTIC_RESOLUTION_MAX_AGE_MS - 1) }).ok, false);
  assert.equal(describe({ resolvedAt: date(61_000) }).ok, false);
});

test("free, unverified, unknown, expired or malformed entitlement details cannot appear verified", () => {
  const cases: Partial<Access>[] = [
    { tier: "free" }, { verified: false }, { source: "free" }, { plan: null }, { status: null },
    { status: "expired" }, { status: "revoked" }, { status: "refunded" }, { status: "account_hold" },
    { expiresAt: null }, { expiresAt: "invalid" }, { expiresAt: date(0) }, { expiresAt: date(-1) },
    { resolvedAt: null }, { resolvedAt: "invalid" }, { lastVerifiedAt: null }, { lastVerifiedAt: "invalid" },
    { lastVerifiedAt: date(90_000) },
  ];
  for (const change of cases) assert.equal(describe(change).ok, false, JSON.stringify(change));
});

const jsonResponse = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status });
const backend = {
  status: "ok",
  appVersion: "4.1.0",
  releaseSha: "fixture-previous-sha",
  apiContract: "foundation-v4",
};

test("backend check reads both no-store endpoints and only reports a checkedAt for the current result", async () => {
  const calls: Array<{url: string; cache?: RequestCache}> = [];
  const result = await checkBackendDiagnostics(async (url, init) => {
    calls.push({ url, cache: init?.cache });
    return url === "/health" ? jsonResponse(backend) : jsonResponse({ ok: true, apiContract: "foundation-v4" });
  }, "foundation-v4", () => new Date(now));
  assert.deepEqual(calls, [
    { url: "/health", cache: "no-store" },
    { url: "/api/compatibility/ping", cache: "no-store" },
  ]);
  assert.deepEqual(result, {
    loading: false, error: "", backend, compatibilityOk: true, checkedAt: date(0),
  });
  const mismatch = await checkBackendDiagnostics(async (url) =>
    url === "/health" ? jsonResponse(backend) : jsonResponse({ ok: true, apiContract: "other-contract" }),
    "foundation-v4", () => new Date(now));
  assert.equal(mismatch.compatibilityOk, false);
});

test("rechecking or failing either diagnostic fetch clears prior SHA, compatibility, and checkedAt", async () => {
  const previous = await checkBackendDiagnostics(async (url) =>
    url === "/health" ? jsonResponse(backend) : jsonResponse({ ok: true, apiContract: "foundation-v4" }),
    "foundation-v4", () => new Date(now));
  assert.equal(previous.backend?.releaseSha, backend.releaseSha);
  const pending = pendingBackendDiagnosticCheck();
  assert.deepEqual(pending, { loading: true, error: "", backend: null, compatibilityOk: null, checkedAt: null });

  for (const fetcher of [
    async () => { throw new Error("offline"); },
    async () => jsonResponse({ status: "error" }, 503),
    async () => new Response("not-json"),
    async () => jsonResponse({ status: "bad" }),
    async (url: string) => {
      if (url === "/health") return jsonResponse(backend);
      throw new Error("compatibility connection lost");
    },
  ]) {
    const failed = await checkBackendDiagnostics(fetcher, "foundation-v4", () => new Date(now + 1000));
    assert.equal(failed.loading, false);
    assert.ok(failed.error);
    assert.equal(failed.backend, null);
    assert.equal(failed.compatibilityOk, null);
    assert.equal(failed.checkedAt, null);
  }
});

test("Diagnostics current entitlement and backend states use tested helpers, recheck access, and hide stale sandbox evidence", () => {
  assert.match(diagnostics, /describeProductionEntitlementEvidence\(access, accessQuery\)/);
  assert.match(diagnostics, /ok=\{entitlementEvidence\.ok\}/);
  assert.match(diagnostics, /detail=\{entitlementEvidence\.detail\}/);
  assert.match(diagnostics, /void accessQuery\.refetch\(\)/);
  assert.match(diagnostics, /setState\(pendingBackendDiagnosticCheck\(\)\)/);
  assert.match(diagnostics, /checkBackendDiagnostics\(apiFetch, client\.expectedApiContract\)/);
  assert.match(diagnostics, /if \(!cancelled\) setState\(result\)/);
  assert.match(diagnostics, /!billing\.loading && !billing\.error && billing\.qualificationMode/);
  assert.match(diagnostics, /This reads a persisted sandbox verification result after relaunch or restore/);
  assert.match(diagnostics, /It is not a production Plus entitlement and does not unlock paid features/);
  assert.doesNotMatch(diagnostics, /label="Paid entitlement evidence"/);
});
