import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {calcLifePath,calcLifePathReduction,calcBirthday,calcBirthdayReduction,calcPersonalYear,calcPersonalMonth,calcAvailableNameNumerology,reduceNumerology} from "@soulcodex/core";
import * as astro from "../packages/astrology/numerology";
import * as legacy from "../numerology";
import * as service from "../services/numerology";
import {calculateNumerology as server} from "../server/services/numerology";

test("all numerology adapter paths agree on date arithmetic, including master-sensitive dates",()=>{
 for(let year=1980;year<=2030;year++)for(let month=1;month<=12;month++)for(let day=1;day<=28;day++){
  const date=[year,String(month).padStart(2,"0"),String(day).padStart(2,"0")].join("-");
  const expected=calcLifePath(date);
  for(const adapter of [astro,legacy,service]){
   assert.equal(adapter.lifePath(date),expected,date);
   assert.equal(adapter.birthDay(date),calcBirthday(date),date);
   assert.equal(adapter.personalYear(date,new Date(2026,6,1)),calcPersonalYear(date,2026),date);
  }
 }
 assert.deepEqual(calcLifePathReduction("1990-09-17").reductionPath,[2016,9]);
 assert.deepEqual(calcBirthdayReduction("1990-09-17").reductionPath,[17,8]);
 assert.equal(astro.lifePath("2026-02-29"),null);
 assert.equal(legacy.birthDay("not a date"),null);
 assert.throws(()=>reduceNumerology(Number.MAX_SAFE_INTEGER+1));
});
test("missing, unsupported and partial name subsets preserve date results",()=>{
 for(const name of ["","李","John 李","Lynn","Ada","Élodie","Æ","B"]){
  const result=server(name,"1990-09-17");
  const expected=calcAvailableNameNumerology(name,"1990-09-17");
  assert.equal(result.status,"resolved");
  assert.equal(result.lifePath,9);
  assert.equal(result.expression,expected.expression);
  assert.equal(result.soulUrge,expected.soulUrge);
  assert.equal(result.personality,expected.personality);
  assert.equal(result.maturity,expected.maturity);
  assert.equal(astro.expressionNumber(name),expected.expression);
  assert.equal(legacy.soulUrge(name),expected.soulUrge);
  assert.equal(astro.personalityNumber(name),expected.personality);
 }
 assert.deepEqual(calcAvailableNameNumerology("John 李","1990-09-17"),{expression:null,soulUrge:null,personality:null,maturity:null});
 assert.equal(calcAvailableNameNumerology("Lynn").soulUrge,null);
 assert.equal(calcAvailableNameNumerology("Æ").personality,null);
});
test("calendar rollover is not an increment of the already reduced cycle number",()=>{
 let counterexample=false;
 for(let year=2020;year<2030;year++)for(let m=1;m<=12;m++)for(let d=1;d<=28;d++){
  const date="1990-"+String(m).padStart(2,"0")+"-"+String(d).padStart(2,"0");
  const a=calcPersonalYear(date,year),b=calcPersonalYear(date,year+1);
  if(calcPersonalMonth(b,1)!==reduceNumerology(calcPersonalMonth(a,12)+1).value)counterexample=true;
 }
 assert.equal(counterexample,true);
 const page=readFileSync("client/src/pages/TimelinePage.tsx","utf8");
 assert.match(page,/calcPersonalYear\(birthData.month, birthData.day, year \+ 1\)/);
 assert.match(page,/calcPersonalMonth\(nextYear, 1\)/);
 assert.doesNotMatch(page,/getNextMonthNum\(personalMonth\)/);
});
test("Omniverse atmosphere is decorative and integrated with existing evidence controls",()=>{
 const field=readFileSync("client/src/components/OmniverseField.tsx","utf8");
 const atlas=readFileSync("client/src/components/SoulAtlasInstruments.tsx","utf8");
 const orbit=readFileSync("client/src/components/SoulOrbit.tsx","utf8");
 const css=readFileSync("client/src/theme/soul-astral-instruments.css","utf8");
 assert.match(field,/aria-hidden="true"/);
 assert.doesNotMatch(field,/Math\.random|requestAnimationFrame|setInterval|fetch\(/);
 assert.match(atlas,/pulseKey=\{focus.id\+":"\+view\}/);
 assert.match(atlas,/11,22,33\].includes\(m.value\)/);
 assert.match(orbit,/pulseKey=\{selected\?\.id\?\?"none"\}/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(css,/data-cosmic-motion="still"/);
 const systems=readFileSync("client/src/pages/SystemsDetailsPage.tsx","utf8");
 assert.match(systems,/<NumerologyConstellation values=\{numerology\}/);
 assert.match(systems,/allowName=\{canSeeFullNumerology\}/);
});
