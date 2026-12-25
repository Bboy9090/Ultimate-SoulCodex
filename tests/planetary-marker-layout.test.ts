import assert from "node:assert/strict";
import test from "node:test";
import { layoutPlanetaryMarkers, PLANET_MARKER_MIN_SEPARATION } from "../client/src/lib/planetaryMarkerLayout";

const keys = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"];
const dist = (a: {x:number;y:number}, b: {x:number;y:number}) => Math.hypot(a.x-b.x,a.y-b.y);
function verify(longitudes: number[]) {
  const input = longitudes.map((longitude, i) => ({ key: keys[i], longitude }));
  const markers = layoutPlanetaryMarkers(input);
  assert.equal(markers.length, input.length);
  assert.deepEqual(markers, layoutPlanetaryMarkers(input));
  for (const [i, result] of markers.entries()) {
    assert.equal(result.key, input[i].key);
    // Independent coordinate derivation, not a call to the function under test.
    const a = longitudes[i] * Math.PI / 180;
    assert.ok(Math.abs(result.anchor.x - (180 + 132 * Math.sin(a))) < 1e-8);
    assert.ok(Math.abs(result.anchor.y - (180 - 132 * Math.cos(a))) < 1e-8);
    assert.equal(result.displaced, dist(result.anchor, result.marker) > 1e-6);
    assert.ok(result.marker.x >= 32 && result.marker.x <= 328);
    assert.ok(result.marker.y >= 32 && result.marker.y <= 328);
    for (const prior of markers.slice(0, i)) {
      assert.ok(dist(result.marker, prior.marker) >= PLANET_MARKER_MIN_SEPARATION - 1e-8, `${prior.key} overlaps ${result.key}`);
    }
  }
  return markers;
}

test("independent longitude anchors and nonoverlapping controls for an exact conjunction", () => {
  for (let angle = 0; angle < 360; angle += 5) {
    const markers = verify(keys.map(() => angle));
    assert.equal(markers.filter(p => p.displaced).length, 9);
  }
});
test("observed clustered chart and deterministic varied corpus stay separately selectable", () => {
  const markers = verify([174.43, 157.08, 159.59]);
  assert.ok(markers.some(p => p.displaced));
  for (let seed = 0; seed < 360; seed++) verify(keys.map((_, i) => (seed * (i + 5) + i * i * 17.1) % 360));
});
test("isolated placements stay at their anchor and absent or invalid geometry is not plotted", () => {
  const result = verify([0, 90, 180, 270]);
  assert.ok(result.every(p => !p.displaced));
  assert.deepEqual(layoutPlanetaryMarkers([{ key: "unknown", longitude: null }, { key: "invalid", longitude: NaN }, { key: "negative", longitude: -1 }, { key: "overflow", longitude: 360 }]), []);
});
