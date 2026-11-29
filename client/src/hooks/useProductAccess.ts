import { useQuery } from "@tanstack/react-query";
import { verifiedProductTier, type SoulCodexTier } from "@shared/product-access";
import { apiFetch } from "../lib/queryClient";
import {
  clearOfflineEntitlementCache,
  bindEntitlementAccount,
  entitlementAccountId,
  accessBelongsToCurrentAccount,
  entitlementSessionGeneration,
  entitlementSessionIsCurrent,
  readBoundedOfflinePlus,
  rememberVerifiedPlus,
} from "../lib/offlineEntitlementCache";

export type ProductAccessResponse = {
  accountId: string | null;
  tier: SoulCodexTier;
  source: "free" | "owner" | "complimentary" | "stripe" | "apple" | "google_play";
  verified: boolean;
  plan: "monthly" | "annual" | null;
  status: string | null;
  expiresAt: string | null;
  lastVerifiedAt: string | null;
  resolvedAt: string | null;
  offlineCache: boolean;
};

const FREE_ACCESS: ProductAccessResponse = {
  accountId: null,
  tier: "free",
  source: "free",
  verified: true,
  plan: null,
  status: null,
  expiresAt: null,
  lastVerifiedAt: null,
  resolvedAt: null,
  offlineCache: false,
};

export async function loadProductAccess(fetcher: typeof apiFetch = apiFetch): Promise<ProductAccessResponse> {
  let generation = entitlementSessionGeneration();
  if (!entitlementSessionIsCurrent(generation)) return FREE_ACCESS;
  // Resolve identity independently before admitting an entitlement response.
  try {
    const identity = await fetcher("/api/auth/user", { method: "GET", cache: "no-store" });
    if (!entitlementSessionIsCurrent(generation)) return FREE_ACCESS;
    if (!identity.ok) {
      if (identity.status >= 500) return readBoundedOfflinePlus() ?? FREE_ACCESS;
      bindEntitlementAccount(null);
      clearOfflineEntitlementCache();
      return FREE_ACCESS;
    }
    const user = await identity.json().catch(() => null);
    if (!entitlementSessionIsCurrent(generation)) return FREE_ACCESS;
    if (typeof user?.id !== "string" || !user.id.trim()) {
      bindEntitlementAccount(null);
      clearOfflineEntitlementCache();
      return FREE_ACCESS;
    }
    bindEntitlementAccount(user.id);
    generation = entitlementSessionGeneration();
  } catch {
    if (!entitlementSessionIsCurrent(generation)) return FREE_ACCESS;
    return readBoundedOfflinePlus() ?? FREE_ACCESS;
  }
  let response: Response;
  try {
    response = await fetcher("/api/access", { method: "GET" });
  } catch {
    if (!entitlementSessionIsCurrent(generation)) return FREE_ACCESS;
    return readBoundedOfflinePlus() ?? FREE_ACCESS;
  }

  if (!entitlementSessionIsCurrent(generation)) return FREE_ACCESS;
  if (!response.ok) {
    // Only transient service failures may use the bounded offline grace period.
    if (response.status >= 500 && response.status <= 599) return readBoundedOfflinePlus() ?? FREE_ACCESS;
    clearOfflineEntitlementCache();
    return FREE_ACCESS;
  }
  const payload = await response.json().catch(() => null);
  if (!entitlementSessionIsCurrent(generation)) return FREE_ACCESS;
  if (!payload || (payload.tier !== "free" && payload.tier !== "plus")) {
    clearOfflineEntitlementCache();
    return FREE_ACCESS;
  }

  if (payload.accountId !== entitlementAccountId()) {
    clearOfflineEntitlementCache();
    return FREE_ACCESS;
  }

  const source =
    payload.source === "owner" ||
    payload.source === "complimentary" ||
    payload.source === "stripe" ||
    payload.source === "apple" ||
    payload.source === "google_play"
      ? payload.source
      : "free";

  const access: ProductAccessResponse = {
    accountId: payload.accountId,
    tier: payload.tier,
    source,
    verified: payload.verified === true,
    plan: payload.plan === "annual" ? "annual" : payload.plan === "monthly" ? "monthly" : null,
    status: typeof payload.status === "string" ? payload.status : null,
    expiresAt: typeof payload.expiresAt === "string" ? payload.expiresAt : null,
    lastVerifiedAt: typeof payload.lastVerifiedAt === "string" ? payload.lastVerifiedAt : null,
    resolvedAt: typeof payload.resolvedAt === "string" ? payload.resolvedAt : null,
    offlineCache: false,
  };

  access.tier = verifiedProductTier(access);
  if (access.tier === "plus" && access.verified) rememberVerifiedPlus(access);
  else clearOfflineEntitlementCache();

  return access;
}

export function useProductAccess() {
  const query = useQuery({
    queryKey: ["/api/access"],
    queryFn: () => loadProductAccess(),
    staleTime: 60_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: true,
    networkMode: "always",
  });

  const safeAccess = query.data && accessBelongsToCurrentAccount(query.data) ? query.data : FREE_ACCESS;
  return {
    ...query,
    data: safeAccess,
    access: safeAccess,
    tier: safeAccess.tier,
  };
}
