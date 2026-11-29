import assert from "node:assert/strict";
import test from "node:test";
import { loadProductAccess } from "../client/src/hooks/useProductAccess.ts";
import { bindEntitlementAccount, clearOfflineEntitlementCache, readBoundedOfflinePlus, rememberVerifiedPlus, beginEntitlementSessionChange, endEntitlementSessionChange } from "../client/src/lib/offlineEntitlementCache.ts";
const plus = { accountId: "a", tier: "plus" as const, source: "apple" as const, verified: true, plan: "monthly" as const, status: "active", expiresAt: "2099-01-01T00:00:00Z", lastVerifiedAt: null, resolvedAt: null, offlineCache: false };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
test.beforeEach(() => { bindEntitlementAccount("a"); clearOfflineEntitlementCache(); });
test("independently resolved identity and entitlement owner must match", async () => {
  const ok = await loadProductAccess(async path => path === "/api/auth/user" ? json({ id: "a" }) : json(plus));
  assert.equal(ok.tier, "plus");
  const mismatch = await loadProductAccess(async path => path === "/api/auth/user" ? json({ id: "b" }) : json(plus));
  assert.equal(mismatch.tier, "free");
  assert.equal(readBoundedOfflinePlus(), null);
});
test("server rejection, malformed and anonymous identity cannot retain cached Plus", async () => {
  for (const identity of [json(null), json({}, 200), json({}, 401), json({}, 403)]) {
    bindEntitlementAccount("a"); rememberVerifiedPlus(plus);
    const result = await loadProductAccess(async () => identity);
    assert.equal(result.tier, "free"); assert.equal(readBoundedOfflinePlus(), null);
  }
});
test("only transient failures retain bounded access for the already-bound account", async () => {
  rememberVerifiedPlus(plus);
  assert.equal((await loadProductAccess(async () => { throw new Error("offline"); })).tier, "plus");
  bindEntitlementAccount("b");
  assert.equal((await loadProductAccess(async () => json({}, 503))).tier, "free");
});
test("old pending identity cannot restore access after a session transition", async () => {
  let resolve!: (response: Response) => void;
  const pending = loadProductAccess(async () => new Promise<Response>(r => { resolve = r; }));
  beginEntitlementSessionChange(); endEntitlementSessionChange();
  resolve(json({ id: "a" }));
  assert.equal((await pending).tier, "free"); assert.equal(readBoundedOfflinePlus(), null);
});
test("ownerless and truthy-string verification responses fail closed", async () => {
  for (const payload of [{ ...plus, accountId: undefined }, { ...plus, verified: "true" }]) {
    const result = await loadProductAccess(async path => path === "/api/auth/user" ? json({ id: "a" }) : json(payload));
    assert.equal(result.tier, "free"); assert.equal(readBoundedOfflinePlus(), null);
  }
});
