import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import { HUMAN_DESIGN_PROFILES,isHumanDesignProfile } from "../shared/human-design-profile";
import { hasVerifiedHumanDesignTrust,APPROVED_HUMAN_DESIGN_TRUST } from "../client/src/lib/humanDesignTrust";
import { humanDesignCoreReading } from "../client/src/lib/humanDesignCoreReading";
import { createVerifiedHumanDesignTrustRecord } from "../server/services/human-design-trust";

const fixture={...APPROVED_HUMAN_DESIGN_TRUST,status:"verified",source:"test fixture",calculatedAt:"2026-09-19T23:03:08.000Z",inputTimestampUtc:"1990-09-17T14:10:00.000Z",type:"Reflector",strategy:"To Wait a Lunar Cycle",authority:"Lunar Authority",profile:"2/5"};

test("server and client admit exactly the twelve traditional structural profile combinations",()=>{
  const accepted:string[]=[];
  for(let a=1;a<=6;a++)for(let b=1;b<=6;b++){
    const profile=a+"/"+b;
    const candidate={type:fixture.type,strategy:fixture.strategy,authority:fixture.authority,profile};
    const trusted=createVerifiedHumanDesignTrustRecord({birthTimeKnown:true,inputTimestampUtc:fixture.inputTimestampUtc,calculatedAt:fixture.calculatedAt,candidate});
    const expected=isHumanDesignProfile(profile);
    assert.equal(trusted.status==="verified",expected,profile);
    assert.equal(hasVerifiedHumanDesignTrust({...fixture,profile}),expected,profile);
    if(expected)accepted.push(profile);
  }
  assert.equal(accepted.length,12);
  assert.deepEqual(new Set(accepted),new Set(HUMAN_DESIGN_PROFILES));
  assert.equal(hasVerifiedHumanDesignTrust({...fixture,type:"constructor"}),false);
  assert.equal(humanDesignCoreReading({...fixture,profile:"1/1"}),null);
});
test("profile reflection is evidence gated and preserves Personality and Design line order",()=>{
  const reading=humanDesignCoreReading(fixture);
  assert.ok(reading);
  assert.deepEqual(reading.lines.map(row=>[row.side,row.line]),[["Personality",2],["Design",5]]);
  assert.match(reading.authority.counterexample,/urgent/);
  assert.equal(humanDesignCoreReading({...fixture,status:"calculated_unverified"}),null);
  assert.equal(humanDesignCoreReading({...fixture,authority:"Sacral Authority"}),null);
  assert.notDeepEqual(humanDesignCoreReading({...fixture,profile:"1/3"}),reading);
  assert.deepEqual(humanDesignCoreReading({...fixture,activatedGates:[1,2,3],variables:{fake:true},personalityData:{mbti:"INFP"}}),reading);
});
test("core reflection is wired to both supported profile surfaces without activating BodyGraph entitlement",()=>{
  const details=readFileSync("client/src/pages/SystemsDetailsPage.tsx","utf8");
  const offline=readFileSync("client/src/pages/offline-profile.tsx","utf8");
  assert.match(details,/humanDesignVerified && canSeeHumanDesignCore/);
  assert.match(details,/<HumanDesignCoreReflection data=\{humanDesign\}/);
  assert.match(offline,/<HumanDesignCoreReflection data=\{verifiedHumanDesign\}/);
  assert.doesNotMatch(offline,/<HumanDesignBodygraph/);
});
