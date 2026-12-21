import assert from "node:assert/strict";
import test from "node:test";
import { compactPlacement, compactPlanetRows } from "../client/src/lib/compactChartReading";
import { chartPlacementReading } from "../client/src/lib/chartPlacementReading";
const VERIFIED = "Verified placement · symbolic interpretation";
const STABLE = "Stable across full birth-time range · symbolic interpretation";

test("familiar placements explain distinct roles even in the same sign", () => {
  const sun = compactPlacement("sun", "Virgo")!;
  const moon = compactPlacement("moon", "Virgo")!;
  const rising = compactPlacement("rising", "Virgo")!;
  assert.deepEqual(new Set([sun.role, moon.role, rising.role]).size, 3);
  assert.equal(sun.approach, moon.approach);
  assert.equal(new Set([sun.meaning, moon.meaning, rising.meaning]).size, 3);
  assert.equal(compactPlacement("chiron", "Virgo"), null);
  assert.equal(compactPlacement("sun", "fake"), null);
});
test("compact rows retain only actual admitted houses, withhold range precision and reject ambiguous rows", () => {
  const verified = chartPlacementReading("sun", "Virgo", 6, VERIFIED)!;
  const stable = chartPlacementReading("moon", "Libra", 9, STABLE)!;
  const unresolved = chartPlacementReading("mars", "Aries", null, VERIFIED)!;
  const other = chartPlacementReading("venus", "Leo", 5, "unverified")!;
  const rows = compactPlanetRows([verified,stable,unresolved,other]);
  assert.deepEqual(rows.map(row => [row.key,row.house,row.houseName,row.evidence]), [["sun",6,"Routines & care","Verified source"],["moon",null,null,"Range-stable"],["mars",null,null,"Verified source"]]);
  assert.deepEqual(compactPlanetRows([verified,verified]), []);
  assert.deepEqual(compactPlanetRows([{...verified,sign:"unknown" as any}]), []);
  assert.equal(compactPlanetRows([{...verified,house:99}])[0].house, null);
});
