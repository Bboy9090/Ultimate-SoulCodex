import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {personalChartCusps,personalPlanetHouse,admittedChartLongitude} from "../client/src/lib/personalChartGeometry";
import {personalAtlasOverview,personalAtlasPlacements,verifiedHouseCusps} from "../client/src/lib/personalAstrologyAtlas";
import {buildUltimateCodexSynthesis} from "../client/src/lib/ultimateCodexSynthesis";
import {buildClarityReadingModel} from "../client/src/lib/clarityReadingModel";
import {circleViewerPlacements} from "../client/src/lib/soulCircleClient";
const chart=()=>JSON.parse(readFileSync("tests/pwa/fixtures/partial-chart.json","utf8")).astrologyData;
const keys=["sun","moon","mercury"];
function views(data:any,key:string){
 const profile={verifiedAstrologyData:data};
 const clarity=buildClarityReadingModel(profile);
 const technical=buildUltimateCodexSynthesis(profile);
 const atlas=personalAtlasOverview(data);
 const circle=circleViewerPlacements(data);
 return [clarity.planetaryReadings?.find(x=>x.key===key)?.house,technical.placements.find(x=>x.key===key)?.house,atlas.find(x=>x.key===key)?.house,circle.find(x=>x.key===key)?.house].map(x=>x??null);
}
test("retained partial chart has the same verified houses across four reading surfaces",()=>{
 const data=chart();
 assert.equal(personalChartCusps(data).length,12);
 assert.equal(verifiedHouseCusps(data).length,12);
 for(const key of keys){
  assert.equal(personalPlanetHouse(data,key),11);
  assert.deepEqual(views(data,key),[11,11,11,11]);
 }
});
test("mismatched assignments preserve admitted signs but withhold houses across surfaces",()=>{
 const data=chart();data.planetaryHouses.mercury=10;
 assert.deepEqual(views(data,"mercury"),[null,null,null,null]);
 assert.deepEqual(views(data,"sun"),[11,11,11,11]);
 assert.equal(personalAtlasOverview(data).find(x=>x.key==="mercury")?.sign,"Virgo");
 assert.equal(personalAtlasPlacements(data).some(x=>x.key==="mercury"),false);
});
test("missing or corrupted cusps and invalid Rising remove house assignments without erasing supported signs",()=>{
 for(const change of [
  (c:any)=>c.houses.pop(),
  (c:any)=>{c.houses[4]={...c.houses[0]}},
  (c:any)=>{c.rising.internalCandidate.longitude+=1},
  (c:any)=>{c.rising.internalCandidate.longitude="0xd7"},
  (c:any)=>{c.houseSystem="whole-sign"},
 ]){
  const data=chart();change(data);
  assert.equal(verifiedHouseCusps(data).length,0);
  assert.deepEqual(personalAtlasPlacements(data),[]);
  for(const key of keys)assert.deepEqual(views(data,key),[null,null,null,null]);
  assert.equal(personalAtlasOverview(data).find(x=>x.key==="sun")?.sign,"Virgo");
 }
});
test("unsupported precision or contradictory sign aliases cannot create houses",()=>{
 const data=chart();
 data.planets.mercury.longitude=360;
 assert.equal(admittedChartLongitude(data,"mercury"),null);
 assert.deepEqual(views(data,"mercury"),[null,null,null,null]);
 const conflicting=chart();
 conflicting.sun={...conflicting.planets.sun,sign:"Aries"};
 assert.equal(admittedChartLongitude(conflicting,"sun"),null);
 assert.equal(personalAtlasOverview(conflicting).some(x=>x.key==="sun"),false);
 assert.equal(personalAtlasPlacements(conflicting).some(x=>x.key==="sun"),false);
});
