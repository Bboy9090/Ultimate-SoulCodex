import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  BIG_THREE,
  EVERYTHING_VERIFIED,
  SHARE_FIELD_OPTIONS,
  SoulCircleError,
  buildShareSelection,
  chartChips,
  comparablePlacements,
  circleSharedPlacements,
  circleViewerPlacements,
  circleInviteOriginForRuntime,
  circleShareMatchesSelection,
  currentCircleUpdates,
  validCircleChartProjection,
  validCircleFriendProjection,
  validCircleRoster,
  disclosedPlacementRows,
  disclosedChips,
  friendProjectionsAgree,
  explainSoulCircleError,
  inviteMessage,
  inviteUrl,
  needsVerification,
  notificationText,
  splitUpdates,
  toggleField,
} from "../client/src/lib/soulCircleClient";
import { circleOrbitInsights, circleDailyReflection, circleLocalDate, circleRelationshipStory, compareFriendCharts } from "../client/src/lib/friendChartCompatibility";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("share selection refuses empty picks and a ticked name with no name", () => {
  assert.equal(buildShareSelection([], "").ok, false);
  const missing = buildShareSelection(["sunSign", "displayName"], "   ");
  assert.equal(missing.ok, false);
  assert.equal(buildShareSelection(["displayName"], "x".repeat(81)).ok, false);
  const ok = buildShareSelection(["sunSign", "sunSign", "displayName"], "  Ada  ");
  assert.deepEqual(ok.ok && ok.selection, { fields: ["sunSign", "displayName"], displayName: "Ada" });
  // A name that was typed but not ticked is never sent.
  assert.deepEqual(buildShareSelection(["sunSign"], "Ada").ok && (buildShareSelection(["sunSign"], "Ada") as any).selection, { fields: ["sunSign"] });
});

test("presets and toggling behave, and every option maps to a server field", () => {
  assert.deepEqual(toggleField(["sunSign"], "moonSign"), ["sunSign", "moonSign"]);
  assert.deepEqual(toggleField(["sunSign", "moonSign"], "sunSign"), ["moonSign"]);
  assert.deepEqual(BIG_THREE, ["sunSign", "moonSign", "risingSign"]);
  assert.ok(!EVERYTHING_VERIFIED.includes("displayName"), "a name is never part of a bulk preset");
  const server = read("server/lib/public-profile-projection.ts");
  for (const option of SHARE_FIELD_OPTIONS) assert.ok(server.includes(`"${option.field}"`), `${option.field} must exist on the server`);
});

test("chips show only what was shared, in a stable order, never inventing values", () => {
  assert.deepEqual(chartChips(null), []);
  assert.deepEqual(chartChips({}), []);
  assert.deepEqual(
    chartChips({ archetypeTitle: "The Builder", lifePath: 9, risingSign: "Scorpio", sunSign: "Virgo" }).map((chip) => `${chip.label}:${chip.value}`),
    ["Sun:Virgo", "Rising:Scorpio", "Life Path:9", "Archetype:The Builder"],
  );
  assert.deepEqual(chartChips({ lifePath: 0 }).map((chip) => chip.value), ["0"]);
});

test("the consent preview describes every disclosed field, not just signs", () => {
  assert.deepEqual(disclosedChips(null), []);
  assert.deepEqual(disclosedChips({}), []);
  // Sharing only planets and houses, or only a name, is still a disclosure.
  assert.deepEqual(disclosedChips({ comparisonChart: [{ key: "moon", sign: "Leo", house: 4 }, { key: "venus", sign: "Libra", house: 2 }] }).map((chip) => `${chip.label}:${chip.value}`), ["Planets & houses:2 shared"]);
  assert.deepEqual(disclosedChips({ displayName: "Ada B." }).map((chip) => `${chip.label}:${chip.value}`), ["Name:Ada B."]);
  assert.deepEqual(
    disclosedChips({ displayName: "Ada B.", sunSign: "Virgo", comparisonChart: [{ key: "moon", sign: "Leo", house: 4 }] }).map((chip) => chip.key),
    ["name", "sun", "placements"],
  );
  assert.deepEqual(disclosedChips({ comparisonChart: [] }), [], "an empty chart is not a disclosure");
  // The sign-only helper is unchanged for the friend cards.
  assert.deepEqual(chartChips({ displayName: "Ada B.", comparisonChart: [{ key: "moon", sign: "Leo", house: 4 }] }), []);
});

