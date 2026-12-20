import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateBaziCandidate, calculateBaziSolarClockCandidate, sexagenaryCivilDay, sexagenaryPillar } from "../packages/astrology/bazi-calendar-candidate";
import { registryEntry } from "../shared/system-registry";
import { sexagenaryCivilDay as observatoryCivilDay } from "../shared/omniverse-system-candidates";

const chart=(birthInstantUtc:string,timezone="UTC",dayBoundary:"midnight"|"zi-hour"="midnight")=>calculateBaziCandidate({birthInstantUtc,timezone,dayBoundary});
test("calendar reference: 1949-10-01 Jia-Zi",()=>assert.equal(sexagenaryCivilDay("1949-10-01").characters,"甲子"));
test("calendar reference: 2000-01-07 Jia-Zi",()=>assert.equal(sexagenaryCivilDay("2000-01-07").characters,"甲子"));
test("calendar reference: 1990-09-17 Yi-You",()=>assert.equal(sexagenaryCivilDay("1990-09-17").characters,"乙酉"));
test("calendar reference: 2024-02-03 Ding-You",()=>assert.equal(sexagenaryCivilDay("2024-02-03").characters,"丁酉"));
test("calendar reference: 2024-02-05 Ji-Hai",()=>assert.equal(sexagenaryCivilDay("2024-02-05").characters,"己亥"));
test("60 cycle is unique, wraps, and handles negative offsets",()=>{
  assert.equal(new Set(Array.from({length:60},(_,i)=>sexagenaryPillar(i).characters)).size,60);
  assert.equal(sexagenaryPillar(-1).characters,"癸亥");
  assert.equal(sexagenaryPillar(60).characters,"甲子");
  assert.throws(()=>sexagenaryPillar(0.5),RangeError);
});
test("2000 January reference year/month/day and HKO Jia day Wu hour",()=>{
  const b=chart("2000-01-07T12:00:00Z");
  assert.deepEqual([b.year?.characters,b.month?.characters,b.day.characters,b.hour.characters],["己卯","丁丑","甲子","庚午"]);
  assert.deepEqual(b.dayMaster,{stem:"Jia",element:"Wood",polarity:"Yang"});
  assert.equal(Object.values(b.visibleElementCounts!).reduce((a,x)=>a+x,0),8);
});
test("Li Chun 2024 changes solar year/month before the lunar new year",()=>{
  const before=chart("2024-02-04T06:00:00Z","Asia/Hong_Kong");
  const after=chart("2024-02-04T11:00:00Z","Asia/Hong_Kong");
  assert.deepEqual([before.year?.characters,before.month?.characters],["癸卯","乙丑"]);
  assert.deepEqual([after.year?.characters,after.month?.characters],["甲辰","丙寅"]);
});
test("White Dew 2024 changes month independently of year",()=>{
  const before=chart("2024-09-07T01:00:00Z","Asia/Hong_Kong");
  const after=chart("2024-09-07T06:00:00Z","Asia/Hong_Kong");
  assert.equal(before.year?.characters,"甲辰");assert.equal(after.year?.characters,"甲辰");
  assert.equal(before.month?.characters,"壬申");assert.equal(after.month?.characters,"癸酉");
});
test("term boundary guard withholds year/month and visible counts",()=>{
  const b=chart("2024-02-04T08:27:00Z","Asia/Hong_Kong");
  assert.equal(b.status,"solar-boundary-unresolved");
  assert.equal(b.year,null);assert.equal(b.month,null);assert.equal(b.visibleElementCounts,null);
  assert.equal(b.day.characters,"戊戌");
});
test("civil Zi hour and day rollover conventions are explicit",()=>{
  const early=chart("2000-01-07T22:59:00Z");
  const late=chart("2000-01-07T23:00:00Z");
  const rolled=chart("2000-01-07T23:00:00Z","UTC","zi-hour");
  assert.equal(early.hour.branch,"Hai");assert.equal(late.hour.branch,"Zi");
  assert.equal(late.day.characters,"甲子");assert.equal(late.hour.characters,"甲子");
  assert.equal(rolled.day.characters,"乙丑");assert.equal(rolled.hour.characters,"丙子");
  assert.equal(chart("2000-01-08T01:00:00Z").hour.characters,"丁丑");
});
test("timezone and DST use the instant, not host clock or guessed offset",()=>{
  const ny=chart("2024-03-10T07:00:00Z","America/New_York");
  assert.equal(ny.hour.branch,"Yin");
  const previous=chart("2000-01-07T02:00:00Z","America/New_York");
  assert.equal(previous.civilDate,"2000-01-06");assert.equal(previous.day.characters,"癸亥");
  assert.equal(chart("2000-01-07T02:00:00Z","UTC").day.characters,"甲子");
  const early=chart("2024-11-03T05:30:00Z","America/New_York");
  const late=chart("2024-11-03T06:30:00Z","America/New_York");
  assert.equal(early.hour.characters,late.hour.characters);
  assert.notEqual(early.input.birthInstantUtc,late.input.birthInstantUtc);
});
test("malformed inputs and unsupported dates fail closed",()=>{
  for(const value of ["","2024-02-30T12:00:00Z","2024-03-10T02:30:00","2024-01-01T24:00:00Z","1800-01-01T00:00:00Z"])assert.throws(()=>chart(value),RangeError);
  assert.throws(()=>chart("2024-01-01T00:00:00Z",""),RangeError);
  assert.throws(()=>chart("2024-01-01T00:00:00Z","Not/AZone"),RangeError);
  assert.throws(()=>sexagenaryCivilDay("2023-02-29"),RangeError);
  assert.equal(chart("2000-01-07T12:00:00.123Z").day.characters,"甲子");
});
test("candidate never upgrades production registry",()=>{
  assert.equal(chart("2000-01-07T12:00:00Z").qualified,false);
  assert.equal(registryEntry("chinese-astrology")?.mayInfluenceUltimateCodex,false);
  assert.equal(registryEntry("chinese-astrology")?.state,"unavailable");
});

