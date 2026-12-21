import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const offline = readFileSync("client/src/pages/offline-profile.tsx", "utf8");
const natal = readFileSync("client/src/components/VerifiedNatalChart.tsx", "utf8");
const bodygraph = readFileSync("client/src/components/HumanDesignBodygraph.tsx", "utf8");
const panel = readFileSync("client/src/components/UltimateCodexPanel.tsx", "utf8");
const systems = readFileSync("client/src/pages/SystemsDetailsPage.tsx", "utf8");
const navigation = readFileSync("client/src/components/navigation.tsx", "utf8");
const planetaryPreview = readFileSync("client/src/components/InteractivePlanetaryPreview.tsx", "utf8");
const galacticCard = readFileSync("client/src/components/GalacticCodeCard.tsx", "utf8");

test("Identity keeps governed natal evidence visible while technical fusion moves to Systems", () => {
  assert.match(offline, /VerifiedNatalChart/);
  assert.doesNotMatch(offline, /<HumanDesignBodygraph/);
  assert.match(offline, /human-design-bodygraph-deferred/);
  assert.doesNotMatch(offline, /<UltimateCodexPanel/);
  assert.match(offline, /View underlying systems/);
  assert.match(offline, /buildUltimateCodexSynthesis/);
  assert.match(systems, /<UltimateCodexPanel synthesis={ultimateCodex}/);
  assert.match(systems, /See the underlying systems/);
});

test("natal chart exposes planets houses degrees cusps and aspects without sample geometry", () => {
  assert.match(natal, /verified longitudes/i);
  assert.match(natal, /All 12 verified house cusps/);
  assert.match(natal, /sign-on-house meanings/);
  assert.match(natal, /A cusp sign describes the symbolic style of a house/);
  assert.match(natal, /verified major aspect/);
  assert.match(natal, /degree unavailable/);
  assert.match(natal, /Explore your chart/);
  assert.match(natal, /const aureonChartState: AureonState/);
  assert.match(natal, /<AureonAvatar state=\{aureonChartState\} \/>/);
  assert.match(natal, /aureonChartMessage/);
  assert.match(natal, /Planet · what/);
  assert.match(natal, /Sign · how/);
  assert.match(natal, /House · where/);
  assert.match(natal, /data-testid="interactive-chart-guide"/);
  assert.match(natal, /Tap a planet/);
  assert.match(natal, /Tap a house number/);
  assert.match(natal, /Tap an aspect line/);
  assert.match(natal, /Angles, Nodes &amp; Chiron/);
  assert.match(natal, /Watch point/);
  assert.match(natal, /Try this:/);
  assert.doesNotMatch(natal, /<summary[^>]*>\s*Placement meanings · planet \+ sign \+ house/);
  assert.doesNotMatch(natal, /sample planet|random aspect/i);
});

test("Human Design chart exposes verified centers channels gates and activations", () => {
  assert.match(bodygraph, /Verified Human Design bodygraph/);
  assert.match(bodygraph, /Defined channels/);
  assert.match(bodygraph, /Activated gates/);
  assert.match(bodygraph, /Conscious and unconscious activations/);
  assert.match(bodygraph, /What each center represents/);
  assert.match(bodygraph, /names, centers, and keywords/);
  assert.match(bodygraph, /Definition, Variables, and Incarnation Cross naming remain outside the independently verified core/);
  assert.match(bodygraph, /Definition · calculated only/);
  assert.doesNotMatch(bodygraph, /\["Definition", data\.definition\]/);
});

test("combined Codex separates cross-system reinforcement tension jobs and experiments", () => {
  assert.match(panel, /Cross-system synthesis/);
  assert.match(panel, /Reinforcement/);
  assert.match(panel, /Tension/);
  assert.match(panel, /Different jobs/);
  assert.match(panel, /Test it/);
  assert.match(panel, /symbolic intersections, not verified psychology/);
  assert.match(panel, /Stellium \/ concentration ledger/);
  assert.match(panel, /Verified angles, Nodes &amp; Chiron/);
  assert.match(panel, /Excluded \/ inspect-only system ledger/);
  assert.match(panel, /Unresolved ledger/);
});


test("Systems inspector exposes separate and combined multi-system views", () => {
  assert.match(systems, /aria-label="System view navigation"/);
  assert.match(systems, /href="#combined-synthesis"/);
  assert.match(systems, /href="#astrology-system"/);
  assert.match(systems, /href="#numerology-system"/);
  assert.match(systems, /href="#human-design-system"/);
  assert.match(systems, /id="combined-synthesis"/);
  assert.match(systems, /id="astrology-system"/);
  assert.match(systems, /id="numerology-system"/);
  assert.match(systems, /id="human-design-system"/);
});

test("Systems and the planetary explorer remain discoverable without a profile", () => {
  assert.match(navigation, /\{ href: "\/systems", label: "Systems", icon: Database \}/);
  assert.doesNotMatch(navigation, /\.\.\.\(profile \? \[\{ href: "\/systems"/);
  assert.match(systems, /<InteractivePlanetaryPreview \/>/);
  assert.ok(systems.indexOf("<InteractivePlanetaryPreview />") < systems.indexOf("No active profile to inspect"));
  assert.ok(systems.includes("min-h-[75vh] pb-10 pt-28"));
  assert.match(systems, /Opening educational planetary explorer/);
  assert.match(planetaryPreview, /data-testid="planetary-educational-preview"/);
  assert.match(planetaryPreview, /not a personal chart/);
  assert.match(planetaryPreview, /positions are decorative/);
  assert.match(planetaryPreview, /useReducedMotion\(\)/);
  assert.match(planetaryPreview, /aria-pressed=\{selectedKey === planet.key\}/);
  assert.match(planetaryPreview, /onKeyDown=/);
  assert.match(planetaryPreview, /href="\/create"/);
  assert.doesNotMatch(planetaryPreview, /birthTime|longitude|houseCusps|natalLongitude/);
});


test("Galactic card keeps symbolic frequency non-physical and stable coverage evidence-only", () => {
  assert.match(galacticCard, /non-reversible symbolic token derived from the governed fingerprint/);
  assert.match(galacticCard, /not a measured physical or spiritual frequency/);
  assert.match(galacticCard, /grid grid-cols-3/);
  assert.doesNotMatch(galacticCard, />Traits</);
  assert.match(galacticCard, /personality context remains supporting reflection only and is excluded from this stable coverage score/);
});

test("identity shows its current biography before decorative charts and never repeats raw stored houses",()=>{
  assert.ok(offline.indexOf("Your Biography") < offline.indexOf("<SoulSignature"));
  assert.match(offline,/const displayFullNatal = verifiedFullNatal/);
  assert.match(offline,/ultimateCodex\.placements\.map/);
  assert.match(offline,/ultimateCodex\.supportingPoints\.filter/);
  assert.doesNotMatch(offline,/Object\.entries\(verifiedPlanets\)|verifiedNorthNode\?\.house|verifiedChiron\?\.house/);
});