test("comparison input drops unknown signs instead of guessing and feeds the shared comparison", () => {
  const theirs = comparablePlacements({ comparisonChart: [
    { key: "moon", sign: "Leo", house: 4 },
    { key: "venus", sign: "NotASign", house: 2 },
    { key: "mercury", sign: "Virgo", house: 1 },
  ] });
  assert.deepEqual(theirs.map((row) => row.key), ["moon", "mercury"]);
  const result = compareFriendCharts([{ key: "moon", sign: "Leo", house: 4 }, { key: "mercury", sign: "Gemini", house: 3 }], theirs);
  assert.equal(result.friendshipCoverage.matched, 2);
  assert.deepEqual(comparablePlacements(undefined), []);
});

test("update text is plain, consent-based and never echoes unknown data", () => {
  assert.equal(notificationText({ kind: "friend_joined", friendName: "Soul Circle friend" }), "A friend accepted your invite and joined your circle.");
  assert.equal(notificationText({ kind: "friend_joined", friendName: "Ada B." }), "Ada B. joined your circle.");
  assert.equal(notificationText({ kind: "friend_shared", friendName: "Soul Circle friend" }), "A friend started sharing with you.");
  assert.equal(notificationText({ kind: "friend_shared", friendName: "Ada B." }), "Ada B. started sharing with you.");
  assert.equal(notificationText({ kind: "something_new", friendName: "<script>" }), "You have a new Soul Circle update.");
});

test("folded-away updates are counted, so an unread badge never points at unreachable updates", () => {
  const items = Array.from({ length: 14 }, (_, index) => ({ id: index, read: index < 12 }));
  const collapsed = splitUpdates(items, false);
  assert.equal(collapsed.visible.length, 10);
  assert.equal(collapsed.hiddenCount, 4);
  assert.equal(collapsed.hiddenUnread, 2, "the unread ones are in the folded part and are counted");
  const expanded = splitUpdates(items, true);
  assert.deepEqual([expanded.visible.length, expanded.hiddenCount, expanded.hiddenUnread], [14, 0, 0]);
  assert.deepEqual(splitUpdates(items.slice(0, 3), false), { visible: items.slice(0, 3), hiddenCount: 0, hiddenUnread: 0 });
});

test("invite links are built only from a safe origin and a server-shaped path", () => {
  const token = "A".repeat(43);
  assert.equal(inviteUrl("https://soulcodex.up.railway.app", `/circle/join/${token}`), `https://soulcodex.up.railway.app/circle/join/${token}`);
  assert.throws(() => inviteUrl("javascript:alert(1)", `/circle/join/${token}`), RangeError);
  assert.throws(() => inviteUrl("https://example.com", "/circle/join/short"), RangeError);
  assert.throws(() => inviteUrl("https://example.com", `//evil.example/${token}`), RangeError);
  const message = inviteMessage(`https://x.example/circle/join/${token}`);
  assert.match(message, /nothing is shared until you decide/i);
});

test("errors map to plain language and verification errors are recognized", () => {
  assert.match(explainSoulCircleError(410, "invite_unavailable"), /no longer available/);
  assert.match(explainSoulCircleError(409, "verified_profile_required"), /verify your chart online/i);
  assert.match(explainSoulCircleError(401), /Sign in/);
  assert.match(explainSoulCircleError(500, "weird", "x".repeat(500)), /Something went wrong/, "never echo long server text");
  assert.equal(needsVerification(new SoulCircleError(409, "verified_profile_required", "x")), true);
  assert.equal(needsVerification(new SoulCircleError(422, "no_verified_fields", "x")), true);
  assert.equal(needsVerification(new SoulCircleError(500, "other", "x")), false);
  assert.equal(needsVerification(new Error("x")), false);
});

