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

function pointHouses(data:any,key:string,id:string){
 const profile={verifiedAstrologyData:data};
 const clarity=buildClarityReadingModel(profile).signals.find(x=>x.id===id)?.value;
 const technical=buildUltimateCodexSynthesis(profile).supportingPoints.find(x=>x.key===key)?.house;
 const atlas=personalAtlasOverview(data).find(x=>x.key===key)?.house;
 const circle=circleViewerPlacements(data).find(x=>x.key===key)?.house;
 const match=typeof clarity==="string"?clarity.match(/House (\d+)/):null;
 return [match?Number(match[1]):null,technical??null,atlas??null,circle??null];
}
test("retained reference supporting points agree across all four local reading surfaces",()=>{
 const data=chart();
 for(const [key,id,house] of [["northNode","north-node",3],["southNode","south-node",9],["chiron","chiron",9]] as const){
  assert.deepEqual(pointHouses(data,key,id),[house,house,house,house],key);
 }
});
test("contradictory supporting houses, angles and cusp boundaries fail closed across local views",()=>{
 for(const change of [
  (c:any)=>{c.chiron.house=8},
  (c:any)=>{c.chiron.longitude=0},
  (c:any)=>{c.chiron.longitude=c.houses[8].longitude},
  (c:any)=>{c.houses.pop()},
  (c:any)=>{c.rising.internalCandidate.longitude+=1},
 ]){
  const data=chart();change(data);
  assert.deepEqual(pointHouses(data,"chiron","chiron"),[null,null,null,null]);
  assert.equal(personalAtlasPlacements(data).some(x=>x.key==="chiron"),false);
 }
});
test("Midheaven cannot claim exact geometry with a different cusp receipt",()=>{
 const data=chart();
 data.midheaven.evidenceArtifactId="different-artifact";
 const profile={verifiedAstrologyData:data};
 const point=buildUltimateCodexSynthesis(profile).supportingPoints.find(x=>x.key==="midheaven");
 assert.equal(point?.longitude,null);
 assert.equal(point?.degree,null);
 assert.equal(buildClarityReadingModel(profile).signals.some(x=>x.id==="midheaven"),false);
 assert.equal(personalAtlasOverview(data).some(x=>x.key==="midheaven"),false);
});

test("a non-opposed mean-node pair with a verified label cannot claim exact houses",()=>{
 const data=chart();
 data.northNode.longitude=302;
 for(const [key,id] of [["northNode","north-node"],["southNode","south-node"]] as const){
  assert.deepEqual(pointHouses(data,key,id),[null,null,null,null]);
  const point=buildUltimateCodexSynthesis({verifiedAstrologyData:data}).supportingPoints.find(x=>x.key===key);
  assert.equal(point?.longitude,null);
 }
});
