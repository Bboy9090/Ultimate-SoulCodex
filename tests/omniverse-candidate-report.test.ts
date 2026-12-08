import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {parseCandidateReportInput,runCandidateReport} from "../scripts/omniverse-candidate-report";
import {calculateVedicCandidate} from "../server/services/vedic-sidereal-candidate";
import {calculateBaziCandidate,calculateBaziSolarClockCandidate} from "../packages/astrology/bazi-calendar-candidate";

const fixture={birthInstantUtc:"2000-01-07T12:00:00Z",timezone:"UTC",latitude:0,longitude:0,dashaYearDays:365.25,dayBoundary:"midnight",clock:"civil"} as const;
test("developer report uses the two actual isolated engines and never promotes a result",()=>{
 const report=runCandidateReport(fixture);
 assert.equal(report.qualified,false);
 assert.equal(report.productionAdmission,false);
 assert.deepEqual(report.vedic,calculateVedicCandidate({birthInstantUtc:fixture.birthInstantUtc,latitude:0,longitude:0,dashaYearDays:365.25}));
 assert.deepEqual(report.bazi,calculateBaziCandidate({birthInstantUtc:fixture.birthInstantUtc,timezone:"UTC",dayBoundary:"midnight"}));
 assert.equal(report.vedic.qualified,false);
 assert.equal(report.bazi.qualified,false);
 assert.deepEqual([report.bazi.year?.characters,report.bazi.month?.characters,report.bazi.day?.characters,report.bazi.hour?.characters],["己卯","丁丑","甲子","庚午"]);
});
test("apparent-solar clock is explicit and matches the candidate calculation",()=>{
 const input={...fixture,clock:"apparent-solar",birthInstantUtc:"2024-03-10T07:00:00Z",latitude:40.7,longitude:-74,timezone:"America/New_York"} as const;
 const report=runCandidateReport(input);
 assert.deepEqual(report.bazi,calculateBaziSolarClockCandidate({birthInstantUtc:input.birthInstantUtc,latitude:input.latitude,longitude:input.longitude,timezone:input.timezone,dayBoundary:input.dayBoundary}));
 assert.equal(report.bazi.hour?.branch,"Chou");
 assert.equal(report.productionAdmission,false);
});
test("missing, extra and malformed report inputs fail closed",()=>{
 for(const key of Object.keys(fixture)){
  const partial:Record<string,unknown>={...fixture};
  delete partial[key];
  assert.throws(()=>parseCandidateReportInput(partial),RangeError);
 }
 for(const value of [null,[],{...fixture,fullBirthName:"not needed"},{...fixture,timezone:"Not/AZone"},{...fixture,latitude:"0"},{...fixture,longitude:180},{...fixture,dayBoundary:"automatic"},{...fixture,clock:"auto"},{...fixture,dashaYearDays:365}]){
  assert.throws(()=>parseCandidateReportInput(value),RangeError);
 }
 for(const utc of ["","2000-02-30T12:00:00Z","2000-01-07T12:00:00","1800-01-01T00:00:00Z"])assert.throws(()=>runCandidateReport({...fixture,birthInstantUtc:utc}),RangeError);
});
test("the developer report remains outside canonical browser and server entrypoints",()=>{
 for(const file of ["client/src/App.tsx","client/src/main.tsx","server/index.ts","server/routes.ts"]){
  assert.doesNotMatch(readFileSync(file,"utf8"),/omniverse-candidate-report/);
 }
});