test("pages stay on the consent-based path and never ask for a friend's details", () => {
  const pages = ["SoulCirclePage", "SoulCircleJoinPage", "SoulCircleFriendPage"].map((name) => read(`client/src/pages/${name}.tsx`));
  pages.push(read("client/src/components/SoulCircleEntryCard.tsx"));
  const all = pages.join("\n");
  assert.doesNotMatch(all, /humanDesign|Human Design/i, "Human Design is excluded from friend sharing");
  assert.doesNotMatch(all, /birthDate|birthTime|birthLocation|latitude|longitude/, "no birth data is read or sent");
  assert.doesNotMatch(all, /localStorage|loadConnections|saveConnection/, "friends are never stored on the device list");
  assert.doesNotMatch(all, /navigator\.contacts|requestContacts/, "no contact access");
  assert.match(all, /Joining shares nothing/);
  assert.match(all, /Your account name is never shown/);
  assert.match(all, /Compared on your device/);
  assert.match(all, /Nothing is shared until you save/);
  // Entitlement boundary is unchanged: free keeps a first look, Plus the rest.
  assert.match(pages[2], /tierAllowsCapability\(tier, "interpretation_depth"\)/);
  // The friend page only talks to Soul Circle endpoints through the typed client.
  assert.doesNotMatch(all, /apiFetch\(|fetch\(/);
});

test("routes and entry points are wired", () => {
  const app = read("client/src/App.tsx");
  assert.match(app, /path="\/circle\/join\/:token"/);
  assert.match(app, /path="\/circle\/:id"/);
  assert.ok(app.indexOf('path="/circle/join/:token"') < app.indexOf('path="/circle/:id"'), "join must be matched before :id");
  assert.match(read("client/src/pages/ConnectionsPage.tsx"), /<SoulCircleEntryCard \/>/);
  assert.match(read("client/src/components/SoulCircleEntryCard.tsx"), /href="\/circle"/);
});


test("circle private views remount on account and friend changes and suppress unconfirmed accounts", () => {
  const list = read("client/src/pages/SoulCirclePage.tsx");
  const friend = read("client/src/pages/SoulCircleFriendPage.tsx");
  const entry = read("client/src/components/SoulCircleEntryCard.tsx");
  assert.ok(list.includes('key={JSON.stringify([user?.id ?? null, account.isFetching])}'));
  assert.ok(friend.includes('key={JSON.stringify([user.id, id])}'));
  assert.ok(entry.includes('key={JSON.stringify(accountId)}'));
  for (const page of [list, friend, entry]) assert.ok(page.includes('account.isError || account.isFetching'));
  assert.ok(friend.includes('setFriend(null);'));
  assert.ok(list.includes('setUpdates({ unread: 0, items: [] });'));
});

test("Circle admits explicitly shared Moon without inventing a house, and rejects conflicting or unknown signs",()=>{
  assert.deepEqual(circleSharedPlacements({moonSign:"Virgo"}),[{key:"moon",sign:"Virgo"}]);
  assert.deepEqual(circleSharedPlacements({sunSign:"Virgo"}),[]);
  assert.deepEqual(circleSharedPlacements({moonSign:"Unknown"}),[]);
  assert.deepEqual(circleSharedPlacements({moonSign:"Virgo",comparisonChart:[{key:"moon",sign:"Leo",house:1}]}),[]);
  assert.deepEqual(circleSharedPlacements({moonSign:"Virgo",comparisonChart:[{key:"moon",sign:"Virgo",house:1}]}),[{key:"moon",sign:"Virgo",house:1}]);
});
test("Circle local Moon requires evidence and no contradictory admitted placement",()=>{
  const verified=(sign:string)=>({sign,verificationStatus:"verified",evidence:{source:"fixture",engine:"fixture",calculatedAt:"2026-01-01T00:00:00Z"}});
  assert.deepEqual(circleViewerPlacements({moon:verified("Virgo")}),[{key:"moon",sign:"Virgo"}]);
  assert.deepEqual(circleViewerPlacements({moon:{sign:"Virgo",verificationStatus:"verified"}}),[]);
  assert.deepEqual(circleViewerPlacements({moon:verified("Virgo"),planets:{moon:verified("Leo")}}),[]);
});
test("relationship story varies by shared placement, withholds no-overlap, and follows caller-selected depth",()=>{
  const mine=[{key:"moon",sign:"Virgo" as const},{key:"mercury",sign:"Gemini" as const}];
  const cedar=compareFriendCharts(mine,[{key:"moon",sign:"Virgo"},{key:"mercury",sign:"Scorpio"}]);
  const maple=compareFriendCharts(mine,[{key:"moon",sign:"Leo"}]);
  const first=circleRelationshipStory(cedar.friendshipMatches.slice(0,1))!;
  const second=circleRelationshipStory(maple.friendshipMatches)!;
  assert.notEqual(first.connection,second.connection);
  assert.notEqual(first.friction,second.friction);
  assert.deepEqual(first.basis.map(row=>row.key),["moon"]);
  assert.equal(circleRelationshipStory(cedar.friendshipMatches)?.frictionKey,"mercury");
  assert.equal(circleRelationshipStory(compareFriendCharts(mine,[{key:"sun",sign:"Leo"}]).friendshipMatches),null);
  assert.doesNotMatch(JSON.stringify(first),/House |100\/100|soulmate/i);
});


test("relationship perspectives change the reflection and action without expanding source access",()=>{
  const result=compareFriendCharts([{key:"moon",sign:"Virgo"},{key:"mercury",sign:"Gemini"}],[{key:"moon",sign:"Leo"},{key:"mercury",sign:"Scorpio"}]);
  const allowed=result.friendshipMatches.slice(0,1);
  const friendship=circleRelationshipStory(allowed,"friendship")!;
  const romantic=circleRelationshipStory(allowed,"romantic")!;
  const family=circleRelationshipStory(allowed,"family")!;
  for(const story of [friendship,romantic,family]){
    assert.deepEqual(story.basis,friendship.basis);
    assert.equal(story.anchorKey,"moon");
    assert.equal(story.frictionKey,"moon");
    assert.doesNotMatch(story.connection,/soulmate|guaranteed|marriage prediction/i);
  }
  assert.equal(new Set([friendship.action,romantic.action,family.action]).size,3);
  assert.equal(new Set([friendship.connection,romantic.connection,family.connection]).size,3);
  assert.match(romantic.action,/closeness, space/);
  assert.match(family.action,/Respect the answer/);
  assert.equal(circleRelationshipStory([],"romantic"),null);
  assert.equal(circleRelationshipStory(allowed,"unknown" as any),null);
});
test("missing houses never become a different-house claim in shared sign reflections",()=>{
  const result=compareFriendCharts([{key:"moon",sign:"Virgo"}],[{key:"moon",sign:"Virgo",house:4}]);
  assert.equal(result.friendshipMatches[0].sameHouse,null);
  assert.match(result.friendshipPerspectives[0].strength,/House comparison is unavailable/);
  assert.doesNotMatch(result.friendshipPerspectives[0].strength,/Different houses/);
});


test("daily reflection is stable for a date, rotates across admitted themes, and cannot expand access",()=>{
  const matches=compareFriendCharts([{key:"moon",sign:"Virgo"},{key:"mercury",sign:"Gemini"}],[{key:"moon",sign:"Leo"},{key:"mercury",sign:"Scorpio"}]).friendshipMatches;
  const free=matches.slice(0,1);
  const days=Array.from({length:6},(_,i)=>"2026-11-"+String(20+i));
  const practices=days.map(date=>circleDailyReflection(free,"friendship",date)!);
  assert.equal(new Set(practices.map(row=>row.action)).size,3);
  for(const practice of practices){assert.equal(practice.basis.key,"moon");assert.equal(practice.basis.theirs,"Leo");assert.equal(practice.method,"rotating-symbolic-reflection");}
  assert.deepEqual(circleDailyReflection(free,"friendship",days[0]),practices[0]);
  const deep=days.map(date=>circleDailyReflection(matches,"friendship",date)!);
  assert.deepEqual(new Set(deep.map(row=>row.basis.key)),new Set(["moon","mercury"]));
  assert.deepEqual(deep,days.map(date=>circleDailyReflection([...matches].reverse(),"friendship",date)!));
  const other=compareFriendCharts([{key:"moon",sign:"Virgo"}],[{key:"moon",sign:"Taurus"}]).friendshipMatches;
  assert.notEqual(circleDailyReflection(other,"friendship",days[0])?.reflection,practices[0].reflection);
  assert.equal(circleDailyReflection([],"family",days[0]),null);
  for(const date of ["","2026-02-30","2026-11-20T12:00:00Z"])assert.equal(circleDailyReflection(free,"friendship",date),null);
  assert.equal(circleDailyReflection(free,"unknown" as any,days[0]),null);
  assert.equal(circleDailyReflection([free[0],free[0]],"friendship",days[0]),null);
  assert.equal(circleLocalDate(new Date(2026,10,29,23,59)),"2026-11-29");
  assert.equal(circleLocalDate(new Date(2026,10,30,0,0)),"2026-11-30");
});

test("orbit preview is compact, evidence-bounded and does not manufacture a contrast", () => {
  const mine = [{key:"moon",sign:"Virgo" as const},{key:"mercury",sign:"Virgo" as const}];
  const theirs = [{key:"moon",sign:"Libra" as const},{key:"mercury",sign:"Virgo" as const}];
  const matches = compareFriendCharts(mine,theirs).friendshipMatches;
  const full = circleOrbitInsights(matches);
  assert.equal(full.length,4);
  assert.equal(full.find(x=>x.key==="signature")?.text,"Communication: Virgo / Virgo");
  assert.equal(full.find(x=>x.key==="contrast")?.text,"Emotional rhythm: Virgo / Libra");
  const limited = circleOrbitInsights(matches.slice(0,1));
  assert.equal(limited.length,4);
  assert.ok(!JSON.stringify(limited).includes("Communication"));
  assert.equal(circleOrbitInsights(matches.filter(x=>x.key==="mercury")).length,3);
  assert.deepEqual(circleOrbitInsights([]),[]);
  assert.deepEqual(circleOrbitInsights([matches[0],matches[0]]),[]);
  assert.deepEqual(circleOrbitInsights([{...matches[0],key:"mars"}]),[]);
  assert.ok(!JSON.stringify(full).includes("/100"));
});
test("orbit reuses the authenticated route, fresh projection and existing tier boundary", () => {
  const page=read("client/src/pages/SoulCirclePage.tsx");
  const orbit=read("client/src/components/SoulOrbit.tsx");
  assert.match(page, /<SoulOrbit friends=\{friends\} \/>/);
  assert.match(orbit, /soulCircleApi\.getFriend\(id\)/);
  assert.match(orbit, /friend\?\.theirChartStatus === "shared"/);
  assert.match(orbit, /tierAllowsCapability\(tier, "interpretation_depth"\)/);
  assert.match(orbit, /<ConnectionPreview key=\{selected\.id\}/);
  assert.match(orbit, /ticket !== generation/);
  assert.match(orbit, /visibilitychange/);
  assert.doesNotMatch(orbit, /localStorage|sessionStorage|birthDate|birthTime|latitude|longitude|humanDesign/i);
});
test("malformed or duplicate shared placements never produce artificial overlap",()=>{
  const projected={comparisonChart:[
    {key:"moon",sign:"Virgo",house:3},{key:"moon",sign:"Leo",house:4},
    {key:"mercury",sign:"Virgo",house:0},{key:"unknown",sign:"Leo",house:1}
  ],moonSign:"Virgo"};
  assert.deepEqual(circleSharedPlacements(projected),[{key:"mercury",sign:"Virgo"}]);
  assert.deepEqual(comparablePlacements({comparisonChart:"not-an-array" as any}),[]);
  assert.deepEqual(circleSharedPlacements({moonSign:"Virgo",comparisonChart:[{key:"moon",sign:"invalid",house:4}]}),[]);
});
test("private detail view discards stale and hidden projections and gates on hydration",()=>{
  const page=read("client/src/pages/SoulCircleFriendPage.tsx");
  assert.match(page,/setTimeout\(discard, 60_000\)/);
  assert.match(page,/document\.visibilityState !== "visible"\) discard\(\)/);
  assert.match(page,/version !== requestVersion\.current/);
  assert.match(page,/isHydrated \? circleViewerPlacements/);
  assert.match(page,/admittedMatches\.length\}\/4 friendship placements/);
});

