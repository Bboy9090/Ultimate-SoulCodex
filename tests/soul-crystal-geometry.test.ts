import assert from "node:assert/strict";
import test from "node:test";
import {buildSoulCrystal,CRYSTAL_VIEWS} from "../client/src/lib/soulCrystalGeometry";
import {readFileSync} from "node:fs";

test("all categorical cuts remain finite, nondegenerate and bounded in every camera view",()=>{
 const baseline=[null,null,null,null];
 for(const view of CRYSTAL_VIEWS)for(let slot=0;slot<4;slot++)for(let category=0;category<12;category++){
  const values=baseline.slice() as (number|null)[];values[slot]=category;
  const faces=buildSoulCrystal(values,view);
  assert.ok(faces.length>=18&&faces.length<=48);
  assert.equal(new Set(faces.map(f=>f.key)).size,faces.length);
  assert.deepEqual(faces,buildSoulCrystal(values,view));
  for(const face of faces){
   assert.ok(Number.isFinite(face.depth));
   const p=face.points.split(" ").map(v=>v.split(",").map(Number));
   assert.equal(p.length,3);
   assert.ok(p.flat().every(n=>Number.isFinite(n)&&n>=0&&n<=360));
   const area=(p[1][0]-p[0][0])*(p[2][1]-p[0][1])-(p[1][1]-p[0][1])*(p[2][0]-p[0][0]);
   assert.ok(Math.abs(area)>0.01);
  }
 }
});
test("each categorical slot has twelve distinguishable cuts when inspecting all views",()=>{
 for(let slot=0;slot<4;slot++){
  const keys=new Set<string>();
  for(let n=0;n<12;n++){
   const values:(number|null)[]=[null,null,null,null];values[slot]=n;
   keys.add(JSON.stringify(CRYSTAL_VIEWS.map(view=>buildSoulCrystal(values,view).filter(f=>f.slot===slot))));
  }
  assert.equal(keys.size,12);
 }
 const neutral=buildSoulCrystal([null,null,null,null],"front");
 assert.deepEqual(buildSoulCrystal([-1,NaN,Infinity,12],"front"),neutral);
 assert.throws(()=>buildSoulCrystal([null],"front"),RangeError);
 assert.notDeepEqual(buildSoulCrystal([0,1,2,3],"front"),buildSoulCrystal([0,1,2,3],"reverse"));
});
test("only admitted signature facets enter the projected mesh",()=>{
 const ui=readFileSync("client/src/components/SoulAtlasInstruments.tsx","utf8");
 assert.match(ui,/const facets=getSignatureFacets\(signals\)/);
 assert.match(ui,/facets.map\(f=>!f.signal\?null:/);
 assert.match(ui,/buildSoulCrystal\(categories,view\)/);
 const model=readFileSync("client/src/lib/soulCrystalGeometry.ts","utf8");
 assert.doesNotMatch(model,/Math\.random|fetch\(|localStorage|requestAnimationFrame/);
});
