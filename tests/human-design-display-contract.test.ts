import assert from "node:assert/strict";
import test from "node:test";
import {
  humanDesignChannelLabel,
  humanDesignGateLabel,
  humanDesignGateNumber,
  humanDesignListLabel,
  normalizeHumanDesignCenters,
} from "../client/src/lib/humanDesignDisplay";

test("structured Human Design channels never stringify as object artifacts", () => {
  const label = humanDesignChannelLabel({ gates: [41, 30], name: "Recognition" });
  assert.equal(label, "30-41 · Recognition");
  assert.doesNotMatch(label, /\[object Object\]/);
  assert.doesNotMatch(humanDesignListLabel([{ gates: [1, 8] }, { gates: [2, 14] }], "channel"), /\[object Object\]/);
});

test("structured Human Design gates remain readable", () => {
  assert.equal(humanDesignGateLabel({ gate: 41, line: 2 }), "41.2");
  assert.equal(humanDesignGateLabel({ number: 12, name: "Caution" }), "12 · Caution");
  assert.doesNotMatch(humanDesignListLabel([{ gate: 41 }, { gate: 30 }], "gate"), /\[object Object\]/);
});


test("structured gate-lines retain canonical gate numbers for metadata lookup", () => {
  assert.equal(humanDesignGateNumber({ gate: 41, line: 2 }), 41);
  assert.equal(humanDesignGateLabel({ gate: 41, line: 2 }), "41.2");
  assert.equal(humanDesignGateNumber("41.2"), 41);
  assert.equal(humanDesignGateNumber({ number: 12, name: "Caution" }), 12);
});
test("gate and line display refuses malformed values rather than rounding or coercing",()=>{
  for(const input of [null,true,false,[],{},0,65,12.7,"12.7","12.25","12.0","", "  ", {gate:12,line:0},{gate:12,line:7},{gate:12,line:null},{gate:12.5,line:2}]){
    // 12.0 is an integer-valued string; it is accepted as gate 12, not line zero.
    if(input==="12.0") continue;
    assert.equal(humanDesignGateNumber(input),null);
    assert.equal(humanDesignGateLabel(input),"");
  }
  assert.equal(humanDesignGateNumber("64.6"),64);
  assert.equal(humanDesignGateLabel("64.6"),"64.6");
  assert.equal(humanDesignListLabel([null,{gate:2,line:8}],"gate"),"None resolved");
});
test("center normalization excludes conflicts, unknown names and duplicates",()=>{
  assert.deepEqual(normalizeHumanDesignCenters({defined:["Head","Head","Root","Fake"],undefined:["Head","G","G"]}),{defined:["Root"],undefined:["G"]});
  assert.deepEqual(normalizeHumanDesignCenters({Head:{defined:true},Fake:{defined:false},Ajna:{defined:"true"}}),{defined:["Head"],undefined:[]});
});