test("friend roster and detail projections reject stale or expanded disclosure", () => {
  const roster = {
    id: "link-1",
    displayName: "Soul Circle friend",
    theirChartStatus: "shared" as const,
    theirChart: { sunSign: "Virgo", moonSign: "Cancer" },
    iShare: null,
  };
  const detail = { ...roster, myPreview: null };
  assert.equal(friendProjectionsAgree(roster, detail), true);

  // A revocation or partial field reduction must defeat a formerly allowed view.
  assert.equal(friendProjectionsAgree(
    { ...roster, theirChartStatus: "not_shared", theirChart: null },
    roster,
  ), false);
  assert.equal(friendProjectionsAgree(
    { ...roster, theirChart: { sunSign: "Virgo" } },
    roster,
  ), false, "even unchanged 'shared' status does not authorize an old Moon");
  assert.equal(friendProjectionsAgree(
    { ...roster, displayName: "Soul Circle friend" },
    { ...roster, displayName: "Old consented display name" },
  ), false);
  assert.equal(friendProjectionsAgree(
    { ...roster, id: "different-link" },
    roster,
  ), false);
  const changedMyGrant = { ...roster, iShare: { fields: ["sunSign" as const], expiresAt: "2026-12-09T12:00:00Z" } };
  assert.equal(friendProjectionsAgree(changedMyGrant, roster), false, "old outgoing grant must not be displayed alongside a new roster");
});

