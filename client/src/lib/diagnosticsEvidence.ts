import type { ProductAccessResponse } from "../hooks/useProductAccess";

export type BackendIdentity = {
  status?: string;
  appVersion?: string;
  releaseSha?: string;
  apiContract?: string;
  persistence?: {
    mode?: "postgres" | "memory";
    durable?: boolean;
    durableFeaturesAvailable?: boolean;
  };
};

export type BackendCheckState = {
  loading: boolean;
  error: string;
  backend: BackendIdentity | null;
  compatibilityOk: boolean | null;
  checkedAt: string | null;
};

/** A new check cannot present the old backend result as current. */
export function pendingBackendDiagnosticCheck(): BackendCheckState {
  return { loading: true, error: "", backend: null, compatibilityOk: null, checkedAt: null };
}

export async function checkBackendDiagnostics(
  fetcher: (url: string, init?: RequestInit) => Promise<Response>,
  expectedApiContract: string,
  now: () => Date = () => new Date(),
): Promise<BackendCheckState> {
  try {
    const healthResponse = await fetcher("/health", { cache: "no-store" });
    if (!healthResponse.ok) throw new Error(`Health check failed with HTTP ${healthResponse.status}.`);
    const health = await healthResponse.json().catch(() => null);
    if (!health || typeof health !== "object" || health.status !== "ok") {
      throw new Error("The configured API did not return a backend identity.");
    }

    const pingResponse = await fetcher("/api/compatibility/ping", { cache: "no-store" });
    const ping = await pingResponse.json().catch(() => ({}));
    return {
      loading: false,
      error: "",
      backend: health,
      compatibilityOk: pingResponse.ok && ping?.ok === true && ping?.apiContract === expectedApiContract,
      checkedAt: now().toISOString(),
    };
  } catch (error) {
    return {
      loading: false,
      error: error instanceof Error ? error.message : "Diagnostics could not reach the configured API.",
      backend: null,
      compatibilityOk: null,
      checkedAt: null,
    };
  }
}

const ACCESS_GRANTING_STATES = new Set(["active", "trialing", "grace_period", "canceled_pending_expiry"]);
const PROVIDER_LABELS = {
  stripe: "Stripe",
  apple: "Apple",
  google_play: "Google Play",
} as const;

// Diagnostics-only freshness bound, allowing two normal 60-second access refresh
// intervals. It is not an entitlement TTL and does not change Plus access policy.
export const DIAGNOSTIC_RESOLUTION_MAX_AGE_MS = 120_000;
const DIAGNOSTIC_CLOCK_SKEW_MS = 60_000;

type DiagnosticAccess = Pick<
  ProductAccessResponse,
  "tier" | "source" | "verified" | "plan" | "status" | "expiresAt" | "lastVerifiedAt" | "resolvedAt" | "offlineCache"
>;
type AccessCheck = { isFetching: boolean; isStale: boolean; isError: boolean };
type EntitlementDiagnostic = { ok: boolean; detail: string };

function notQualified(detail: string): EntitlementDiagnostic {
  return { ok: false, detail };
}

/**
 * The ordinary /api/access endpoint resolves production access, including
 * explicit non-purchase grants. Verified provider access is entitlement evidence
 * only: trials, grace and pending expiry can be valid without a settled payment.
 * The dedicated sandbox entitlement endpoint is never passed to this helper.
 */
export function describeProductionEntitlementEvidence(
  access: DiagnosticAccess,
  query: AccessCheck,
  nowMs = Date.now(),
): EntitlementDiagnostic {
  if (query.isFetching) return notQualified("Checking current server entitlement…");
  if (access.offlineCache === true) return notQualified("Cached prior access · no freshly resolved provider entitlement");
  if (query.isError || query.isStale) return notQualified("Current server entitlement is stale or unavailable");
  if (access.tier !== "plus") return notQualified("Free baseline · no current production subscription entitlement");
  if (access.verified !== true) return notQualified("Plus claim not verified");
  if (access.source === "owner") return notQualified("Owner complimentary access · not a purchase");
  if (access.source === "complimentary") return notQualified("Time-limited complimentary access · not a purchase");

  const provider = access.source === "stripe" || access.source === "apple" || access.source === "google_play"
    ? PROVIDER_LABELS[access.source]
    : null;
  const resolvedAt = Date.parse(access.resolvedAt ?? "");
  const lastVerifiedAt = Date.parse(access.lastVerifiedAt ?? "");
  const expiresAt = Date.parse(access.expiresAt ?? "");
  if (
    access.offlineCache !== false ||
    !provider ||
    (access.plan !== "monthly" && access.plan !== "annual") ||
    !ACCESS_GRANTING_STATES.has(access.status ?? "") ||
    !Number.isFinite(nowMs) ||
    !Number.isFinite(resolvedAt) ||
    nowMs - resolvedAt > DIAGNOSTIC_RESOLUTION_MAX_AGE_MS ||
    resolvedAt - nowMs > DIAGNOSTIC_CLOCK_SKEW_MS ||
    !Number.isFinite(lastVerifiedAt) ||
    lastVerifiedAt - resolvedAt > DIAGNOSTIC_CLOCK_SKEW_MS ||
    !Number.isFinite(expiresAt) ||
    expiresAt <= Math.max(nowMs, resolvedAt, lastVerifiedAt)
  ) {
    return notQualified("Current verified provider entitlement evidence is incomplete or expired");
  }
  return {
    ok: true,
    detail: `${provider} · ${access.plan} · ${access.status} · resolved by server; not payment or lifecycle proof`,
  };
}
