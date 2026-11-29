import assert from "node:assert/strict";
import test from "node:test";
import {
  __setOfflineCacheForTest,
  bindEntitlementAccount,
  accessBelongsToCurrentAccount,
  beginEntitlementSessionChange,
  endEntitlementSessionChange,
  entitlementSessionGeneration,
  entitlementSessionIsCurrent,
  rememberVerifiedPlus,
  clearOfflineEntitlementCache,
  OFFLINE_ENTITLEMENT_CACHE_TTL_MS,
  readBoundedOfflinePlus,
} from "../client/src/lib/offlineEntitlementCache";

test.beforeEach(() => { bindEntitlementAccount("account-a"); clearOfflineEntitlementCache(); });

const plus = {
  accountId: "account-a",
  tier: "plus" as const,
  source: "apple" as const,
  verified: true,
  plan: "monthly" as const,
  status: "active",
  expiresAt: "2099-11-01T12:00:00.000Z",
  lastVerifiedAt: "2026-10-04T03:00:00.000Z",
  resolvedAt: "2026-10-04T03:00:00.000Z",
  offlineCache: false,
};

test("verified Plus survives only inside the bounded monotonic offline window", () => {
  __setOfflineCacheForTest(plus, 1_000);
  const cached = readBoundedOfflinePlus(1_000 + OFFLINE_ENTITLEMENT_CACHE_TTL_MS - 1);
  assert.equal(cached?.tier, "plus");
  assert.equal(cached?.offlineCache, true);

  const expired = readBoundedOfflinePlus(1_000 + OFFLINE_ENTITLEMENT_CACHE_TTL_MS + 1);
  assert.equal(expired, null);
});

test("monotonic rollback fails closed instead of extending offline Plus", () => {
  __setOfflineCacheForTest(plus, 5_000);
  assert.equal(readBoundedOfflinePlus(4_999), null);
});

test("clear removes cached Plus immediately", () => {
  __setOfflineCacheForTest(plus, 1_000);
  clearOfflineEntitlementCache();
  assert.equal(readBoundedOfflinePlus(1_001), null);
});

test("session transitions invalidate stale entitlement responses and suppress cache writes", () => {
  __setOfflineCacheForTest(plus, 1000);
  const old = entitlementSessionGeneration();
  beginEntitlementSessionChange();
  try {
    assert.equal(entitlementSessionIsCurrent(old), false);
    assert.equal(readBoundedOfflinePlus(1001), null);
    rememberVerifiedPlus(plus);
    assert.equal(readBoundedOfflinePlus(), null);
  } finally { endEntitlementSessionChange(); }
  assert.equal(entitlementSessionIsCurrent(old), false);
  assert.equal(entitlementSessionIsCurrent(entitlementSessionGeneration()), true);
  assert.equal(readBoundedOfflinePlus(), null);
});


test("account changes invalidate cached and previously resolved Plus immediately", () => {
  rememberVerifiedPlus(plus);
  assert.equal(readBoundedOfflinePlus()?.accountId, "account-a");
  const generation = entitlementSessionGeneration();
  bindEntitlementAccount("account-b");
  assert.equal(entitlementSessionIsCurrent(generation), false);
  assert.equal(accessBelongsToCurrentAccount(plus), false);
  assert.equal(readBoundedOfflinePlus(), null);
  rememberVerifiedPlus(plus);
  assert.equal(readBoundedOfflinePlus(), null);
  const own = { ...plus, accountId: "account-b" };
  rememberVerifiedPlus(own);
  assert.equal(readBoundedOfflinePlus()?.accountId, "account-b");
  bindEntitlementAccount(null);
  assert.equal(readBoundedOfflinePlus(), null);
  assert.equal(accessBelongsToCurrentAccount(own), false);
});

test("legacy or anonymous Plus cannot enter the account-bound cache", () => {
  for (const accountId of [undefined, null, "", "account-b"]) {
    rememberVerifiedPlus({ ...plus, accountId });
    assert.equal(readBoundedOfflinePlus(), null);
  }
});