test("actual shared-chart HTTP projections are strict, including malformed rows, contradictory aliases and stale permission preview", () => {
  const chart = { comparisonChart: [{ key: "moon", sign: "Virgo", house: 4 }, { key: "mercury", sign: "Libra", house: 6 }] };
  const row = {
    id: "friend-1", displayName: "Soul Circle friend", since: "2026-01-01T00:00:00Z",
    theirChartStatus: "shared" as const, theirChart: chart, iShare: null,
  };
  assert.equal(validCircleChartProjection(chart), true);
  assert.equal(validCircleFriendProjection(row, true), true, "an absent optional outgoing preview is valid with no grant");
  assert.equal(validCircleRoster([row]), true);
  assert.equal(validCircleRoster([row, row]), false);
  assert.equal(validCircleRoster([{ ...row, theirChartStatus: "not_shared" }]), false);
  for (const invalid of [
    {}, { sunSign: "Unverified" }, { lifePath: 0 }, { birthTime: "12:00" },
    { moonSign: "Leo", ...chart }, { comparisonChart: [{ key: "moon", sign: "Virgo", house: 0 }] },
    { comparisonChart: [{ key: "moon", sign: "Virgo" }] },
    { comparisonChart: [...chart.comparisonChart, chart.comparisonChart[0]] },
  ]) assert.equal(validCircleChartProjection(invalid), false, JSON.stringify(invalid));
  const grant = { fields: ["sunSign" as const], expiresAt: "2027-01-01T00:00:00Z" };
  assert.equal(validCircleFriendProjection({ ...row, iShare: grant, myPreview: { sunSign: "Virgo" } }, true), true);
  assert.equal(validCircleFriendProjection({ ...row, iShare: grant, myPreview: { moonSign: "Virgo" } }, true), false);
  assert.equal(validCircleFriendProjection({ ...row, iShare: null, myPreview: { sunSign: "Virgo" } }, true), false);
  assert.deepEqual(disclosedPlacementRows(chart), [
    { key: "moon", label: "Moon", sign: "Virgo", house: 4 },
    { key: "mercury", label: "Mercury", sign: "Libra", house: 6 },
  ]);
  assert.deepEqual(disclosedPlacementRows({comparisonChart:[{key:"moon",sign:"Virgo",house:0}]}),[]);
});

