import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { permitsUltraVista } from "../client/src/lib/cinematicVistaPolicy";

function vp8Dimensions(file: Buffer) {
  assert.equal(file.toString("ascii",0,4),"RIFF");
  assert.equal(file.toString("ascii",8,12),"WEBP");
  for(let i=12;i+8<file.length;) {
    const fourcc=file.toString("ascii",i,i+4), len=file.readUInt32LE(i+4);
    if(fourcc==="VP8 ") {
      assert.deepEqual([...file.subarray(i+11,i+14)],[0x9d,0x01,0x2a]);
      return [file.readUInt16LE(i+14)&0x3fff,file.readUInt16LE(i+16)&0x3fff];
    }
    if(fourcc==="VP8X") return [1+file.readUIntLE(i+12,3),1+file.readUIntLE(i+15,3)];
    i+=8+len+(len%2);
  }
  throw Error("No supported WebP image data");
}
test("native procedural 8K and compact fallback are separately dimensioned and within budgets", () => {
  const hi=readFileSync("client/src/assets/cosmic-vista-8k.webp");
  const low=readFileSync("client/src/assets/cosmic-vista.webp");
  const original=readFileSync("client/src/assets/omniverse-vista.webp");
  assert.deepEqual(vp8Dimensions(hi),[7680,4320]);
  assert.deepEqual(vp8Dimensions(low),[1920,1080]);
  assert.deepEqual(vp8Dimensions(original),[1672,941]);
  assert.ok(low.length<120_000, "compact backdrop exceeds mobile budget");
  assert.ok(hi.length<500_000, "optional 8K backdrop exceeds compressed size budget");
  assert.notEqual(createHash("sha256").update(low).digest("hex"),createHash("sha256").update(hi).digest("hex"));
});
test("high resolution is allowed only on a large fine-pointer display without reduced data or contrast", () => {
  const full={wideDisplay:true,finePointer:true,reducedData:false,highContrast:false,visible:true};
  assert.equal(permitsUltraVista(full),true);
  for(const key of Object.keys(full) as (keyof typeof full)[]) {
    assert.equal(permitsUltraVista({...full,[key]:!full[key]}),false,key);
  }
});
test("optional imagery never replaces the offline fallback or intercepts input", () => {
  const source=readFileSync("client/src/components/CosmicAtmosphere.tsx","utf8");
  const style=readFileSync("client/src/theme/cosmic-cinematic.css","utf8");
  assert.match(source,/cinematicVista from "@\/assets\/cosmic-vista\.webp"/);
  assert.match(source,/allowUltra && <img[\s\S]*src=\{ultraVista\}[\s\S]*loading="lazy"/);
  assert.match(source,/onError=\{\(\) => setUltraReady\(false\)\}/);
  assert.match(source,/min-width: 3200px/);
  assert.match(source,/prefers-reduced-data: reduce/);
  assert.match(source,/connection\?\.saveData === true/);
  assert.match(style,/pointer-events: none/);
  assert.match(style,/\.sc-cinematic-image\[data-ready="true"\]/);
  assert.match(source,/typeof/); // existing browser-side effect guard stays present
});
