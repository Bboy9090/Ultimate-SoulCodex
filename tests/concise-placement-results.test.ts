import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ATLAS_SIGNS } from "../client/src/lib/astrologyAtlas";
import { compactPlacement, compactPlanetRows, compactHouseReading } from "../client/src/lib/compactChartReading";
import { chartPlacementReading } from "../client/src/lib/chartPlacementReading";
import { buildClarityReadingModel } from "../client/src/lib/clarityReadingModel";
import { CoreChartResults, CompactPlanetResults } from "../client/src/components/CompactChartResults";

const bodies = ["sun", "moon", "rising", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"];
const fixture = () => JSON.parse(readFileSync(new URL("./pwa/fixtures/partial-chart.json", import.meta.url), "utf8")).astrologyData;
const free = { fullNameNumerology: false, humanDesignCore: false, interpretationDepth: false };
const verified = "Verified placement · symbolic interpretation";
const range = "Stable across full birth-time range · symbolic interpretation";

test("all 132 compact placements have unique concise role-specific symbolic prompts", () => {
  const all = [];
  for (const sign of ATLAS_SIGNS) {
    const meanings = bodies.map(body => {
      const result = compactPlacement(body, sign);
      assert.ok(result, `${body} ${sign}`);
      assert.ok(result.meaning.split(/\s+/).length <= 20, result.meaning);
      assert.doesNotMatch(result.meaning, /you (?:are|always|will|definitely)|guarantee|undefined|NaN/i);
      return result.meaning;
    });
    assert.equal(new Set(meanings).size, bodies.length, sign);
    all.push(...meanings);
  }
  for (const body of bodies) {
    assert.equal(new Set(ATLAS_SIGNS.map(sign => compactPlacement(body, sign)!.meaning)).size, 12, body);
  }
  assert.equal(new Set(all).size, 132);
  assert.equal(compactPlacement("constructor", "Virgo"), null);
  assert.equal(compactPlacement("sun", "unknown"), null);
  assert.match(compactPlacement("sun", "Virgo")!.meaning, /identity.*practical service/);
  assert.match(compactPlacement("moon", "Virgo")!.meaning, /emotional.*calm/);
  assert.match(compactPlacement("rising", "Virgo")!.meaning, /first approach/);
  assert.match(compactPlacement("mercury", "Virgo")!.meaning, /observations.*explanation/);
});

test("house meanings are all distinct and invalid house values stay unavailable", () => {
  const domains = Array.from({ length: 12 }, (_, i) => compactHouseReading(i + 1)?.domain);
  assert.equal(new Set(domains).size, 12);
  assert.ok(domains.every(Boolean));
  for (const house of [null, undefined, NaN, -1, Infinity, 1.5, 0, 13, "11" as any]) {
    assert.equal(compactHouseReading(house), null);
  }
  const exact = compactPlanetRows([chartPlacementReading("mercury", "Virgo", 11, verified)!])[0];
  assert.equal(exact.house, 11);
  assert.match(exact.houseDomain!, /friendships, groups, collective projects/);
});

test("range-stable placements with stale house data never claim an exact house in Free, Plus, or compact presentation", () => {
  for (const evidence of [range, "Stable across full birth-time range", "Virgo · stable across birth-time range"]) {
    for (const paid of [false, true]) {
      const result = chartPlacementReading("moon", "Virgo", 11, evidence, paid)!;
      assert.equal(result.house, null);
      assert.doesNotMatch(JSON.stringify(result), /House \d/);
      assert.match(result.meaning, /house is unresolved/);
      if (paid) assert.ok(result.depth?.reflection);
    }
  }
  // Test that the compact projection also protects a hypothetical legacy row.
  const legacy = { ...chartPlacementReading("moon", "Virgo", 11, verified)!, evidence: range };
  const compact = compactPlanetRows([legacy])[0];
  assert.equal(compact.house, null);
  assert.equal(compact.houseDomain, null);
  assert.equal(compact.evidence, "Range-stable");
});

test("real compact result rendering shows qualified Sun and Moon houses and an intact unresolved state", () => {
  const model = buildClarityReadingModel({ verifiedAstrologyData: fixture(), birthDate: "1990-09-17" }, free);
  const core = renderToStaticMarkup(React.createElement(CoreChartResults, { model }));
  assert.match(core, /data-testid="diamond-core-sun-house">House 11/);
  assert.match(core, /data-testid="diamond-core-moon-house">House 11/);
  assert.doesNotMatch(core, /data-testid="diamond-core-rising-house"/);
  assert.match(core, /Symbolic prompts, not measured traits/);
  const compact = renderToStaticMarkup(React.createElement(CompactPlanetResults, { model }));
  assert.match(compact, /House 11 · Community &amp; aspirations — friendships, groups, collective projects/);
  assert.match(compact, /Mercury · Virgo/);
  assert.doesNotMatch(compact, /House 99/);

  const changed = fixture();
  changed.planetaryHouses.sun = 5; // deliberately conflicts with admitted geometry
  const mismatch = buildClarityReadingModel({ verifiedAstrologyData: changed }, free);
  const corrected = renderToStaticMarkup(React.createElement(CoreChartResults, { model: mismatch }));
  assert.doesNotMatch(corrected, /data-testid="diamond-core-sun-house"/);
  assert.match(corrected, /data-testid="diamond-core-moon-house">House 11/);

  const unknown = buildClarityReadingModel({}, free);
  const unavailable = renderToStaticMarkup(React.createElement(CoreChartResults, { model: unknown }));
  assert.equal((unavailable.match(/Not available/g) ?? []).length, 3);
  assert.doesNotMatch(unavailable, /scd-core-copy|House \d/);
});