// HKO annual solar-term tables, based on HM Nautical Almanac Office and US Naval Observatory.
// Times are HKT (UTC+8), rounded to minutes; explicit expected pillars from HKO stem/branch tables.
const hkoJie = [
  ["2015-01-06T00:21:00+08:00","甲午","丙子","甲午","丁丑"],
  ["2015-02-04T11:58:00+08:00","甲午","丁丑","乙未","戊寅"],
  ["2015-03-06T05:56:00+08:00","乙未","戊寅","乙未","己卯"],
  ["2015-04-05T10:39:00+08:00","乙未","己卯","乙未","庚辰"],
  ["2015-05-06T03:53:00+08:00","乙未","庚辰","乙未","辛巳"],
  ["2015-06-06T07:58:00+08:00","乙未","辛巳","乙未","壬午"],
  ["2015-07-07T18:12:00+08:00","乙未","壬午","乙未","癸未"],
  ["2015-08-08T04:01:00+08:00","乙未","癸未","乙未","甲申"],
  ["2015-09-08T07:00:00+08:00","乙未","甲申","乙未","乙酉"],
  ["2015-10-08T22:43:00+08:00","乙未","乙酉","乙未","丙戌"],
  ["2015-11-08T01:59:00+08:00","乙未","丙戌","乙未","丁亥"],
  ["2015-12-07T18:53:00+08:00","乙未","丁亥","乙未","戊子"],
  ["2016-01-06T06:08:00+08:00","乙未","戊子","乙未","己丑"],
  ["2016-02-04T17:46:00+08:00","乙未","己丑","丙申","庚寅"],
  ["2016-03-05T11:44:00+08:00","丙申","庚寅","丙申","辛卯"],
  ["2016-04-04T16:28:00+08:00","丙申","辛卯","丙申","壬辰"],
  ["2016-05-05T09:42:00+08:00","丙申","壬辰","丙申","癸巳"],
  ["2016-06-05T13:49:00+08:00","丙申","癸巳","丙申","甲午"],
  ["2016-07-07T00:03:00+08:00","丙申","甲午","丙申","乙未"],
  ["2016-08-07T09:53:00+08:00","丙申","乙未","丙申","丙申"],
  ["2016-09-07T12:51:00+08:00","丙申","丙申","丙申","丁酉"],
  ["2016-10-08T04:33:00+08:00","丙申","丁酉","丙申","戊戌"],
  ["2016-11-07T07:48:00+08:00","丙申","戊戌","丙申","己亥"],
  ["2016-12-07T00:41:00+08:00","丙申","己亥","丙申","庚子"],
] as const;
for(const [term,by,bm,ay,am] of hkoJie)test("HKO independent jie "+term,()=>{
  const time=Date.parse(term);
  const at=(delta:number)=>chart(new Date(time+delta*3600000).toISOString(),"Asia/Hong_Kong");
  assert.deepEqual([at(-3).year?.characters,at(-3).month?.characters],[by,bm]);
  assert.equal(at(0).status,"solar-boundary-unresolved");
  assert.deepEqual([at(3).year?.characters,at(3).month?.characters],[ay,am]);
});
const solar=(birthInstantUtc:string,latitude:number,longitude:number,timezone="UTC",dayBoundary:"midnight"|"zi-hour"="midnight")=>calculateBaziSolarClockCandidate({birthInstantUtc,latitude,longitude,timezone,dayBoundary});
const solarRefs=[
  ["1901-06-15T12:00:00Z",51.5,-0.12,-4.359,"1901-06-15T11:59:26.841"],
  ["1949-10-01T12:00:00Z",39.9,116.4,616.110,"1949-10-01T19:55:52.110"],
  ["2000-01-07T12:00:00Z",0,0,-361.706,"2000-01-07T11:53:58.294"],
  ["2024-03-10T07:00:00Z",40.7,-74,-610.257,"2024-03-10T01:53:49.743"],
  ["2024-11-03T06:30:00Z",40.7,-74,987.138,"2024-11-03T01:50:27.138"],
  ["2099-12-31T12:00:00Z",35.68,139.69,-176.445,"2099-12-31T21:15:49.155"],
  ["2024-01-01T00:05:00Z",0,-179.5,-184.828,"2023-12-31T12:03:55.172"],
  ["2024-01-01T23:58:00Z",0,179.5,-213.027,"2024-01-02T11:52:26.973"],
] as const;
for(const [utc,lat,lon,equation,local] of solarRefs)test("Swiss numerical apparent-clock reference "+utc,()=>{
  const b=solar(utc,lat,lon);
  assert.ok(Math.abs(b.equationOfTimeSeconds-equation)<15,"equation seconds delta "+Math.abs(b.equationOfTimeSeconds-equation));
  assert.ok(Math.abs(Date.parse(b.apparentLocalDateTime+"Z")-Date.parse(local+"Z"))<15000);
  assert.equal(b.clockDate,local.slice(0,10));
  assert.equal(b.qualified,false);
});
test("apparent clock is explicit and does not equate DST wall time with solar time",()=>{
  const b=solar("2024-03-10T07:00:00Z",40.7,-74,"America/New_York");
  assert.equal(b.hour?.branch,"Chou");
  assert.equal(chart("2024-03-10T07:00:00Z","America/New_York").hour.branch,"Yin");
  assert.equal(b.input.clock,"apparent-solar");
});
test("apparent day rollover convention and solar-hour guard",()=>{
  // Mean noon minus ~6 minutes on 2000-01-07; use independently calculated
  // reference offsets to approach local 23:00 without solving with the candidate.
  const near=solar("2000-01-07T23:06:00Z",0,0,"UTC","zi-hour");
  assert.equal(near.status,"boundary-unresolved");
  assert.equal(near.day,null);assert.equal(near.hour,null);
  const later=solar("2000-01-07T23:20:00Z",0,0,"UTC","zi-hour");
  assert.equal(later.day?.characters,"乙丑");assert.equal(later.hour?.characters,"丙子");
  assert.equal(solar("2000-01-07T23:20:00Z",0,0).day?.characters,"甲子");
});
test("solar clock never guesses missing or invalid coordinates",()=>{
  for(const [lat,lon] of [[NaN,0],[0,Infinity],[61,0],[0,180],[0,-181]])assert.throws(()=>solar("2000-01-07T12:00:00Z",lat,lon),RangeError);
});