test("refreshed grant must match the explicitly saved field selection and name before success", () => {
  const row = {
    id: "friend-1", displayName: "Soul Circle friend", since: "2026-01-01T00:00:00Z",
    theirChartStatus: "not_shared" as const, theirChart: null, iShare: null,
  };
  assert.equal(circleShareMatchesSelection(row, null), true);
  assert.equal(circleShareMatchesSelection(row, { fields: ["moonSign"] }), false);
  const active = { ...row, iShare: { fields: ["moonSign" as const, "displayName" as const], expiresAt: "2027-01-01T00:00:00Z" }, myPreview: { displayName: "A friend" } };
  assert.equal(circleShareMatchesSelection(active, { fields: ["displayName", "moonSign"], displayName: "A friend" }), true, "a selected but unavailable Moon is not artificially added");
  assert.equal(circleShareMatchesSelection(active, { fields: ["displayName", "moonSign"], displayName: "Different name" }), false);
  assert.equal(circleShareMatchesSelection(active, { fields: ["moonSign"] }), false);
  assert.equal(circleShareMatchesSelection(active, null), false);
});

test("updates with a revoked name or friendship do not survive matching against the fresh roster", () => {
  const row = {
    id: "friend-1", displayName: "Soul Circle friend", since: "2026-01-01T00:00:00Z",
    theirChartStatus: "not_shared" as const, theirChart: null, iShare: null,
  };
  const entry = { id: "valid-notice", kind: "friend_joined", linkId: row.id, createdAt: row.since, read: false, friendName: row.displayName };
  const items = [entry, { ...entry, id: "revoked-name", friendName: "Old private name" }, { ...entry, id: "removed-link", linkId: "removed-friend" }];
  assert.deepEqual(currentCircleUpdates({ items, unread: 3 }, [row]), { items: [entry], unread: 1 });
  assert.deepEqual(currentCircleUpdates({ items, unread: 3 }, []), { items: [], unread: 0 });
});

