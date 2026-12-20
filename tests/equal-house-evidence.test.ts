import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {reconciledEqualHouseCusps,reconciledPlanetHouse} from "../client/src/lib/equalHouseEvidence";
const signs=["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"];
function chart(origin:number){
 return {houseSystem:"equal",houses:Array.from({length:12},(_,i)=>{
 const longitude=(origin+i*30)%360;
 return {house:i+1,longitude,degree:longitude%30,sign:signs[Math.floor(longitude/30)],verificationStatus:"verified",policyId:"ASTRO-EQUAL-HOUSE-v1",evidenceArtifactId:"synthetic-fixture"};
 })};
}
test("all twelve house sectors reconcile across the zodiac and wrap at zero",()=>{
 for(let origin=0;origin<360;origin++){
  const rows=reconciledEqualHouseCusps(chart(origin+.25));
  assert.equal(rows.length,12);
  for(let i=0;i<12;i++){
   const middle=(origin+.25+i*30+15)%360;
   assert.equal(reconciledPlanetHouse(rows,middle,i+1),i+1);
   assert.equal(reconciledPlanetHouse(rows,middle,(i+1)%12+1),null);
   assert.equal(reconciledPlanetHouse(rows,rows[i].longitude,i+1),null);
  }
 }
});
test("actual retained partial-chart fixture satisfies the existing geometry contract",()=>{
 const fixture=JSON.parse(readFileSync("tests/pwa/fixtures/partial-chart.json","utf8")).astrologyData;
 const rows=reconciledEqualHouseCusps(fixture);
 assert.equal(rows.length,12);
 for(const key of ["sun","moon","mercury"]){
  assert.equal(reconciledPlanetHouse(rows,fixture.planets[key].internalCandidate.longitude,fixture.planetaryHouses[key]),11);
 }
});
test("invalid cusp inventories and unresolved boundary positions fail closed",()=>{
 for(const mutate of [
 (c:any)=>c.houses.pop(),
 (c:any)=>{delete c.houses[1]},
 (c:any)=>{c.houses[1]={...c.houses[0]}},
 (c:any)=>{c.houses[1].longitude+=.1;c.houses[1].degree+=.1},
 (c:any)=>{c.houses[1].degree=99},
 (c:any)=>{c.houses[1].sign="Ophiuchus"},
 (c:any)=>{c.houses[1].longitude=String(c.houses[1].longitude)},
 (c:any)=>{c.houses[1].evidenceArtifactId="other"},
 (c:any)=>{c.houses[1].verificationStatus="candidate"},
 (c:any)=>{c.houseSystem="placidus"},
 ]){
  const input=chart(215.25);mutate(input);
  assert.deepEqual(reconciledEqualHouseCusps(input),[]);
 }
 const rows=reconciledEqualHouseCusps(chart(215.25));
 for(const value of [null,NaN,Infinity,-1,360,"230.25",true])assert.equal(reconciledPlanetHouse(rows,value,1),null);
 for(const value of [null,0,13,"1",true])assert.equal(reconciledPlanetHouse(rows,230.25,value),null);
 assert.equal(reconciledPlanetHouse(rows,215.255,1),null);
 assert.equal(reconciledPlanetHouse(rows,215.27,1),1);
});