test("observatory and BaZi candidate agree on every shared-range civil day",()=>{
 const dayMs=86400000;
 let compared=0;
 for(let ms=Date.UTC(1901,0,1);ms<=Date.UTC(2099,11,31);ms+=dayMs){
  const date=new Date(ms).toISOString().slice(0,10);
  const simple=observatoryCivilDay(date),full=sexagenaryCivilDay(date);
  assert.ok(simple,date);
  assert.deepEqual([simple.stem,simple.branch,simple.element,simple.polarity],[full.stem,full.branch,full.stemElement,full.polarity],date);
  compared++;
 }
 assert.equal(compared,(Date.UTC(2100,0,1)-Date.UTC(1901,0,1))/dayMs);
 // The observatory extends one year beyond the candidate; it is not evidence
 // that the candidate accepts that additional range.
 assert.ok(observatoryCivilDay("2100-01-01"));
 assert.throws(()=>sexagenaryCivilDay("2100-01-01"),RangeError);
});

// Independent published HKO 2026 major-term (zhongqi) instants, Hong Kong time.
// https://www.hko.gov.hk/en/gts/astron2026/files/2026SolarTerms24.pdf
// These are NOT jie: crossing them must not change BaZi year/month or invoke
// the jie guard. Expected pillars are enumerated from the HKO stem/month table.
const hkoZhongqi2026=[
 ["2026-01-20T09:45:00+08:00",300,"乙巳","己丑"],
 ["2026-02-18T23:52:00+08:00",330,"丙午","庚寅"],
 ["2026-03-20T22:46:00+08:00",0,"丙午","辛卯"],
 ["2026-04-20T09:39:00+08:00",30,"丙午","壬辰"],
 ["2026-05-21T08:37:00+08:00",60,"丙午","癸巳"],
 ["2026-06-21T16:25:00+08:00",90,"丙午","甲午"],
 ["2026-07-23T03:13:00+08:00",120,"丙午","乙未"],
 ["2026-08-23T10:19:00+08:00",150,"丙午","丙申"],
 ["2026-09-23T08:05:00+08:00",180,"丙午","丁酉"],
 ["2026-10-23T17:38:00+08:00",210,"丙午","戊戌"],
 ["2026-11-22T15:23:00+08:00",240,"丙午","己亥"],
 ["2026-12-22T04:50:00+08:00",270,"丙午","庚子"],
] as const;
for(const [instant,longitude,year,month] of hkoZhongqi2026)test("HKO non-jie control "+instant,()=>{
 const ms=Date.parse(instant);
 for(const zone of ["Asia/Hong_Kong","America/New_York","Pacific/Kiritimati"]){
  for(const hours of [-3,0,3]){
   const c=chart(new Date(ms+hours*3600000).toISOString(),zone);
   assert.deepEqual([c.year?.characters,c.month?.characters],[year,month],zone+" "+hours);
   assert.equal(c.status,"calculated-candidate");
   if(hours===0){const d=Math.abs(c.solarLongitude-longitude);assert.ok(Math.min(d,360-d)<.01,"HKO published minute longitude residual "+Math.min(d,360-d));}
  }
 }
});
test("UTC supported-range edge cannot be bypassed by a timezone's civil year",()=>{
 assert.throws(()=>chart("1900-12-31T23:00:00Z","Asia/Hong_Kong"),RangeError);
 assert.throws(()=>chart("2100-01-01T01:00:00Z","America/New_York"),RangeError);
 assert.throws(()=>chart("1901-01-01T00:00:00Z","America/New_York"),RangeError);
 assert.throws(()=>chart("2099-12-31T23:30:00Z","Asia/Hong_Kong"),RangeError);
 assert.equal(chart("1901-01-01T12:00:00Z").civilDate,"1901-01-01");
 assert.equal(chart("2099-12-31T12:00:00Z").civilDate,"2099-12-31");
 for(const zone of ["+05:30","-0400","+23"])assert.throws(()=>chart("2000-01-07T12:00:00Z",zone),RangeError);
 assert.equal(chart("2000-01-07T12:00:00Z","Etc/GMT+5").civilDate,"2000-01-07");
});
