import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateVedicCandidate, classifySiderealCandidate, meanLahiriCandidate, vimshottariCandidate } from "../server/services/vedic-sidereal-candidate";
import { registryEntry } from "../shared/system-registry";

// Held-out Swiss Ephemeris 2.10.03 SIDM_LAHIRI / FLG_MOSEPH | FLG_SIDEREAL.
// Coordinates and dates are public test vectors, not stored profiles.
// Mean ayanamsa uses get_ayanamsa_ut; sidereal ascendant uses houses_ex with whole-sign option.
const vectors=[
  ["1901-06-15T12:00:00Z",51.5,-0.12,22.480810555024107,[61.172584027,46.615692163,85.783044156,73.360853266,142.434950535,257.582905365,262.056663602],152.54556533859525],
  ["1950-11-05T06:00:00Z",19.07,72.88,23.170511505238576,[199.081054302,135.486094432,201.258115852,196.888091269,246.059197327,304.659418371,155.387385216],263.9987108742493],
  ["2000-01-01T12:00:00Z",0,0,23.857092353708822,[256.515697189,199.470552952,248.036052521,217.71257584,304.110090832,1.399807823,16.54241647],347.52067711857586],
  ["2024-03-20T03:00:00Z",-33.86,151.21,24.195370459072024,[335.801426763,99.570891072,353.240712341,315.971985872,303.576017744,20.690690617,318.030831187],63.472310165607055],
  ["2099-12-31T12:00:00Z",35.68,139.69,25.254249142050014,[254.839830993,125.162012812,261.940016818,294.214091847,4.06761948,175.897727703,180.347269853],129.85210547166415],
] as const;
const delta=(a:number,b:number)=>Math.min(Math.abs(a-b),360-Math.abs(a-b));
for(const [utc,latitude,longitude,mean,planets,asc] of vectors)test("held-out Lahiri geometry "+utc,()=>{
  assert.ok(Math.abs(meanLahiriCandidate(utc)-mean)<0.000001);
  const chart=calculateVedicCandidate({birthInstantUtc:utc,latitude,longitude,dashaYearDays:365.25});
  for(const [i,body] of ["sun","moon","mercury","venus","mars","jupiter","saturn"].entries()){
    assert.ok(delta(chart.planets[body].longitude,planets[i])<0.03,body+" error "+delta(chart.planets[body].longitude,planets[i]));
  }
  assert.ok(delta(chart.ascendant.longitude,asc)<0.03,"asc error "+delta(chart.ascendant.longitude,asc));
  assert.equal(chart.qualified,false);
});
test("historical Lahiri offset changes across centuries",()=>{
  assert.ok(meanLahiriCandidate(vectors[0][0])<meanLahiriCandidate(vectors[4][0])-2.7);
});
test("nakshatra and pada classification and uncertainty around divisions",()=>{
  const before=classifySiderealCandidate(133.2), after=classifySiderealCandidate(133.5);
  assert.equal(before.nakshatra,"Magha");assert.equal(before.pada,4);
  assert.equal(after.nakshatra,"Purva Phalguni");assert.equal(after.pada,1);
  assert.equal(classifySiderealCandidate(360/27*10).nakshatra,null);
  assert.equal(classifySiderealCandidate(10/3).pada,null);
  assert.equal(classifySiderealCandidate(30).sign,null);
  assert.equal(classifySiderealCandidate(0).sign,null);
  assert.equal(classifySiderealCandidate(359.99).nakshatra,null);
});
test("Vimshottari birth balance and nine contiguous periods",()=>{
  const d=vimshottariCandidate("2000-01-01T12:00:00Z",20/3,365.25)!;
  assert.equal(d.periods[0].lord,"Ketu");
  assert.equal(d.periods[0].startAgeYears,-3.5);
  assert.equal(d.periods[0].endAgeYears,3.5);
  assert.equal(d.periods[1].lord,"Venus");
  assert.equal(d.periods.reduce((s,p)=>s+p.nominalYears,0),120);
  for(let i=1;i<9;i++)assert.equal(d.periods[i].startsAtUtc,d.periods[i-1].endsAtUtc);
  const other=vimshottariCandidate("2000-01-01T12:00:00Z",20/3,360)!;
  assert.notEqual(other.periods[0].endsAtUtc,d.periods[0].endsAtUtc);
  assert.equal(vimshottariCandidate("2000-01-01T12:00:00Z",360/27,365.25),null);
});
test("missing/invalid inputs and out-of-scope geometry rejected",()=>{
  for(const utc of ["","2024-02-30T12:00:00Z","2024-01-01T00:00:00","1800-01-01T00:00:00Z"])assert.throws(()=>meanLahiriCandidate(utc),RangeError);
  for(const value of [NaN,Infinity,-1,360])assert.throws(()=>classifySiderealCandidate(value),RangeError);
  assert.throws(()=>calculateVedicCandidate({birthInstantUtc:vectors[0][0],latitude:89,longitude:0,dashaYearDays:365.25}),RangeError);
  assert.equal(registryEntry("vedic-astrology")?.mayInfluenceUltimateCodex,false);
});
