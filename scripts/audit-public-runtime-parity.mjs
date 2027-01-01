import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const PUBLIC_BASE = "https://soulcodex.up.railway.app";
const EXPECTED_API_CONTRACT = "foundation-v4";
const FULL_SHA = /^[0-9a-f]{40}$/i;
const APP_VERSION = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)*$/;
const MAX_RESPONSE_BYTES = 16 * 1024;
const MAX_TIMEOUT_MS = 15_000;

function normalizeSha(value) {
  return typeof value === "string" && FULL_SHA.test(value) ? value.toLowerCase() : null;
}

function normalizeVersion(value) {
  return typeof value === "string" && value.length <= 80 && APP_VERSION.test(value) ? value : null;
}

export function evaluateRuntimeParity({ expectedSha, health, ready, healthHttpStatus, readyHttpStatus }) {
  const expected = normalizeSha(expectedSha);
  const healthSha = normalizeSha(health?.releaseSha);
  const readySha = normalizeSha(ready?.releaseSha);
  const healthVersion = normalizeVersion(health?.appVersion);
  const readyVersion = normalizeVersion(ready?.appVersion);
  const healthValid = healthHttpStatus === 200 &&
    health?.status === "ok" &&
    healthSha !== null &&
    healthVersion !== null &&
    health.apiContract === EXPECTED_API_CONTRACT &&
    health?.persistence?.mode === "postgres" &&
    health?.persistence?.durable === true &&
    health?.persistence?.durableFeaturesAvailable === true;
  const readyValid = readyHttpStatus === 200 &&
    ready?.status === "ready" &&
    readySha !== null &&
    readySha === healthSha &&
    readyVersion !== null &&
    readyVersion === healthVersion &&
    ready?.apiContract === EXPECTED_API_CONTRACT &&
    ready?.persistence?.mode === "postgres" &&
    ready?.persistence?.durable === true &&
    ready?.persistence?.connected === true &&
    ready?.persistence?.ready === true;
  // Keep malformed/unavailable payloads distinct from a known stale runtime.
  const status = !expected || !healthValid || !readyValid
    ? "INCOMPLETE"
    : healthSha === expected ? "CURRENT_READY" : "STALE_READY";
  return {
    status,
    expectedSha: expected,
    observedSha: healthValid ? healthSha : null,
    healthHttpStatus,
    readyHttpStatus,
    healthValid,
    readyValid,
    apiContract: healthValid ? health.apiContract : null,
    persistenceMode: healthValid ? health.persistence.mode : null,
    // Public endpoints cannot prove the Railway service's builder override
    // or App Store/Play Console release provenance.
    railwayServiceIdentityQualified: false,
    appStoreBinaryQualified: false,
  };
}

// The provider/deployment SHA must come from a separate authorized platform
// observation, not from /health, /ready, an environment fallback, or a branch
// name. This gate checks consistency; even a pass is not binary attestation.
export function evaluateDeploymentAdmission(options) {
  const { expectedSha, deploymentSha, expectedVersion, health, ready } = options;
  const parity = evaluateRuntimeParity(options);
  const observedDeploymentSha = normalizeSha(deploymentSha);
  const healthSha = normalizeSha(health?.releaseSha);
  const readySha = normalizeSha(ready?.releaseSha);
  const healthVersion = normalizeVersion(health?.appVersion);
  const readyVersion = normalizeVersion(ready?.appVersion);
  const requestedVersion = normalizeVersion(expectedVersion);
  const reasons = [];
  if (!parity.expectedSha) reasons.push("INVALID_EXPECTED_SHA");
  if (!observedDeploymentSha) reasons.push("INVALID_DEPLOYMENT_SHA");
  if (expectedVersion !== undefined && !requestedVersion) reasons.push("INVALID_EXPECTED_VERSION");
  if (!parity.healthValid) reasons.push("HEALTH_UNQUALIFIED");
  if (!parity.readyValid) reasons.push("READY_UNQUALIFIED");
  if (parity.expectedSha && observedDeploymentSha && observedDeploymentSha !== parity.expectedSha) {
    reasons.push("DEPLOYMENT_SHA_DIFFERS_FROM_EXPECTED");
  }
  if (parity.expectedSha && [healthSha, readySha].some((sha) => sha && sha !== parity.expectedSha)) {
    reasons.push("RUNTIME_SHA_DIFFERS_FROM_EXPECTED");
  }
  if (observedDeploymentSha && [healthSha, readySha].some((sha) => sha && sha !== observedDeploymentSha)) {
    reasons.push("DEPLOYMENT_RUNTIME_SHA_CONFLICT");
  }
  if (healthSha && readySha && healthSha !== readySha) reasons.push("HEALTH_READY_SHA_CONFLICT");
  if (healthVersion && readyVersion && healthVersion !== readyVersion) reasons.push("HEALTH_READY_VERSION_CONFLICT");
  if (requestedVersion && [healthVersion, readyVersion].some((version) => version && version !== requestedVersion)) {
    reasons.push("RUNTIME_VERSION_DIFFERS_FROM_EXPECTED");
  }
  return {
    ...parity,
    status: reasons.length === 0 ? "ADMITTED" : "BLOCKED",
    publicParityStatus: parity.status,
    reasons,
    deploymentSha: observedDeploymentSha,
    deploymentShaEvidence: "operator_supplied_independent_metadata_required",
    observedHealthSha: healthSha,
    observedReadySha: readySha,
    expectedVersion: requestedVersion,
    observedHealthVersion: healthVersion,
    observedReadyVersion: readyVersion,
    // Deliberately does not promote the public report's provenance fields.
    scope: "deployment_identity_and_readiness_consistency_only",
  };
}