test("same-element different signs retain the actual possible friction and contrasting styles", () => {
  const matches = compareFriendCharts([{key:"moon",sign:"Taurus"}], [{key:"moon",sign:"Virgo"}]).friendshipMatches;
  const story = circleRelationshipStory(matches);
  assert.ok(story);
  assert.match(story.friction, /take time and look for stability/);
  assert.match(story.friction, /notice details and find a practical solution/);
  assert.equal(story.frictionKey,"moon");
  assert.equal(story.differenceKey,"moon");
  assert.deepEqual(story.basis.map(row=>[row.yours,row.theirs]),[["Taurus","Virgo"]]);
});

test("native invitations use configured public HTTPS origin, not WebView localhost or an invented default", () => {
  const origin = "https://soulcodex.up.railway.app";
  assert.equal(circleInviteOriginForRuntime("capacitor://localhost", true, origin + "/"), origin);
  assert.equal(circleInviteOriginForRuntime("https://localhost", true, origin), origin);
  assert.equal(circleInviteOriginForRuntime("http://127.0.0.1:4173", false, undefined), "http://127.0.0.1:4173");
  for (const invalid of [undefined, "https://localhost","http://example.com","https://192.168.0.5","https://127.0.0.1","https://example.com/api","https://name:pwd@example.com","https://example.com?secret=1"]) {
    assert.equal(circleInviteOriginForRuntime("capacitor://localhost", true, invalid), null, String(invalid));
  }
});
