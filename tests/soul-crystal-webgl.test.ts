import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {buildSoulCrystal,buildSoulCrystalTriangles,CRYSTAL_VIEWS} from "../client/src/lib/soulCrystalGeometry";
import {crystalVertexData,CRYSTAL_VERTEX_STRIDE,type CrystalMaterial} from "../client/src/lib/soulCrystalWebGL";
const materials:CrystalMaterial[]=[{color:"#a1c9b8",confidence:"verified"},{color:"#f0c0d0",confidence:"stable"},{color:"#bbabef",confidence:"verified"},{color:"#efd19b",confidence:"deterministic"}];
test("WebGL shares the exact SVG projection and preserves camera-space depth and normals",()=>{
 for(const view of CRYSTAL_VIEWS)for(let slot=0;slot<4;slot++)for(let category=0;category<12;category++){
  const cuts:(number|null)[]=[null,null,null,null];cuts[slot]=category;
  const svg=buildSoulCrystal(cuts,view),triangles=buildSoulCrystalTriangles(cuts,view);
  const data=crystalVertexData(cuts,view,materials,slot);
  assert.equal(data.length,triangles.length*3*CRYSTAL_VERTEX_STRIDE);
  assert.ok(data.every(Number.isFinite));
  for(let i=0;i<triangles.length;i++){
   const t=triangles[i],f=svg[i];
   assert.equal(t.key,f.key);assert.equal(t.slot,f.slot);
   assert.equal(t.vertices.map(p=>[180+p[0],180-p[1]].map(n=>Number(n.toFixed(3))).join(",")).join(" "),f.points);
   for(let j=0;j<3;j++){
    const k=(i*3+j)*CRYSTAL_VERTEX_STRIDE;
    assert.ok(Math.abs(data[k]-t.vertices[j][0]/180)<1e-6);
    assert.ok(Math.abs(data[k+1]-t.vertices[j][1]/180)<1e-6);
    assert.ok(Math.abs(data[k+2]+t.vertices[j][2]/180)<1e-6);
    assert.ok(Math.abs(Math.hypot(...data.slice(k+3,k+6))-1)<1e-6);
    assert.equal(data[k+6]+data[k+7]+data[k+8],1);
    assert.ok(Math.abs(data[k+12]-(t.slot===slot?(slot===1?.55:.94):.18))<1e-6);
   }
  }
 }
});
test("unavailable material does not leak a categorical cut, color or selection highlight",()=>{
 const unavailable=materials.map(m=>({...m,confidence:"unavailable" as const}));
 for(const view of CRYSTAL_VIEWS){
  const neutral=crystalVertexData([null,null,null,null],view,unavailable,0);
  assert.deepEqual(crystalVertexData([0,5,8,11],view,unavailable,3),neutral);
  assert.deepEqual(crystalVertexData([-1,12,NaN,Infinity],view,materials,3),neutral);
 }
 assert.throws(()=>crystalVertexData([null],"front",materials,0),RangeError);
});
test("preview remains explicit, bounded and does not introduce a permanent frame loop",()=>{
 const source=readFileSync("client/src/components/SoulCrystalWebGLCanvas.tsx","utf8");
 const signature=readFileSync("client/src/components/SoulAtlasInstruments.tsx","utf8");
 assert.match(signature,/useState<"svg"\|"webgl">\("svg"\)/);
 assert.match(signature,/WebGL context lost; SVG artwork restored/);
 assert.match(source,/width=\{540\} height=\{540\}/);
 assert.match(source,/removeEventListener\("webglcontextlost",lost\)/);
 assert.doesNotMatch(source,/requestAnimationFrame|setInterval|fetch\(|localStorage|WEBGL_debug_renderer_info/);
});
