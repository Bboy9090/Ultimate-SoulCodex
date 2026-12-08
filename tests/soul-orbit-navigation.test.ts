import assert from "node:assert/strict";
import test from "node:test";
import { resolveSoulOrbitPage, SOUL_ORBIT_PAGE_SIZE } from "../client/src/lib/soulOrbitNavigation.ts";

const friends = (count: number) => Array.from({ length: count }, (_, i) => ({ id: `friend-${i + 1}` }));

test("selected friend stays on the visible page after server list reorders", () => {
  const original = friends(8);
  assert.deepEqual(resolveSoulOrbitPage(original, "friend-2", 0), { pageCount: 2, selectedIndex: 1, currentPage: 0 });
  const moved = [original[0], ...original.slice(2), original[1]];
  const result = resolveSoulOrbitPage(moved, "friend-2", 0);
  assert.deepEqual(result, { pageCount: 2, selectedIndex: 7, currentPage: 1 });
  assert.equal(moved.slice(result.currentPage * SOUL_ORBIT_PAGE_SIZE, (result.currentPage + 1) * SOUL_ORBIT_PAGE_SIZE).some(f => f.id === "friend-2"), true);
});

test("page boundaries correctly follow first, sixth, seventh and last friend", () => {
  const list = friends(13);
  for (const [id, expected] of [["friend-1", 0], ["friend-6", 0], ["friend-7", 1], ["friend-13", 2]] as const) {
    assert.equal(resolveSoulOrbitPage(list, id, 0).currentPage, expected, id);
  }
});

test("removed selected friend never inherits new friend's identity or page", () => {
  const list = friends(9).filter(f => f.id !== "friend-8");
  const result = resolveSoulOrbitPage(list, "friend-8", 1);
  assert.equal(result.selectedIndex, -1);
  assert.equal(result.currentPage, 1);
});

test("manual page and invalid input clamp without fake selected identity", () => {
  assert.deepEqual(resolveSoulOrbitPage([], null, 100), { pageCount: 0, selectedIndex: -1, currentPage: 0 });
  assert.equal(resolveSoulOrbitPage(friends(7), null, 100).currentPage, 1);
  assert.equal(resolveSoulOrbitPage(friends(7), null, -3).currentPage, 0);
  assert.equal(resolveSoulOrbitPage(friends(7), null, Number.NaN).currentPage, 0);
  assert.throws(() => resolveSoulOrbitPage(friends(7), null, 0, 0), RangeError);
});
