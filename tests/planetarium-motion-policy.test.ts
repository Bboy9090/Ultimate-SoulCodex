import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { planetariumMotionState } from "../client/src/hooks/usePlanetariumMotion";
import { COSMIC_MOTION_OPTIONS } from "../client/src/lib/cosmicMotionPreference";
import { layoutPlanetaryMarkers } from "../client/src/lib/planetaryMarkerLayout";

test("planetarium suppresses motion for system/access/data preferences before any presentation mode", () => {
  const baseline = { mode: "full" as const, reduced: false, dataSaver: false, visible: true, inView: true, paused: false };
  for (const mode of COSMIC_MOTION_OPTIONS) {
    for (const reduced of [false, true]) for (const dataSaver of [false, true]) {
      for (const visible of [false, true]) for (const inView of [false, true]) for (const paused of [false, true]) {
        const expected = mode === "still" || reduced || dataSaver ? "suppressed" : paused ? "paused" : visible && inView ? mode : "offscreen";
        assert.equal(planetariumMotionState({ mode, reduced, dataSaver, visible, inView, paused }), expected);
      }
    }
  }
  assert.equal(planetariumMotionState(baseline), "full");
  assert.equal(planetariumMotionState({ ...baseline, mode: "ambient" }), "ambient");
  assert.equal(planetariumMotionState({ ...baseline, mode: "still" }), "suppressed");
  assert.equal(planetariumMotionState({ ...baseline, visible: false }), "offscreen");
  assert.equal(planetariumMotionState({ ...baseline, inView: false }), "offscreen");
  assert.equal(planetariumMotionState({ ...baseline, paused: true }), "paused");
});

test("presentation preference never changes admitted longitude or touch controls", () => {
  // Explicit synthetic conjunction and unavailable longitude. Independent
  // coordinate calculation checks the focal reticle's geometric source.
  const planets = [{key:"sun",longitude:174.429628413812},{key:"moon",longitude:157.07915897482337},{key:"mercury",longitude:159.59083599891835},{key:"venus",longitude:null}];
  const before = layoutPlanetaryMarkers(planets);
  assert.equal(before.length, 3);
  assert.ok(before.some(marker => marker.displaced));
  for (const [i, marker] of before.entries()) {
    const angle = planets[i].longitude! * Math.PI / 180;
    assert.ok(Math.abs(marker.anchor.x - (180 + 132 * Math.sin(angle))) < 1e-8);
    assert.ok(Math.abs(marker.anchor.y - (180 - 132 * Math.cos(angle))) < 1e-8);
  }
  for (const mode of COSMIC_MOTION_OPTIONS) {
    planetariumMotionState({mode, reduced: false, dataSaver: false, visible: true, inView: true, paused: false});
    assert.deepEqual(layoutPlanetaryMarkers(planets), before);
  }
});

test("ornament styles cannot animate the longitude reticle or positioned buttons", () => {
  const component = readFileSync("client/src/components/InteractivePlanetarySystem.tsx", "utf8");
  const stylesheet = readFileSync("client/src/theme/planetarium.css", "utf8");
  assert.match(component, /data-testid="planetarium-active-longitude"/);
  assert.match(component, /x2=\{activeGeometry\.anchor\.x\} y2=\{activeGeometry\.anchor\.y\}/);
  assert.match(component, /r=\{VERIFIED_PLANET_HIT_RADIUS\}/);
  assert.equal((component.match(/<svg\b/g) ?? []).length, 1);
  assert.doesNotMatch(component, /requestAnimationFrame|repeat: Infinity|Math\.random/);
  const animatedSelectors = Array.from(stylesheet.matchAll(/([^{}]+)\{\s*animation:\s*sco-planetarium-[^;]+;/g), m => m[1].trim());
  assert.equal(animatedSelectors.length, 4);
  for (const selector of animatedSelectors) {
    assert.match(selector, /\.sco-planetarium-(far-stars|orbital-light|beacon|halo)$/);
    assert.match(selector, /data-motion-state="full"/);
    assert.doesNotMatch(selector, /planetarium-active-longitude|verified-planet|picker/);
  }
});
