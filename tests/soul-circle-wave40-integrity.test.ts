import assert from "node:assert/strict";
import test from "node:test";
import {
  connectionPlacementReflection, connectionProfileSummary, hasComparableConnectionData, loadConnections,
  parseConnections, sanitizeConnectionPlacements, saveConnection, updateConnection,
} from "../client/src/lib/connectionRepository";
import {
  SoulCircleError, circleInviteFailure, forgetCircleInvite, pendingCircleInvite, rememberCircleInvite,
  validCircleInviteToken,
} from "../client/src/lib/soulCircleClient";
import { circleRelationshipStory, compareFriendCharts } from "../client/src/lib/friendChartCompatibility";

test("sign-only saved friend placements survive reload without inventing houses", () => {
  const rows = sanitizeConnectionPlacements([
    { key: "moon", sign: "Virgo" },
    { key: "mercury", sign: "Gemini", house: 3 },
    { key: "venus", sign: "invalid" },
    { key: "mars", sign: "Capricorn", house: 0 },
    { key: "saturn", sign: "Aquarius", house: 13 },
  ]);
  assert.deepEqual(rows, [{ key: "moon", sign: "Virgo" }, { key: "mercury", sign: "Gemini", house: 3 }]);
  const [person] = parseConnections(JSON.stringify({ version: 1, connections: [{ id: "p", name: "Example", createdAt: "now", updatedAt: "now", placements: rows }] }));
  assert.deepEqual(person.placements, rows);
  assert.equal(hasComparableConnectionData(person), true, "Moon-only contact can open a partial comparison");
  assert.match(connectionProfileSummary(person), /Moon in Virgo \(house unknown\)/);
  assert.match(connectionPlacementReflection(rows[0]).synthesis, /house is unknown/i);
  assert.doesNotMatch(connectionPlacementReflection(rows[0]).synthesis, /House \d|life area/i);
  assert.match(connectionPlacementReflection(rows[1]).synthesis, /House 3/);
});

test("explicit edits preserve identity and other saved people, remove cleared fields and reject stale ids", (t) => {
  const store = new Map<string, string>();
  const mockWindow = {
    localStorage: { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); } },
    dispatchEvent: () => true,
  };
  const prior = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", { configurable: true, value: mockWindow });
  t.after(() => { if (prior) Object.defineProperty(globalThis, "window", prior); else Reflect.deleteProperty(globalThis, "window"); });
  const [first] = saveConnection({ name: "First", birthDate: "1990-09-17", email: "one@example.test", placements: [{ key: "moon", sign: "Aries", house: 3 }] });
  const [second] = saveConnection({ name: "Second", sunSign: "Libra" });
  updateConnection(first.id, { name: "First corrected", birthDate: "1987-01-19", placements: [{ key: "moon", sign: "Aries" }] });
  const reloaded = loadConnections();
  assert.equal(reloaded.length, 2);
  assert.deepEqual(reloaded[0], second);
  assert.equal(reloaded[1].id, first.id);
  assert.equal(reloaded[1].createdAt, first.createdAt);
  assert.equal(reloaded[1].name, "First corrected");
  assert.equal(reloaded[1].sunSign, undefined);
  assert.equal(reloaded[1].email, undefined);
  assert.deepEqual(reloaded[1].placements, [{ key: "moon", sign: "Aries" }]);
  assert.throws(() => updateConnection("missing", { name: "replacement" }), /no longer saved/i);
  assert.deepEqual(loadConnections(), reloaded);
});

test("only the server's explicit unavailable reply can retire a pending invite", () => {
  assert.equal(circleInviteFailure(new SoulCircleError(410, "invite_unavailable", "consent expired")), "unavailable");
  assert.equal(circleInviteFailure(new SoulCircleError(400, "own_invite", "own link")), "own_invite");
  for (const error of [
    new SoulCircleError(503, "invite_unavailable", "bad upstream"),
    new SoulCircleError(410, "request_failed", "unexpected route"),
    new SoulCircleError(401, "sign_in_required", "account checking"),
    new SoulCircleError(429, "soul_circle_rate_limited", "retry"),
    new Error("network"),
  ]) assert.equal(circleInviteFailure(error), "retryable");
  const store = new Map<string, string>();
  const storage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); }, removeItem: (key: string) => { store.delete(key); } };
  const first = "A".repeat(43), second = "B".repeat(43);
  assert.equal(validCircleInviteToken("short"), false);
  rememberCircleInvite(storage, first);
  rememberCircleInvite(storage, "bad token");
  assert.equal(pendingCircleInvite(storage), first);
  rememberCircleInvite(storage, second);
  forgetCircleInvite(storage, first);
  assert.equal(pendingCircleInvite(storage), second, "old request cannot delete newer token");
  forgetCircleInvite(storage, second);
  assert.equal(pendingCircleInvite(storage), null);
});

test("friendship overview shows an admitted difference or explicitly no comparison, not a score or invented house", () => {
  const mutual = compareFriendCharts([{ key: "moon", sign: "Virgo" }], [{ key: "moon", sign: "Virgo" }]).friendshipMatches;
  assert.equal(mutual.length, 1);
  assert.equal(mutual[0].sameHouse, null);
  const same = circleRelationshipStory(mutual)!;
  assert.equal(same.differenceKey, null);
  assert.match(same.difference, /compared signs are the same/);
  assert.doesNotMatch(JSON.stringify(same), /score|probability|House \d|percent/i);
  const contrast = compareFriendCharts([{ key: "moon", sign: "Virgo" }], [{ key: "moon", sign: "Aries" }]).friendshipMatches;
  const distinct = circleRelationshipStory(contrast)!;
  assert.equal(distinct.differenceKey, "moon");
  assert.match(distinct.difference, /practical solution/);
  assert.match(distinct.difference, /respond directly/);
  assert.equal(circleRelationshipStory([]), null);
});
