import assert from "node:assert/strict";
import test from "node:test";
import {reflectionReceipts} from "../client/src/components/SynthesisReflectionInspector";
import type {ClaritySignal,ClarityReadingModel} from "../client/src/lib/clarityReadingModel";
const sun:ClaritySignal={id:"sun",label:"Sun",value:"Virgo",confidence:"verified",source:"fixture astronomy",calculationCertainty:"verified",evidenceStatus:"verified-source",interpretationConfidence:"not-applicable"};
const life:ClaritySignal={id:"life-path",label:"Life Path",value:"9",confidence:"deterministic",source:"fixture arithmetic",calculationCertainty:"deterministic",evidenceStatus:"calculated",interpretationConfidence:"not-applicable"};
const bridge:NonNullable<ClarityReadingModel["diamondConnections"]>[number]={kind:"shared theme",signalIds:["sun","life-path"],reflection:"Synthetic reflection",action:"Synthetic action",counterexample:"Synthetic disconfirmation"};
test("reflection receipts are complete, unique and currently admitted",()=>{
 assert.deepEqual(reflectionReceipts([bridge],[sun,life])[0].sources,[sun,life]);
 const stable:ClaritySignal={...sun,confidence:"stable",calculationCertainty:"range-stable",evidenceStatus:"stable-across-range"};
 assert.equal(reflectionReceipts([bridge],[stable,life]).length,1);
 for(const rows of [[sun],[sun,life,life],[{...sun,confidence:"tentative" as const},life],[{...sun,evidenceStatus:"unresolved" as const},life],[sun,{...life,calculationCertainty:"unverified" as const}]]){
  assert.deepEqual(reflectionReceipts([bridge],rows),[]);
 }
 assert.deepEqual(reflectionReceipts([{...bridge,signalIds:["sun","sun"]}],[sun,life]),[]);
 assert.deepEqual(reflectionReceipts([{...bridge,signalIds:["sun"]}],[sun,life]),[]);
});
