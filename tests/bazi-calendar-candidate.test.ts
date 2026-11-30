import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateBaziCandidate, sexagenaryCivilDay, sexagenaryPillar } from "../packages/astrology/bazi-calendar-candidate";
import { registryEntry } from "../shared/system-registry";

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
