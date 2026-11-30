import assert from "node:assert/strict";
import {test} from "node:test";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {buildGroupReadingCandidate} from "../client/src/lib/soulCircleGroupSynthesisCandidate";
import {SoulCircleGroupReadingCandidate} from "../client/src/components/SoulCircleGroupReadingCandidate";
const id=(n:number)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const scope={groupId:id(1),myMemberRef:id(2),revision:3};
const a=id(3),b=id(4),c=id(5);
function view(shares:unknown[]){return {id:scope.groupId,kind:"friends",revision:3,myMemberRef:scope.myMemberRef,eligibleAudienceRefs:[a,b,c],audienceMembers:[a,b,c].map(memberRef=>({memberRef})),shares};}
test("multi-person shared themes count actual contributors, never fill missing fields",()=>{
  const raw=view([{memberRef:a,fields:{sunSign:"Virgo",moonSign:"Aries",lifePath:9}},{memberRef:b,fields:{sunSign:"Taurus",lifePath:9}},{memberRef:c,fields:{sunSign:"Libra"}}]);
  const reading=buildGroupReadingCandidate(raw,scope);assert.ok(reading);
  assert.equal(reading.contributors,3);
  assert.deepEqual(reading.themes.map(t=>[t.dimension,t.contributors,t.pattern]),[["sun",3,"mixed elements"],["lifePath",2,"same life path"]]);
  assert.deepEqual(reading.themes[0].evidence,[{value:"Taurus",count:1},{value:"Virgo",count:1},{value:"Libra",count:1}]);
  assert.deepEqual(buildGroupReadingCandidate({...raw,shares:[...raw.shares].reverse()},scope),reading);
});
test("two people must share the same dimension, conflicting aliases are withheld",()=>{
  const raw=view([{memberRef:a,fields:{sunSign:"Virgo",comparisonChart:[{key:"sun",sign:"Aries",house:1},{key:"mercury",sign:"Gemini",house:3}]}},{memberRef:b,fields:{sunSign:"Virgo",comparisonChart:[{key:"mercury",sign:"Gemini",house:4}]}},{memberRef:c,fields:{moonSign:"Cancer"}}]);
  const reading=buildGroupReadingCandidate(raw,scope);assert.ok(reading);
  assert.deepEqual(reading.themes.map(t=>[t.dimension,t.contributors,t.pattern]),[["mercury",2,"same sign"]]);
  assert.deepEqual(buildGroupReadingCandidate(view([{memberRef:a,fields:{sunSign:"Virgo"}},{memberRef:b,fields:{moonSign:"Virgo"}}]),scope),{status:"insufficient",themes:[],contributors:0});
});
test("malformed, cross-scope, duplicate, self and ineligible projections fail closed",()=>{
  const good=view([{memberRef:a,fields:{lifePath:4}},{memberRef:b,fields:{lifePath:5}}]);
  for(const invalid of [{...good,revision:2},{...good,id:id(9)},{...good,myMemberRef:id(9)},{...good,eligibleAudienceRefs:[a,b,b]},{...good,shares:[...good.shares,good.shares[0]]},{...good,shares:[{memberRef:id(9),fields:{lifePath:4}}]},{...good,shares:[{memberRef:scope.myMemberRef,fields:{lifePath:4}}]},{...good,shares:[{memberRef:a,fields:{lifePath:99}}]},{...good,shares:[{memberRef:a,fields:{birthDate:"private"}}]}])assert.equal(buildGroupReadingCandidate(invalid,scope),null);
});
test("SSR is private, symbolic, missing-data aware and does not expose chosen names",()=>{
  const base=view([{memberRef:a,fields:{displayName:"Private chosen name",lifePath:4}},{memberRef:b,fields:{lifePath:5}}]);
  const raw={...base,audienceMembers:base.audienceMembers.map(m=>m.memberRef===a?{...m,displayName:"Private chosen name"}:m)};
  const props={accountScope:"fixture",scope,snapshot:raw};
  const html=renderToStaticMarkup(React.createElement(SoulCircleGroupReadingCandidate,props));
  assert.match(html,/Private symbolic reflection/);assert.match(html,/Life priorities reflection/);
  assert.doesNotMatch(html,/Private chosen name|00000000-0000/);
  assert.equal(renderToStaticMarkup(React.createElement(SoulCircleGroupReadingCandidate,{...props,accountScope:null})),"");
  assert.match(renderToStaticMarkup(React.createElement(SoulCircleGroupReadingCandidate,{...props,snapshot:view([])})),/Not enough shared information/);
});
