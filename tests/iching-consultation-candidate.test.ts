import assert from "node:assert/strict";
import { test } from "node:test";
import { hexagramByNumber,hexagramByMask,flipHexagramLines,interpretCastCandidate } from "../packages/astrology/iching-consultation-candidate";
import { registryEntry } from "../shared/system-registry";

test("all 64 King Wen numbers and unique line patterns have complete structural records and original reflections",()=>{
  const rows=Array.from({length:64},(_,i)=>hexagramByNumber(i+1));
  assert.equal(new Set(rows.map(x=>x.mask)).size,64);
  assert.equal(new Set(rows.map(x=>x.reflection)).size,64);
  assert.equal(new Set(rows.map(x=>x.chinese)).size,64);
  for(const row of rows){
    assert.equal(hexagramByMask(row.mask).number,row.number);
    assert.equal(row.symbol.codePointAt(0),0x4dc0+row.number-1);
    assert.ok(row.reflection.length>20);
  }
});
test("independent trigram reference examples detect row/column reversal",()=>{
  for(const [number,mask,lower,upper] of [
    [1,63,"Heaven","Heaven"],[2,0,"Earth","Earth"],[3,17,"Thunder","Water"],[4,34,"Water","Mountain"],
    [11,7,"Heaven","Earth"],[12,56,"Earth","Heaven"],[41,35,"Lake","Mountain"],[26,39,"Heaven","Mountain"],
    [63,21,"Fire","Water"],[64,42,"Water","Fire"]
  ] as const){
    const h=hexagramByNumber(number);
    assert.deepEqual([h.mask,h.lower,h.upper],[mask,lower,upper]);
  }
});
test("published consultation vector 41 to 26 flips only line three",()=>{
  const result=interpretCastCandidate([7,7,6,8,8,7]);
  assert.equal(result.base.number,41);assert.equal(result.relating?.number,26);
  assert.deepEqual(result.changingLines,[3]);assert.equal(result.changingMask,4);
});
test("all old yang or all old yin yield complementary figures",()=>{
  assert.equal(interpretCastCandidate([9,9,9,9,9,9]).relating?.number,2);
  assert.equal(interpretCastCandidate([6,6,6,6,6,6]).relating?.number,1);
});
test("no changing lines yields no separate relating figure",()=>{
  const result=interpretCastCandidate([7,8,7,8,7,8]);
  assert.equal(result.base.number,63);assert.equal(result.relating,null);
  assert.deepEqual(result.changingLines,[]);
});
test("all 4096 valid base/mask combinations invert only specified lines and are reversible",()=>{
  for(let base=0;base<64;base++)for(let mask=0;mask<64;mask++){
    const result=flipHexagramLines(base,mask);
    for(let i=0;i<6;i++)assert.equal((result.mask>>i)&1,((base>>i)&1)^((mask>>i)&1));
    assert.equal(flipHexagramLines(result.mask,mask).mask,base);
    const cast=Array.from({length:6},(_,i)=>((base>>i)&1)?(((mask>>i)&1)?9:7):(((mask>>i)&1)?6:8));
    const consultation=interpretCastCandidate(cast);
    assert.equal(consultation.base.mask,base);
    assert.equal(consultation.relating?.mask??base,result.mask);
  }
});
test("invalid lines and indices reject rather than default",()=>{
  for(const values of [[],[7,7,7,7,7],[7,7,7,7,7,10],[7,7,7,7,7,6.5],Array(6),[7,7,7,7,7,undefined] as unknown as number[]])assert.throws(()=>interpretCastCandidate(values),RangeError);
  for(const n of [-1,0,65,1.5,NaN])assert.throws(()=>hexagramByNumber(n),RangeError);
  for(const n of [-1,64,1.5,NaN])assert.throws(()=>hexagramByMask(n),RangeError);
});
test("consultation candidate cannot promote birth identity",()=>{
  assert.equal(interpretCastCandidate([7,7,7,7,7,7]).qualified,false);
  assert.equal(registryEntry("i-ching")?.mayInfluenceUltimateCodex,false);
  assert.equal(registryEntry("i-ching")?.state,"unavailable");
});
