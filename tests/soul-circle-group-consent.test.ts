import assert from "node:assert/strict";
import test from "node:test";
import type { Profile } from "@shared/schema";
import { authorizeGroupViewCandidate,projectGroupViewCandidate,type GroupSnapshot,type GroupGrant } from "../server/lib/soul-circle-group-consent-candidate";
const now=new Date("2026-06-01T00:00:00Z");
const grant=(subjectId:string,audienceIds:string[],overrides:Partial<GroupGrant>={}):GroupGrant=>({groupId:"circle",revision:1,subjectId,audienceIds,selection:{fields:["displayName","lifePath"],displayName:"chosen"},issuedAt:new Date("2026-05-01T00:00:00Z"),expiresAt:new Date("2026-07-01T00:00:00Z"),revokedAt:null,...overrides});
const group=(grants:GroupGrant[]=[]):GroupSnapshot=>({id:"circle",revision:1,status:"active",members:[{userId:"alice",memberRef:"member-a",status:"active"},{userId:"bob",memberRef:"member-b",status:"active"},{userId:"charlie",memberRef:"member-c",status:"active"},{userId:"invitee",memberRef:"member-d",status:"invited"}],grants,blocks:[]});
const subjects=(g:GroupSnapshot,viewer="alice")=>authorizeGroupViewCandidate(g,viewer,now)?.map(x=>x.subjectId);
test("outsider, invitee, closed group and invalid clock cannot access any membership data",()=>{
  for(const viewer of ["outsider","invitee",""])assert.equal(authorizeGroupViewCandidate(group(),viewer,now),null);
  assert.equal(authorizeGroupViewCandidate({...group(),status:"closed"},"alice",now),null);
  assert.equal(authorizeGroupViewCandidate(group(),"alice",new Date(NaN)),null);
});
test("accepted membership alone does not confer any sharing or pairwise permissions",()=>{
  assert.deepEqual(subjects(group()),[]);
  assert.deepEqual(subjects(group([grant("bob",["alice"]),grant("charlie",["bob"])])),["bob"]);
  assert.deepEqual(subjects(group([grant("bob",["alice"]),grant("charlie",["bob"])]),"bob"),["charlie"]);
});
test("membership revision, group identity, revoked, expired and ambiguous grants deny",()=>{
  for(const g of [
    grant("bob",["alice"],{revision:2}),grant("bob",["alice"],{groupId:"other"}),
    grant("bob",["alice"],{revokedAt:now}),grant("bob",["alice"],{expiresAt:now}),
    grant("bob",["alice"],{issuedAt:new Date("2026-06-02T00:00:00Z")}),
    grant("bob",["alice"],{expiresAt:new Date("2027-01-01T00:00:00Z")}),
    grant("bob",["alice"],{issuedAt:new Date(NaN)}),
  ])assert.deepEqual(subjects(group([g])),[]);
  assert.deepEqual(subjects(group([grant("bob",["alice"]),grant("bob",["alice"])])),[]);
  assert.deepEqual(subjects({...group([grant("bob",["alice"])]),revision:2}),[]);
});
test("audience must be explicit active members and allowed chart scopes only",()=>{
  for(const audience of [[],["alice","invitee"],["alice","outsider"],["alice","bob"],["alice","alice"]])assert.deepEqual(subjects(group([grant("bob",audience)])),[]);
  for(const fields of [["humanDesign"],["birthDate"],["archetypeTitle"],["geneKeys"],["lifePath","lifePath"]])assert.deepEqual(subjects(group([grant("bob",["alice"],{selection:{fields}})])),[]);
  assert.deepEqual(subjects(group([grant("bob",["alice","charlie"])])),["bob"]);
});
test("blocks in either direction suppress only the corresponding disclosure; duplicate memberships reject group",()=>{
  for(const blocks of [[{blockerId:"alice",blockedId:"bob"}],[{blockerId:"bob",blockedId:"alice"}]]){
    assert.deepEqual(subjects({...group([grant("bob",["alice"]),grant("charlie",["alice"])]),blocks}),["charlie"]);
  }
  const g=group();assert.equal(authorizeGroupViewCandidate({...g,members:[...g.members,g.members[0]]},"alice",now),null);
});
test("profile loading happens only for authorized subjects and projection never returns private IDs or cached numerology",async()=>{
  const reads:string[]=[];
  const profile={userId:"bob",name:"private legal name",birthDate:new Date("2000-01-01T00:00:00Z"),numerologyData:{lifePath:99},biography:"secret"} as unknown as Profile;
  const view=await projectGroupViewCandidate(group([grant("bob",["alice"]),grant("charlie",["bob"])]),"alice",now,async id=>{reads.push(id);return profile});
  assert.deepEqual(reads,["bob"]);
  assert.deepEqual(view,[{memberRef:"member-b",fields:{displayName:"chosen",lifePath:4}}]);
  assert.doesNotMatch(JSON.stringify(view),/bob|private legal name|secret|birthDate|99/);
  assert.deepEqual(await projectGroupViewCandidate(group([grant("bob",["alice"])]),"alice",now,async()=>({...profile,userId:"charlie"})),[]);
  assert.equal(await projectGroupViewCandidate(group(),"outsider",now,async()=>{throw Error("must not read")}),null);
});
