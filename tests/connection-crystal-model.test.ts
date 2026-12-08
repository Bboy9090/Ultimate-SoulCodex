import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {connectionCrystalModel,CRYSTAL_SIGNS} from "../client/src/lib/connectionCrystalModel";
import type {ChartPlacementMatch} from "../client/src/lib/friendChartCompatibility";
const row=(key:string,yours:typeof CRYSTAL_SIGNS[number],theirs:typeof CRYSTAL_SIGNS[number]):ChartPlacementMatch=>({key,yours:{key,sign:yours},theirs:{key,sign:theirs},score:0,signal:"different sign pattern",sameHouse:null});

test("one admitted theme lights one slot on both crystals; unsupported themes do not enter",()=>{
 const data=connectionCrystalModel([row("moon","Virgo","Libra"),row("sun","Leo","Aries")]);
 assert.equal(data.available,1);
 assert.deepEqual(data.sides[0].categories,[5,null,null,null]);
 assert.deepEqual(data.sides[1].categories,[6,null,null,null]);
 assert.equal(connectionCrystalModel([]).available,0);
});
test("all sign pairings are categorical, independent of heuristic scores or house overlays",()=>{
 for(const a of CRYSTAL_SIGNS)for(const b of CRYSTAL_SIGNS){
  const m=row("moon",a,b);
  const result=connectionCrystalModel([m]);
  assert.equal(result.available,1);
  assert.deepEqual(result,connectionCrystalModel([{...m,score:100,signal:"same sign",sameHouse:true,yours:{...m.yours,house:1},theirs:{...m.theirs,house:12}}]));
  assert.equal(result.sides[0].categories[0],CRYSTAL_SIGNS.indexOf(a));
  assert.equal(result.sides[1].categories[0],CRYSTAL_SIGNS.indexOf(b));
 }
});
test("duplicate, mismatched and invalid rows cannot illuminate either side",()=>{
 const a=row("moon","Virgo","Libra");
 for(const rows of [[a,a],[{...a,theirs:{...a.theirs,key:"venus"}}],[{...a,yours:{...a.yours,sign:"unknown" as never}}]]){
  const result=connectionCrystalModel(rows);
  assert.equal(result.available,0);
  assert.deepEqual(result.sides.map(s=>s.categories),[[null,null,null,null],[null,null,null,null]]);
 }
});
test("narrowing shared themes removes their visual information immediately",()=>{
 const a=row("moon","Virgo","Libra"),b=row("mercury","Gemini","Virgo");
 const full=connectionCrystalModel([a,b]);
 assert.equal(full.available,2);
 assert.notDeepEqual(full,connectionCrystalModel([a]));
 assert.deepEqual(connectionCrystalModel([a]).sides.map(s=>s.categories[1]),[null,null]);
 assert.deepEqual(connectionCrystalModel([b,a]),full);
});
test("the actual lens receives only admitted matches and renders no extra identity data",()=>{
 const page=readFileSync("client/src/pages/SoulCircleFriendPage.tsx","utf8");
 const lens=readFileSync("client/src/components/RelationshipLens.tsx","utf8");
 const scene=readFileSync("client/src/components/ConnectionCrystalScene.tsx","utf8");
 assert.match(page,/<RelationshipLens matches=\{admittedMatches\}/);
 assert.match(lens,/<ConnectionCrystalScene matches=\{available\}/);
 assert.doesNotMatch(scene,/localStorage|fetch\(|requestAnimationFrame|Math\.random/);
});
