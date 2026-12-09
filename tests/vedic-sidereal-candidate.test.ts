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

// Independently generated numerical comparison corpus, Swiss Ephemeris 2.10.03.
// Public synthetic coordinates and times; not stored user data.
const additionalVectors=[
  ["1910-02-12T05:20:00Z",22.3,114.2,22.6017560699,[300.03465934,329.28131739,275.26901668,300.51341296,19.17922867,171.66385586,356.33746256],54.05487273],
  ["1925-12-21T18:45:00Z",-33.9,18.4,22.8231727416,[246.59281182,327.81108055,228.09233479,291.26366835,212.91103491,273.70612604,208.97792199],79.10713144],
  ["1940-06-01T00:15:00Z",59.9,10.7,23.0248630768,[47.32524812,349.76579868,59.32369545,79.91095964,76.24983782,10.46196167,15.95583183],311.35238465],
  ["1965-08-31T23:57:00Z",-12,-77,23.3775207103,[134.96931073,203.82012928,116.9151063,171.46983834,194.00303433,64.29850146,320.87999615],328.8422324],
  ["1985-01-23T13:12:00Z",-34.6,-58.4,23.6484379905,[279.84305432,308.51722272,262.89718773,326.87256663,328.66658388,273.08568275,212.94994403],329.99282399],
  ["2010-05-14T17:05:00Z",14.6,120.98,24.0018982174,[29.79090185,38.12805787,8.95148219,59.59166175,114.42476875,332.40005902,154.04417964],311.20794614],
  ["2035-09-08T06:00:00Z",-41.3,174.8,24.3556034177,[141.08952048,215.96358495,166.14552708,149.16285762,330.52808821,26.36150512,109.31538026],321.40778354],
  ["2075-04-16T15:45:00Z",-54.8,-68.3,24.9089636229,[1.89321739,16.75904771,20.24826143,334.54432401,353.73999681,130.00773628,233.29020058],44.87054748],
  ["2023-07-11T13:35:00Z",23.1,72.6,24.1857103992,[84.83141019,13.33631874,96.58478349,122.07479316,126.47321152,16.83019177,312.56932995],259.88825893],
  ["2023-07-11T03:17:00Z",23.1,72.6,24.1856939842,[84.42216807,7.6752253,95.74251406,121.90616119,126.21208677,16.76410276,312.58533153],120.00120242],
] as const;
for(const [utc,latitude,longitude,mean,planets,asc] of additionalVectors)test("additional historical reference "+utc,()=>{
  assert.ok(Math.abs(meanLahiriCandidate(utc)-mean)<0.000001);
  const result=calculateVedicCandidate({birthInstantUtc:utc,latitude,longitude,dashaYearDays:365.25});
  for(const [i,body] of ["sun","moon","mercury","venus","mars","jupiter","saturn"].entries()){
    assert.ok(delta(result.planets[body].longitude,planets[i])<0.03,body+" error "+delta(result.planets[body].longitude,planets[i]));
  }
  assert.ok(delta(result.ascendant.longitude,asc)<0.03,"asc error "+delta(result.ascendant.longitude,asc));
  assert.equal(result.qualified,false);
});
test("independent Moon mansion and Ascendant sign boundary instants withhold affected labels",()=>{
  const lunar=calculateVedicCandidate({birthInstantUtc:"2023-07-11T13:35:00Z",latitude:23.1,longitude:72.6,dashaYearDays:365.25});
  assert.equal(lunar.planets.moon.nakshatra,null);
  assert.equal(lunar.planets.moon.pada,null);
  assert.equal(lunar.dashas,null);
  const rising=calculateVedicCandidate({birthInstantUtc:"2023-07-11T03:17:00Z",latitude:23.1,longitude:72.6,dashaYearDays:365.25});
  assert.equal(rising.ascendant.sign,null);
});
test("all 27 mansion boundaries and 108 pada boundaries withhold uncertain classifications",()=>{
  for(let i=0;i<27;i++){
    const lon=i*360/27;
    assert.equal(classifySiderealCandidate(lon).nakshatra,null);
    assert.equal(classifySiderealCandidate(lon).pada,null);
    const before=classifySiderealCandidate((lon-0.1+360)%360);
    const after=classifySiderealCandidate((lon+0.1)%360);
    assert.equal(before.nakshatraIndex,(i+26)%27);
    assert.equal(after.nakshatraIndex,i);
    assert.equal(before.pada,4);
    assert.equal(after.pada,1);
  }
  for(let i=0;i<108;i++)assert.equal(classifySiderealCandidate(i*360/108).pada,null);
});

// Independent calendar arithmetic: Python datetime(2000,1,1,12, UTC)
// + timedelta(days=nominalAge*yearDays), with a Moon halfway through Ashwini.
// This checks conversion to calendar instants, not a second astronomical engine.
test("Vimshottari half-mansion calendar reference for both declared nominal years",()=>{
 const references=[
 [360,["1996-07-20T12:00:00.000Z","2003-06-14T12:00:00.000Z","2023-03-01T12:00:00.000Z","2029-01-28T12:00:00.000Z","2038-12-07T12:00:00.000Z","2045-10-31T12:00:00.000Z","2063-07-29T12:00:00.000Z","2079-05-06T12:00:00.000Z","2098-01-26T12:00:00.000Z","2114-10-30T12:00:00.000Z"]],
 [365.25,["1996-07-02T03:00:00.000Z","2003-07-02T21:00:00.000Z","2023-07-02T21:00:00.000Z","2029-07-02T09:00:00.000Z","2039-07-02T21:00:00.000Z","2046-07-02T15:00:00.000Z","2064-07-02T03:00:00.000Z","2080-07-02T03:00:00.000Z","2099-07-02T21:00:00.000Z","2116-07-03T03:00:00.000Z"]]
 ] as const;
 for(const [yearDays,expected] of references){
  const d=vimshottariCandidate("2000-01-01T12:00:00Z",20/3,yearDays)!;
  assert.deepEqual([d.periods[0].startsAtUtc,...d.periods.map(p=>p.endsAtUtc)],expected);
  assert.equal(d.periods[0].startAgeYears,-3.5);
  assert.equal(d.periods[8].endAgeYears,116.5); // remainder of containing cycle, not 120 years after birth
 }
});
test("Vedic candidate reports only required input fields and rejects unsupported nominal year",()=>{
 const base={birthInstantUtc:"2000-01-01T12:00:00Z",latitude:0,longitude:0,dashaYearDays:360 as const};
 const expanded={...base,unrelatedPrivateField:"synthetic-private-marker"};
 const result=calculateVedicCandidate(expanded);
 assert.deepEqual(result.input,{...base,birthInstantUtc:"2000-01-01T12:00:00.000Z"});
 assert.equal(JSON.stringify(result).includes("synthetic-private-marker"),false);
 assert.throws(()=>calculateVedicCandidate({...base,dashaYearDays:365 as never}),RangeError);
 assert.equal(result.qualified,false);
});
