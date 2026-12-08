import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {siderealGeometryCandidate,lunarYearCandidate,NAKSHATRA_NAMES,TRIGRAMS} from "../shared/omniverse-system-candidates";
import {registryEntry} from "../shared/system-registry";
import {calculateNumerology} from "../server/services/numerology";

// Independent Swiss Ephemeris 2.10.03 Moshier, SE_SIDM_LAHIRI,
// swe_get_ayanamsa_ex_ut + swe_calc_ut, generic dates at 12:00 UTC.
// These test conversion only, NOT end-to-end ephemeris accuracy.
const fixtures=[
 {epoch:"1980-01-01T12:00:00Z",offset:23.575561930356056,tropical:280.22443199,sidereal:256.64887006},
 {epoch:"1980-01-01T12:00:00Z",offset:23.575561930356056,tropical:89.73618466,sidereal:66.16062273},
 {epoch:"2000-01-01T12:00:00Z",offset:23.853222486029065,tropical:280.36891968,sidereal:256.51569719},
 {epoch:"2000-01-01T12:00:00Z",offset:23.853222486029065,tropical:223.32377544,sidereal:199.47055295},
 {epoch:"2026-12-08T12:00:00Z",offset:24.23589803126216,tropical:256.40194893,sidereal:232.16605089},
 {epoch:"2026-12-08T12:00:00Z",offset:24.23589803126216,tropical:250.51434342,sidereal:226.27844539},
];
test("sidereal candidate matches independently generated reference geometry with supplied epoch offset",()=>{
 for(const fixture of fixtures){
  const value=siderealGeometryCandidate(fixture.tropical,fixture.offset);
  assert.ok(value,fixture.epoch);
  assert.equal(value.status,"calculated_unverified");
  assert.ok(Math.abs(value.longitude-fixture.sidereal)<0.000001,fixture.epoch);
 }
 assert.equal(siderealGeometryCandidate(0,0)?.nakshatra,"Ashwini");
 assert.equal(siderealGeometryCandidate(0,1)?.nakshatra,"Revati");
 assert.equal(siderealGeometryCandidate(0,1)?.pada,4);
 assert.equal(siderealGeometryCandidate(360-0.000001,0)?.pada,4);
 assert.equal(siderealGeometryCandidate(120,0)?.nakshatra,"Magha");
 for(const bad of [NaN,Infinity,-1,360])assert.equal(siderealGeometryCandidate(bad,0),null);
 assert.equal(siderealGeometryCandidate(0,NaN),null);
 assert.equal(new Set(NAKSHATRA_NAMES).size,27);
});
test("lunar-calendar year changes at published HKO reference boundaries, not January 1",()=>{
 // HKO https://www.hko.gov.hk/en/education/astronomy-and-time/time-service/00506-what-year-is-it-today.html
 // HKO https://www.hko.gov.hk/en/Observatorys-Blog/109092/No-Lunar-New-Year%E2%80%99s-Eve-on-the-30th-Day-for-Five-Consecutive-Years
 for(const [date,animal,element,year] of [
  ["2018-02-15","Rooster","Fire",2017],["2018-02-16","Dog","Earth",2018],
  ["2026-02-16","Snake","Wood",2025],["2026-02-17","Horse","Fire",2026],
 ] as const){
  const value=lunarYearCandidate(date);assert.ok(value,date);
  assert.deepEqual([value.animal,value.element,value.lunarYear],[animal,element,year]);
  assert.equal(value.status,"calculated_unverified");
 }
 for(const date of ["2026-02-29","2026-13-01","1900-01-01","2101-01-01","not-a-date"])assert.equal(lunarYearCandidate(date),null);
});
test("trigram reference has eight distinct patterns; no birth assignment or registry promotion",()=>{
 assert.equal(new Set(TRIGRAMS.map(t=>t.lines.join(""))).size,8);
 assert.deepEqual(TRIGRAMS.find(t=>t.id==="zhen")?.lines,[1,0,0]);
 assert.deepEqual(TRIGRAMS.find(t=>t.id==="gen")?.lines,[0,0,1]);
 for(const id of ["vedic-astrology","chinese-astrology","gene-keys","i-ching"])assert.equal(registryEntry(id)?.mayInfluenceUltimateCodex,false);
 const page=readFileSync("client/src/components/OmniverseTraditions.tsx","utf8");
 assert.doesNotMatch(page,/useActiveProfile|fullBirthName|calculateGeneKeys|calculateIChing|calculateVedicAstrology/);
});
test("missing birth name copy is distinct from unsupported name copy",()=>{
 const absent=calculateNumerology(undefined,"2000-01-01");
 const unsupported=calculateNumerology("李","2000-01-01");
 assert.equal(absent.status,"resolved");assert.equal(unsupported.status,"resolved");
 assert.equal(absent.expression,null);assert.equal(unsupported.expression,null);
 assert.equal(absent.lifePath,unsupported.lifePath);
 assert.equal(absent.interpretations.expression,"Expression unavailable: full birth name was not supplied.");
 assert.match(unsupported.interpretations.expression,/unsupported/);
});
test("visual enhancements remain bounded and evidence-admitted",()=>{
 const atlas=readFileSync("client/src/components/SoulAtlasInstruments.tsx","utf8");
 const planets=readFileSync("client/src/components/InteractivePlanetaryPreview.tsx","utf8");
 const relation=readFileSync("client/src/components/RelationshipLens.tsx","utf8");
 const css=readFileSync("client/src/theme/soul-astral-instruments.css","utf8");
 assert.match(atlas,/if\(!f.signal\)return null/);
 assert.match(atlas,/signature-cut-/);
 assert.doesNotMatch(planets,/repeat:\s*Infinity|requestAnimationFrame/);
 assert.match(planets,/sco-planet-core/);
 assert.match(relation,/sco-fusion-art/);
 assert.match(css,/data-cosmic-motion="still".*sco-fusion-art/);
 assert.match(css,/prefers-reduced-motion:reduce.*sco-fusion-art/);
});
