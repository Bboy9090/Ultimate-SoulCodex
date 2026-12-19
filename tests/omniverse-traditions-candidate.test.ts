import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {siderealGeometryCandidate,lunarYearCandidate,NAKSHATRA_NAMES,TRIGRAMS,sexagenaryCivilDay} from "../shared/omniverse-system-candidates";
import {KING_WEN,lookupHexagram,hexagramFromTrigrams,transformHexagram} from "../shared/omniverse-hexagrams";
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
 assert.match(atlas,/facets.map\(f=>!f.signal\?null:/);
 assert.match(atlas,/buildSoulCrystal\(categories,view\)/);
 assert.match(atlas,/data-cut-state=\{f.signal\?"admitted":"unavailable"\}/);
 assert.doesNotMatch(planets,/repeat:\s*Infinity|requestAnimationFrame/);
 assert.match(planets,/sco-planet-core/);
 assert.match(relation,/<ConnectionCrystalScene matches=\{available\}/);
 assert.match(readFileSync("client/src/components/ConnectionCrystalScene.tsx","utf8"),/sco-fusion-art/);
 assert.match(css,/data-cosmic-motion="still".*sco-fusion-art/);
 assert.match(css,/prefers-reduced-motion:reduce.*sco-fusion-art/);
});

test("all 64 received structures match an independent bottom-to-top reference",()=>{
 // https://yiatlas.com/en/hexagrams — compare line patterns, not the implementation's trigram-pair data.
 const patterns="111111 000000 100010 010001 111010 010111 010000 000010 111011 110111 111000 000111 101111 111101 001000 000100 100110 011001 110000 000011 100101 101001 000001 100000 100111 111001 100001 011110 010010 101101 001110 011100 001111 111100 000101 101000 101011 110101 001010 010100 110001 100011 111110 011111 000110 011000 010110 011010 101110 011101 100100 001001 001011 110100 101100 001101 011011 110110 010011 110010 110011 001100 101010 010101".split(" ");
 assert.equal(KING_WEN.length,64);
 assert.equal(new Set(KING_WEN.map(h=>h.lines.join(""))).size,64);
 for(const [i,h] of KING_WEN.entries()){
  assert.equal(h.number,i+1);
  assert.equal(h.lines.join(""),patterns[i]);
  assert.equal(lookupHexagram(h.lines)?.number,h.number);
  assert.equal(hexagramFromTrigrams(h.lower,h.upper)?.number,h.number);
  assert.equal(h.glyph.codePointAt(0),0x4dc0+i);
 }
 for(const bad of [null,[],[1,1,1,1,1,2],[1,1,1,1,1,"1"],Array(6)])assert.equal(lookupHexagram(bad),null);
});
test("every hexagram and every possible line selection transforms reversibly",()=>{
 let checked=0;
 for(const h of KING_WEN)for(let mask=0;mask<64;mask++){
  const lines=Array.from({length:6},(_,i)=>i+1).filter(n=>mask&(1<<(n-1)));
  const result=transformHexagram(h.number,lines);assert.ok(result);
  assert.deepEqual(result.lines,h.lines.map((v,i)=>lines.includes(i+1)?1-v:v));
  assert.equal(transformHexagram(result.number,lines)?.number,h.number);
  checked++;
 }
 assert.equal(checked,4096);
 assert.equal(transformHexagram(1,[1,2,3,4,5,6])?.number,2);
 assert.equal(transformHexagram(64,[1,2,3,4,5,6])?.number,63);
 for(const bad of [[0],[7],[1,1],[NaN],Array(1)])assert.equal(transformHexagram(1,bad),null);
 assert.equal(transformHexagram(65,[]),null);
});
test("civil day uses Gregorian validation and continuous 60-day arithmetic",()=>{
 // Anchor and equation: https://ytliu0.github.io/ChineseCalendar/sexagenary
 // Additional published anchor dates: https://cellariushoroscope.com/en-gb/four-pillars-of-destiny
 for(const [date,stem,branch] of [["2019-01-27","Jia","Zi"],["2000-01-01","Wu","Wu"],["2024-02-10","Jia","Chen"],["2006-04-01","Geng","Shen"],["2019-01-26","Gui","Hai"],["2019-01-28","Yi","Chou"]]){
  const row=sexagenaryCivilDay(date);assert.ok(row,date);
  assert.deepEqual([row.stem,row.branch],[stem,branch],date);
  assert.equal(row.status,"calculated_unverified");
 }
 assert.equal(sexagenaryCivilDay("2019-03-28")?.cycleNumber,1);
 assert.equal(sexagenaryCivilDay("2024-02-29")?.cycleNumber,sexagenaryCivilDay("2024-02-28")!.cycleNumber+1===61?1:sexagenaryCivilDay("2024-02-28")!.cycleNumber+1);
 for(const bad of ["2026-02-29","1900-01-01","2101-01-01","2026-01-01T00:00:00Z",""])assert.equal(sexagenaryCivilDay(bad),null);
});