function validateBaseUrl(baseUrl) {
  let url;
  try { url = new URL(baseUrl); } catch { throw new Error("A valid origin is required"); }
  const loopback = url.hostname === "127.0.0.1" || url.hostname === "[::1]";
  if ((url.protocol !== "https:" && !(url.protocol === "http:" && loopback)) ||
      url.username || url.password || url.search || url.hash || url.pathname !== "/") {
    throw new Error("Use an HTTPS origin without credentials, path, query, or fragment (HTTP only for loopback fixtures)");
  }
  return url.origin;
}

async function readBoundedJson(response) {
  const mediaType = response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  const rawLength = response.headers.get("content-length");
  if (mediaType !== "application/json" ||
      (rawLength !== null && (!/^\d+$/.test(rawLength) || Number(rawLength) > MAX_RESPONSE_BYTES))) {
    if (response.body) void response.body.cancel().catch(() => {});
    return null;
  }
  if (!response.body) return null;
  const reader = response.body.getReader();
  const chunks = [];
  let length = 0;
  let complete = false;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) { complete = true; break; }
      length += value.byteLength;
      if (length > MAX_RESPONSE_BYTES) return null;
      chunks.push(value);
    }
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks, length)));
  } catch {
    return null;
  } finally {
    if (!complete) void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

async function inspectEndpoints(base, fetchImpl, timeoutMs) {
  const get = async (route) => {
    try {
      const response = await fetchImpl(`${base}${route}`, {
        method: "GET",
        headers: { Accept: "application/json", "User-Agent": "SoulCodex-Public-Release-Parity/1.0", "Cache-Control": "no-cache" },
        credentials: "omit",
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(timeoutMs),
      });
      return { status: response.status, payload: await readBoundedJson(response) };
    } catch {
      return { status: null, payload: null };
    }
  };
  const [health, ready] = await Promise.all([get("/health"), get("/ready")]);
  return {
    health: health.payload,
    ready: ready.payload,
    healthHttpStatus: health.status,
    readyHttpStatus: ready.status,
  };
}

export async function inspectPublicRuntime(expectedSha, fetchImpl = fetch) {
  const checkedAt = new Date().toISOString();
  return {
    checkedAt,
    source: "public_read_only",
    publicBase: PUBLIC_BASE,
    ...evaluateRuntimeParity({ expectedSha, ...await inspectEndpoints(PUBLIC_BASE, fetchImpl, MAX_TIMEOUT_MS) }),
  };
}

export async function inspectDeploymentAdmission({ baseUrl, expectedSha, deploymentSha, expectedVersion, timeoutMs = MAX_TIMEOUT_MS }, fetchImpl = fetch) {
  const base = validateBaseUrl(baseUrl);
  if (!normalizeSha(expectedSha) || !normalizeSha(deploymentSha) ||
      (expectedVersion !== undefined && !normalizeVersion(expectedVersion))) {
    throw new Error("Full expected and independent deployment SHAs plus an optional valid version are required");
  }
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > MAX_TIMEOUT_MS) {
    throw new Error("Invalid request timeout");
  }
  const checkedAt = new Date().toISOString();
  return {
    checkedAt,
    source: "public_read_only_with_supplied_deployment_metadata",
    publicBase: base,
    ...evaluateDeploymentAdmission({
      expectedSha, deploymentSha, expectedVersion,
      ...await inspectEndpoints(base, fetchImpl, timeoutMs),
    }),
  };
}

function parseAdmissionArgs(args) {
  const names = {
    "--base-url": "baseUrl",
    "--expected-sha": "expectedSha",
    "--deployment-sha": "deploymentSha",
    "--expected-version": "expectedVersion",
  };
  const parsed = {};
  for (let index = 0; index < args.length; index += 2) {
    const name = Object.hasOwn(names, args[index]) ? names[args[index]] : null;
    const value = args[index + 1];
    if (!name || !value || value.startsWith("--") || Object.hasOwn(parsed, name)) {
      throw new Error("Usage: node scripts/audit-public-runtime-parity.mjs --admit --base-url <origin> --expected-sha <40-hex> --deployment-sha <40-hex> [--expected-version <version>]");
    }
    parsed[name] = value;
  }
  return parsed;
}

async function main() {
  const args = process.argv.slice(2);
  if (args[0] === "--admit") {
    const report = await inspectDeploymentAdmission(parseAdmissionArgs(args.slice(1)));
    process.stdout.write(JSON.stringify(report) + "\n");
    if (report.status !== "ADMITTED") process.exitCode = 1;
    return;
  }
  if (args.length) throw new Error("Unknown option; use --admit for exact deployment-readiness admission");
  // Keep the existing scheduled public observation (warning-only, not admission).
  const expectedSha = process.env.GITHUB_SHA ?? "";
  const report = await inspectPublicRuntime(expectedSha);
  const path = process.env.SOUL_CODEX_PUBLIC_RUNTIME_REPORT ?? "artifacts/public-runtime-parity.json";
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify(report, null, 2) + "\n");
  process.stdout.write(JSON.stringify({
    status: report.status,
    expectedSha: report.expectedSha,
    observedSha: report.observedSha,
    healthHttpStatus: report.healthHttpStatus,
    readyHttpStatus: report.readyHttpStatus,
    report: path,
  }) + "\n");
  if (report.status !== "CURRENT_READY") {
    process.stdout.write("::warning::Public runtime parity is not verified; compare the source, Railway routing, and live readiness receipts.\n");
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => {
    console.error("Read-only runtime audit failed:", error?.message ?? String(error));
    process.exitCode = 1;
  });
}
