import assert from "node:assert/strict";
import {test} from "node:test";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {acceptGroupConsentPreview,buildGroupConsentRequest,canConfirmGroupConsent,createGroupConsentTransport,identifyGroupRecipients} from "../client/src/lib/soulCircleGroupConsentCandidate";
import {SoulCircleGroupConsentCandidate} from "../client/src/components/SoulCircleGroupConsentCandidate";
const a="11111111-1111-4111-8111-111111111111",b="22222222-2222-4222-8222-222222222222",c="33333333-3333-4333-8333-333333333333";
const members=[{memberRef:a,friendshipId:"link-a"},{memberRef:b},{memberRef:c,displayName:"Other"}];
const friends=new Map([["link-a","Known friend"]]);
const recipients=identifyGroupRecipients(members,[a,b,c],friends);
test("only unambiguous current recipients can be selected",()=>{
  assert.deepEqual(recipients,[{memberRef:a,label:"Known friend"},{memberRef:b,label:null},{memberRef:c,label:"Other"}]);
  assert.equal(buildGroupConsentRequest(2,recipients,[b],["lifePath"],""),null);
  assert.equal(buildGroupConsentRequest(2,recipients,[a,a],["lifePath"],""),null);
  assert.equal(buildGroupConsentRequest(2,recipients,[a],["displayName"],""),null);
  assert.deepEqual(identifyGroupRecipients([{memberRef:a,displayName:"Sam"},{memberRef:b,displayName:" sam "}],[a,b],friends).map(x=>x.label),[null,null]);
  assert.deepEqual(identifyGroupRecipients(members,[a,c],friends),[]);
});
test("preview must match the exact selection and no unavailable field can be confirmed",()=>{
  const request=buildGroupConsentRequest(2,recipients,[a],["lifePath","moonSign"],"");assert.ok(request);
  const raw={revision:2,audienceRefs:[a],fields:{lifePath:4},unavailableFields:["moonSign"],previewToken:null};
  const result=acceptGroupConsentPreview(request,raw);assert.ok(result);
  assert.equal(canConfirmGroupConsent(request,{request,result}),false);
  for(const invalid of [{...raw,revision:3},{...raw,audienceRefs:[b]},{...raw,fields:{lifePath:4,birthDate:"private"}},{...raw,unavailableFields:[]},{...raw,fields:{lifePath:99}},{...raw,unavailableFields:["moonSign","moonSign"]}])assert.equal(acceptGroupConsentPreview(request,invalid),null);
  const narrowed=buildGroupConsentRequest(2,recipients,[a],["lifePath"],"");assert.ok(narrowed);
  const next=acceptGroupConsentPreview(narrowed,{...raw,unavailableFields:[],previewToken:"x".repeat(43)});assert.ok(next);
  assert.equal(canConfirmGroupConsent(narrowed,{request:narrowed,result:next}),true);
  assert.equal(canConfirmGroupConsent(request,{request:narrowed,result:next}),false);
});
test("transport requires explicit relative path, avoids caching and checks actual status",async()=>{
  assert.throws(()=>createGroupConsentTransport("//untrusted.invalid"));
  const request=buildGroupConsentRequest(2,recipients,[a],["lifePath"],"");assert.ok(request);
  const signal=new AbortController().signal;
  const calls:unknown[]=[];
  const transport=createGroupConsentTransport("/candidate/groups",async(input,init)=>{calls.push({input,init});return new Response(null,{status:403});});
  await assert.rejects(transport.share(c,request,"x".repeat(43),signal));
  assert.deepEqual(calls,[{input:"/candidate/groups/"+c+"/share",init:{method:"PUT",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json"},body:JSON.stringify({...request,previewToken:"x".repeat(43)}),signal}}]);
});
test("isolated screen initially shows no selected field, no confirmation, and no unidentified recipient control",()=>{
  const props={accountScope:"fixture",groupId:c,revision:2,members,eligibleRefs:[a,b,c],friendLabels:friends,transport:createGroupConsentTransport("/candidate/groups")};
  const html=renderToStaticMarkup(React.createElement(SoulCircleGroupConsentCandidate,props));
  assert.match(html,/Known friend/);assert.match(html,/Unidentified recipient 2/);
  assert.doesNotMatch(html,/checked=""|Confirm sharing/);assert.match(html,/disabled=""[^>]*>Preview selected sharing/);
  assert.equal(renderToStaticMarkup(React.createElement(SoulCircleGroupConsentCandidate,{...props,accountScope:null})),"");
});

test("withdraw and leave require exact same-origin JSON mutation and 204 receipt",async()=>{
 const signal=new AbortController().signal,calls:unknown[]=[];
 const ok=createGroupConsentTransport("/candidate/groups",async(input,init)=>{calls.push({input,init});return new Response(null,{status:204});});
 await ok.revoke(c,signal);await ok.leave(c,signal);
 assert.deepEqual(calls,["revoke","leave"].map(action=>({input:"/candidate/groups/"+c+"/"+action,init:{method:"POST",credentials:"same-origin",cache:"no-store",redirect:"error",headers:{"Content-Type":"application/json"},body:"{}",signal}})));
 const bad=createGroupConsentTransport("/candidate/groups",async()=>new Response(null,{status:200}));
 await assert.rejects(bad.revoke(c,signal));await assert.rejects(bad.leave(c,signal));await assert.rejects(ok.revoke("invalid",signal));
});
