import {resolveProductEntitlementForUser} from "../server/lib/product-entitlement";
import {PostgresStorage} from "../server/storage";
import {parseGroupExperience} from "../client/src/lib/soulCircleGroupMemberComparisonCandidate";
import {buildGroupMemberComparison} from "../client/src/lib/soulCircleGroupMemberComparisonCandidate";
import {parseGroupListPage,getGroupMemberOptions} from "../client/src/lib/soulCircleGroupExplorerCandidate";
import {buildPrivateMemberReflection} from "../client/src/lib/soulCircleGroupSynthesisCandidate";
import {buildGroupReadingCandidate} from "../client/src/lib/soulCircleGroupSynthesisCandidate";
import {acceptGroupConsentPreview,buildGroupConsentRequest,canConfirmGroupConsent,identifyGroupRecipients} from "../client/src/lib/soulCircleGroupConsentCandidate";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import express from "express";
import session from "express-session";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { createSoulCircleGroupCandidateRouter } from "../server/routes/soul-circle-group-candidate";
import { readFileSync } from "node:fs";
import { after,before,beforeEach,test } from "node:test";
import { DurableSoulCircleGroupCandidate } from "../server/lib/soul-circle-group-postgres-candidate";
import { hashSoulCircleInviteToken } from "../server/lib/soul-circle";

const url=process.env.DATABASE_URL?new URL(process.env.DATABASE_URL):null;
if(process.env.SOUL_CIRCLE_GROUP_TEST_DB!=="1"||!url||!["127.0.0.1","localhost"].includes(url.hostname)||url.pathname!=="/soulcircle_group_ci")throw new Error("Requires explicit disposable local soulcircle_group_ci database");
const {pool}=await import("../server/db");
const clock={now:new Date("2026-06-01T00:00:00Z")};
const repo=new DurableSoulCircleGroupCandidate(pool,()=>clock.now);
before(async()=>{
  await pool.query(readFileSync(new URL("../governance/candidates/soul-circle-group-v1.sql",import.meta.url),"utf8"));
});
beforeEach(()=>{clock.now=new Date("2026-06-01T00:00:00Z");});
after(async()=>{await pool.end();});
async function user(){
  const id=randomUUID();
  await pool.query("INSERT INTO users(id,username,password) VALUES($1,$2,$3)",[id,"test-"+id,"fixture-not-a-login"]);
  return id;
}
async function friends(a:string,b:string){
  const id=randomUUID(),[low,high]=[a,b].sort();
  await pool.query("INSERT INTO soul_circle_links(id,user_low_id,user_high_id,status) VALUES($1,$2,$3,'active')",[id,low,high]);
  return id;
}
async function profile(id:string){
  await pool.query("INSERT INTO soul_profiles(user_id,name,birth_date,numerology_data) VALUES($1,$2,$3,$4::jsonb)",[id,"Private legal name","2000-01-01",JSON.stringify({lifePath:99})]);
}
async function pair(){
  const a=await user(),b=await user(),link=await friends(a,b);
  const group=await repo.create(a,"friends");assert.ok(group);
  const invite=await repo.invite(a,group.id,link);assert.ok(invite);
  const member=await repo.accept(b,group.id,invite.token);assert.ok(member);
  return {a,b,link,group,member};
}
const selection={fields:["displayName","lifePath"],displayName:"Chosen name"};
async function reviewedShare(actor:string,id:string,revision:number,refs:string[],selection:unknown){
  const scope="isolated-repository-fixture";
  const p=await repo.previewShare(actor,id,revision,refs,selection,scope);
  return p?.previewToken?repo.setShare(actor,id,revision,refs,selection,scope,p.previewToken):false;
}
async function grant(p:Awaited<ReturnType<typeof pair>>){
  await profile(p.b);
  assert.equal(await reviewedShare(p.b,p.group.id,p.member.revision,[p.group.memberRef],selection),true);
}
test("targeted single-use invite stores hash, refuses outsiders and creates no inherited consent",async()=>{
  const a=await user(),b=await user(),c=await user(),link=await friends(a,b);
  const group=await repo.create(a,"family");assert.ok(group);
  const invite=await repo.invite(a,group.id,link);assert.ok(invite);
  const stored=(await pool.query("SELECT token_hash FROM soul_circle_group_invites WHERE group_id=$1",[group.id])).rows[0];
  assert.equal(stored.token_hash,hashSoulCircleInviteToken(invite.token));
  assert.notEqual(stored.token_hash,invite.token);
  assert.equal(await repo.accept(c,group.id,invite.token),null);
  assert.equal(await repo.view(c,group.id),null);
  assert.equal(await repo.view(b,group.id),null);
  const results=await Promise.all([repo.accept(b,group.id,invite.token),repo.accept(b,group.id,invite.token)]);
  assert.equal(results.filter(Boolean).length,1);
  assert.equal((await repo.view(a,group.id))?.revision,2);
  assert.deepEqual((await repo.view(a,group.id))?.shares,[]);
});
test("explicit audience receives only selected current values and private identifiers stay private",async()=>{
  const p=await pair();await grant(p);
  const view=await repo.view(p.a,p.group.id);
  assert.deepEqual(view?.shares,[{memberRef:p.member.memberRef,fields:{displayName:"Chosen name",lifePath:4}}]);
  // Exact allowlist, including the legitimate opaque UUIDs; random IDs may contain "99".
  assert.deepEqual(view,{id:p.group.id,kind:"friends",revision:p.member.revision,myMemberRef:p.group.memberRef,eligibleAudienceRefs:[p.member.memberRef],audienceMembers:[{memberRef:p.member.memberRef,friendshipId:p.link,displayName:"Chosen name"}],shares:[{memberRef:p.member.memberRef,fields:{displayName:"Chosen name",lifePath:4}}]});
  assert.ok(!JSON.stringify(view).includes(p.b));
  assert.deepEqual((await repo.view(p.b,p.group.id))?.shares,[]);
  assert.equal(await reviewedShare(p.b,p.group.id,p.member.revision,[p.group.memberRef],{fields:["archetypeTitle"]}),false);
  assert.equal(await reviewedShare(p.b,p.group.id,p.member.revision,[p.member.memberRef],selection),false);
});
test("joining a third person invalidates all previous grants and requires explicit reconsent",async()=>{
  const p=await pair();await grant(p);
  const c=await user(),link=await friends(p.a,c);
  const invite=await repo.invite(p.a,p.group.id,link);assert.ok(invite);
  const third=await repo.accept(c,p.group.id,invite.token);assert.ok(third);
  assert.equal(third.revision,3);
  assert.deepEqual((await repo.view(p.a,p.group.id))?.shares,[]);
  assert.deepEqual((await repo.view(c,p.group.id))?.shares,[]);
  assert.equal(await reviewedShare(p.b,p.group.id,p.member.revision,[p.group.memberRef],selection),false);
  assert.equal(await reviewedShare(p.b,p.group.id,third.revision,[p.group.memberRef],selection),true);
  assert.equal((await repo.view(p.a,p.group.id))?.shares.length,1);
  assert.deepEqual((await repo.view(c,p.group.id))?.shares,[]);
});
test("revoked, expired, cancelled and replaced invitations or grants do not return",async()=>{
  const p=await pair();await grant(p);
  assert.equal(await repo.revoke(p.b,p.group.id),true);
  assert.deepEqual((await repo.view(p.a,p.group.id))?.shares,[]);
  assert.equal(await reviewedShare(p.b,p.group.id,p.member.revision,[p.group.memberRef],selection),true);
  clock.now=new Date(clock.now.getTime()+180*86400000);
  assert.deepEqual((await repo.view(p.a,p.group.id))?.shares,[]);
  const c=await user(),link=await friends(p.a,c);
  const first=await repo.invite(p.a,p.group.id,link);assert.ok(first);
  const second=await repo.invite(p.a,p.group.id,link);assert.ok(second);
  assert.equal(await repo.accept(c,p.group.id,first.token),null);
  assert.equal(await repo.cancelInvite(p.a,p.group.id,second.token),true);
  assert.equal(await repo.accept(c,p.group.id,second.token),null);
  const third=await repo.invite(p.a,p.group.id,link);assert.ok(third);
  clock.now=third.expiresAt;
  assert.equal(await repo.accept(c,p.group.id,third.token),null);
});
test("blocking destroys group grant and unblocking cannot resurrect it",async()=>{
  const p=await pair();await grant(p);
  await pool.query("UPDATE soul_circle_links SET status='blocked',blocked_by_user_id=$2 WHERE id=$1",[p.link,p.a]);
  assert.deepEqual((await repo.view(p.a,p.group.id))?.shares,[]);
  assert.equal(await reviewedShare(p.b,p.group.id,p.member.revision,[p.group.memberRef],selection),false);
  await pool.query("DELETE FROM soul_circle_links WHERE id=$1",[p.link]);
  assert.deepEqual((await repo.view(p.a,p.group.id))?.shares,[]);
});
test("concurrent leave and share never leave an accessible grant for a departed subject",async()=>{
  const p=await pair();await grant(p);
  await Promise.all([reviewedShare(p.b,p.group.id,p.member.revision,[p.group.memberRef],selection),repo.leave(p.b,p.group.id)]);
  assert.equal(await repo.view(p.b,p.group.id),null);
  const remaining=await repo.view(p.a,p.group.id);
  assert.equal(remaining?.revision,3);
  assert.deepEqual(remaining?.shares,[]);
  assert.equal((await pool.query("SELECT count(*)::int AS count FROM soul_circle_group_grants WHERE group_id=$1",[p.group.id])).rows[0].count,0);
});
test("member account deletion invalidates consent; creator deletion removes the group",async()=>{
  const p=await pair();await grant(p);
  await pool.query("DELETE FROM users WHERE id=$1",[p.b]);
  assert.equal((await repo.view(p.a,p.group.id))?.revision,3);
  assert.deepEqual((await repo.view(p.a,p.group.id))?.shares,[]);
  await pool.query("DELETE FROM users WHERE id=$1",[p.a]);
  assert.equal(await repo.view(p.a,p.group.id),null);
  assert.equal((await pool.query("SELECT count(*)::int AS count FROM soul_circle_groups WHERE id=$1",[p.group.id])).rows[0].count,0);
});
test("missing or ambiguous stored profiles do not disclose arbitrary records",async()=>{
  const p=await pair();
  assert.equal(await reviewedShare(p.b,p.group.id,p.member.revision,[p.group.memberRef],selection),false);
  await profile(p.b);assert.equal(await reviewedShare(p.b,p.group.id,p.member.revision,[p.group.memberRef],selection),true);
  await pool.query("DELETE FROM soul_profiles WHERE user_id=$1",[p.b]);
  assert.deepEqual((await repo.view(p.a,p.group.id))?.shares,[]);
  await profile(p.b);await profile(p.b);
  assert.equal(await reviewedShare(p.b,p.group.id,p.member.revision,[p.group.memberRef],selection),false);
  assert.deepEqual((await repo.view(p.a,p.group.id))?.shares,[]);
});
test("creator and member caps are enforced, and non-members cannot invite or mutate",async()=>{
  const p=await pair(),outsider=await user();
  assert.equal(await repo.invite(outsider,p.group.id,p.link),null);
  assert.equal(await repo.revoke(outsider,p.group.id),false);
  assert.equal(await repo.leave(outsider,p.group.id),false);
  for(let i=0;i<9;i++)assert.ok(await repo.create(p.a,"friends"));
  assert.equal(await repo.create(p.a,"friends"),null);
  for(let i=0;i<10;i++){
    const target=await user(),link=await friends(p.a,target);
    assert.ok(await repo.invite(p.a,p.group.id,link));
  }
  const extra=await user(),link=await friends(p.a,extra);
  assert.equal(await repo.invite(p.a,p.group.id,link),null);
});


// Real loopback HTTP, cookie sessions and PostgreSQL. The sign-in endpoint below
// is an explicitly isolated fixture, not the deployed authentication system.
async function httpHarness(context:import("node:test").TestContext){
  const app=express(),state={enabled:true};
  app.use(session({secret:randomUUID(),resave:false,saveUninitialized:false,cookie:{httpOnly:true,sameSite:"strict"}}));
  app.post("/test-login",express.json(),(req,res)=>{
    (req.session as typeof req.session & {userId:string}).userId=req.body.fixtureUserId;
    req.session.save(error=>error?res.sendStatus(500):res.sendStatus(204));
  });
  const server=app.listen(0,"127.0.0.1");
  await once(server,"listening");
  const origin="http://127.0.0.1:"+(server.address() as AddressInfo).port;
  app.use("/groups",createSoulCircleGroupCandidateRouter({repository:repo,enabled:()=>state.enabled,allowedOrigin:origin,resolveAccess:actor=>resolveProductEntitlementForUser(new PostgresStorage(),actor)}));
  context.after(()=>new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve())));
  async function signIn(id:string){
    const res=await fetch(origin+"/test-login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({fixtureUserId:id})});
    assert.equal(res.status,204);
    const cookie=res.headers.get("set-cookie");assert.ok(cookie);return cookie.split(";")[0];
  }
  async function call(path:string,method="GET",cookie="",body?:unknown,source=origin){
    const res=await fetch(origin+"/groups"+path,{method,headers:{Cookie:cookie,Origin:source,...(body===undefined?{}:{"Content-Type":"application/json"})},...(body===undefined?{}:{body:JSON.stringify(body)})});
    assert.equal(res.headers.get("cache-control"),"private, no-store, max-age=0");
    assert.equal(res.headers.get("referrer-policy"),"no-referrer");
    return {status:res.status,body:res.status===204?null:await res.json()};
  }
  return {signIn,call,state};
}
test("group HTTP boundary requires a session, enabled durable service, exact origin and strict request shape",async context=>{
  const h=await httpHarness(context),a=await user(),cookie=await h.signIn(a);
  assert.equal((await h.call("/","POST","",{kind:"friends"})).status,401);
  h.state.enabled=false;
  assert.equal((await h.call("/","POST",cookie,{kind:"friends"})).status,503);
  h.state.enabled=true;
  assert.equal((await h.call("/","POST",cookie,{kind:"friends"},"https://untrusted.invalid")).status,403);
  assert.equal((await h.call("/","POST",cookie)).status,415);
  assert.equal((await h.call("/","POST",cookie,{kind:"friends",userId:"forged"})).status,400);
  assert.equal((await h.call("/","POST",cookie,{kind:"unknown"})).status,400);
  assert.equal((await pool.query("SELECT count(*)::int AS count FROM soul_circle_groups WHERE creator_id=$1",[a])).rows[0].count,0);
});
test("group HTTP lifecycle uses authenticated session identity and current selected audience",async context=>{
  const h=await httpHarness(context);
  const a=await user(),b=await user(),c=await user(),link=await friends(a,b);
  const ca=await h.signIn(a),cb=await h.signIn(b),cc=await h.signIn(c);
  const created=await h.call("/","POST",ca,{kind:"family"});
  assert.equal(created.status,201);
  const path="/"+created.body.id;
  const invite=await h.call(path+"/invite","POST",ca,{friendshipId:link});
  assert.equal(invite.status,201);
  const token=invite.body.token;
  for(const cookie of [cb,cc])assert.equal((await h.call(path,"GET",cookie)).status,404);
  assert.equal((await h.call(path+"/accept","POST",cc,{token})).status,404);
  const joined=await h.call(path+"/accept","POST",cb,{token});assert.equal(joined.status,200);
  assert.equal((await h.call(path+"/accept","POST",cb,{token})).status,404);
  await profile(b);
  const audienceRefs=[created.body.memberRef],revision=joined.body.revision;
  assert.equal((await h.call(path+"/share","PUT",cb,{revision:revision-1,audienceRefs,selection,previewToken:"x".repeat(43)})).status,404);
  assert.equal((await h.call(path+"/share","PUT",cb,{revision,audienceRefs,selection:{fields:["birthDate"]}})).status,400);
  const reviewed=await h.call(path+"/share-preview","POST",cb,{revision,audienceRefs,selection});assert.equal(reviewed.status,200);assert.ok(reviewed.body.previewToken);
  assert.equal((await h.call(path+"/share","PUT",cb,{revision,audienceRefs,selection,previewToken:reviewed.body.previewToken})).status,204);
  const view=await h.call(path,"GET",ca);assert.equal(view.status,200);
  assert.deepEqual(view.body.shares,[{memberRef:joined.body.memberRef,fields:{displayName:"Chosen name",lifePath:4}}]);
  assert.ok(!JSON.stringify(view.body).includes(b));assert.ok(!JSON.stringify(view.body).includes(token));
  assert.equal((await h.call(path,"GET",cc)).status,404);
  assert.equal((await h.call(path+"/revoke","POST",cb,{})).status,204);
  assert.deepEqual((await h.call(path,"GET",ca)).body.shares,[]);
  assert.equal((await h.call(path+"/leave","POST",cb,{})).status,204);
  assert.equal((await h.call(path,"GET",cb)).status,404);
  assert.equal((await h.call(path+"/share","PUT",cb,{revision,audienceRefs,selection,previewToken:reviewed.body.previewToken})).status,404);
});


test("group share preview is private, exact, nonmutating and rejects stale or blocked audiences",async context=>{
  const p=await pair();await profile(p.b);
  const h=await httpHarness(context),ca=await h.signIn(p.a),cb=await h.signIn(p.b),cc=await h.signIn(await user());
  const path="/"+p.group.id,body={revision:p.member.revision,audienceRefs:[p.group.memberRef],selection:{fields:["displayName","lifePath","moonSign"],displayName:"Chosen name"}};
  const preview=await h.call(path+"/share-preview","POST",cb,body);
  assert.equal(preview.status,200);
  assert.deepEqual(preview.body,{revision:p.member.revision,audienceRefs:[p.group.memberRef],fields:{displayName:"Chosen name",lifePath:4},unavailableFields:["moonSign"],previewToken:null});
  assert.deepEqual((await h.call(path,"GET",ca)).body.shares,[]);
  assert.equal((await pool.query("SELECT count(*)::int AS count FROM soul_circle_group_grants WHERE group_id=$1",[p.group.id])).rows[0].count,0);
  assert.equal((await h.call(path+"/share-preview","POST",cc,body)).status,404);
  assert.equal((await h.call(path+"/share-preview","POST",cb,{...body,revision:body.revision-1})).status,404);
  assert.equal((await h.call(path+"/share-preview","POST",cb,{...body,audienceRefs:[p.member.memberRef]})).status,404);
  assert.equal((await h.call(path+"/share-preview","POST",cb,{...body,audienceRefs:[p.group.memberRef,p.group.memberRef]})).status,404);
  assert.equal((await h.call(path+"/share-preview","POST",cb,{...body,selection:{fields:["birthDate"]}})).status,400);
  assert.equal((await h.call(path+"/share","PUT",cb,body)).status,400);
  const narrowed={...body,selection};
  const full=await h.call(path+"/share-preview","POST",cb,narrowed);assert.equal(full.status,200);assert.ok(full.body.previewToken);
  assert.equal((await h.call(path+"/share","PUT",cb,{...narrowed,previewToken:full.body.previewToken})).status,204);
  assert.deepEqual((await h.call(path,"GET",ca)).body.shares,[{memberRef:p.member.memberRef,fields:full.body.fields}]);
  await pool.query("UPDATE soul_circle_links SET status='blocked',blocked_by_user_id=$2 WHERE id=$1",[p.link,p.a]);
  assert.equal((await h.call(path+"/share-preview","POST",cb,body)).status,404);
  assert.deepEqual((await h.call(path,"GET",ca)).body.shares,[]);
});

test("group audience identification is viewer-scoped and loses identifiers on revocation or blocking",async context=>{
  const p=await pair(),c=await user(),linkAC=await friends(p.a,c);
  const invitation=await repo.invite(p.a,p.group.id,linkAC);assert.ok(invitation);
  const third=await repo.accept(c,p.group.id,invitation.token);assert.ok(third);
  await profile(p.b);
  const h=await httpHarness(context),ca=await h.signIn(p.a),cb=await h.signIn(p.b),cc=await h.signIn(c),co=await h.signIn(await user());
  const path="/"+p.group.id;
  const read=async(cookie:string)=>{
    const response=await h.call(path,"GET",cookie);assert.equal(response.status,200);
    assert.deepEqual(response.body.eligibleAudienceRefs,response.body.audienceMembers.map((m:{memberRef:string})=>m.memberRef));
    for(const id of [p.a,p.b,c])assert.ok(!JSON.stringify(response.body).includes(id));
    assert.doesNotMatch(JSON.stringify(response.body),/Private legal name|test-|birthDate/);
    return response.body.audienceMembers as {memberRef:string;friendshipId?:string;displayName?:string}[];
  };
  const find=(members:Awaited<ReturnType<typeof read>>,ref:string)=>members.find(m=>m.memberRef===ref);
  const aBefore=await read(ca);
  assert.deepEqual(find(aBefore,p.member.memberRef),{memberRef:p.member.memberRef,friendshipId:p.link});
  assert.deepEqual(find(aBefore,third.memberRef),{memberRef:third.memberRef,friendshipId:linkAC});
  assert.deepEqual(find(await read(cc),p.member.memberRef),{memberRef:p.member.memberRef});
  assert.deepEqual(find(await read(cb),third.memberRef),{memberRef:third.memberRef});
  assert.equal((await h.call(path,"GET",co)).status,404);
  assert.equal(await reviewedShare(p.b,p.group.id,third.revision,[p.group.memberRef],selection),true);
  assert.deepEqual(find(await read(ca),p.member.memberRef),{memberRef:p.member.memberRef,friendshipId:p.link,displayName:"Chosen name"});
  assert.deepEqual(find(await read(cc),p.member.memberRef),{memberRef:p.member.memberRef});
  assert.equal(await repo.revoke(p.b,p.group.id),true);
  assert.deepEqual(find(await read(ca),p.member.memberRef),{memberRef:p.member.memberRef,friendshipId:p.link});
  assert.equal(await reviewedShare(p.b,p.group.id,third.revision,[p.group.memberRef],selection),true);
  clock.now=new Date(clock.now.getTime()+180*86400000);
  assert.deepEqual(find(await read(ca),p.member.memberRef),{memberRef:p.member.memberRef,friendshipId:p.link});
  await pool.query("UPDATE soul_circle_links SET status='blocked',blocked_by_user_id=$2 WHERE id=$1",[p.link,p.a]);
  assert.equal(find(await read(ca),p.member.memberRef),undefined);
  assert.equal(find(await read(cb),p.group.memberRef),undefined);
  assert.deepEqual(find(await read(cc),p.member.memberRef),{memberRef:p.member.memberRef});
});
test("client consent model consumes real HTTP preview and only explicit available selection grants access",async context=>{
  const p=await pair();await profile(p.b);
  const h=await httpHarness(context),ca=await h.signIn(p.a),cb=await h.signIn(p.b);
  const path="/"+p.group.id,view=await h.call(path,"GET",cb);assert.equal(view.status,200);
  const recipients=identifyGroupRecipients(view.body.audienceMembers,view.body.eligibleAudienceRefs,new Map([[p.link,"Known friend"]]));
  const draft=buildGroupConsentRequest(view.body.revision,recipients,[p.group.memberRef],["lifePath","moonSign"],"");assert.ok(draft);
  const first=await h.call(path+"/share-preview","POST",cb,draft);assert.equal(first.status,200);
  const partial=acceptGroupConsentPreview(draft,first.body);assert.ok(partial);
  assert.equal(canConfirmGroupConsent(draft,{request:draft,result:partial}),false);
  assert.deepEqual((await h.call(path,"GET",ca)).body.shares,[]);
  const selected=buildGroupConsentRequest(view.body.revision,recipients,[p.group.memberRef],["lifePath"],"");assert.ok(selected);
  const second=await h.call(path+"/share-preview","POST",cb,selected);assert.equal(second.status,200);
  const ready=acceptGroupConsentPreview(selected,second.body);assert.ok(ready);
  assert.equal(canConfirmGroupConsent(selected,{request:selected,result:ready}),true);
  assert.equal((await h.call(path+"/share","PUT",cb,{...selected,previewToken:ready.previewToken})).status,204);
  assert.deepEqual((await h.call(path,"GET",ca)).body.shares,[{memberRef:p.member.memberRef,fields:{lifePath:4}}]);
});

test("atomic preview receipt refuses altered values, session swaps, expiry, replacement and replay",async context=>{
  const p=await pair();await profile(p.b);
  const h=await httpHarness(context),ca=await h.signIn(p.a),cb=await h.signIn(p.b),other=await h.signIn(p.b);
  const path="/"+p.group.id,body={revision:p.member.revision,audienceRefs:[p.group.memberRef],selection:{fields:["lifePath"]}};
  const preview=async()=>{const res=await h.call(path+"/share-preview","POST",cb,body);assert.equal(res.status,200);assert.ok(res.body.previewToken);return res.body.previewToken as string;};
  const confirm=(token:string,cookie=cb,request:unknown=body)=>h.call(path+"/share","PUT",cookie,{...(request as typeof body),previewToken:token});
  const first=await preview();
  assert.equal((await h.call(path+"/share","PUT",cb,body)).status,400);
  assert.equal((await confirm(first,other)).status,404);
  assert.equal((await confirm(first,ca)).status,404);
  assert.equal((await confirm(first,cb,{...body,selection:{fields:["displayName"],displayName:"Changed"}})).status,404);
  const replacement=await preview();assert.notEqual(first,replacement);assert.equal((await confirm(first)).status,404);
  const stored=(await pool.query("SELECT token_hash,fingerprint FROM soul_circle_group_previews WHERE group_id=$1",[p.group.id])).rows[0];
  assert.equal(stored.token_hash,hashSoulCircleInviteToken(replacement));assert.notEqual(stored.token_hash,replacement);
  await pool.query("UPDATE soul_profiles SET birth_date='2000-01-02' WHERE user_id=$1",[p.b]);
  assert.equal((await confirm(replacement)).status,404);
  assert.deepEqual((await h.call(path,"GET",ca)).body.shares,[]);
  const expiring=await preview();clock.now=new Date(clock.now.getTime()+300000);
  assert.equal((await confirm(expiring)).status,404);
  const valid=await preview();
  const results=await Promise.all([confirm(valid),confirm(valid)]);
  assert.deepEqual(results.map(x=>x.status).sort(),[204,404]);
  assert.deepEqual((await h.call(path,"GET",ca)).body.shares,[{memberRef:p.member.memberRef,fields:{lifePath:5}}]);
  const pending=await preview();
  assert.equal((await h.call(path+"/revoke","POST",cb,{})).status,204);
  assert.equal((await confirm(pending)).status,404);assert.equal((await confirm(valid)).status,404);
  assert.deepEqual((await h.call(path,"GET",ca)).body.shares,[]);
  const blocked=await preview();
  await pool.query("UPDATE soul_circle_links SET status='blocked',blocked_by_user_id=$2 WHERE id=$1",[p.link,p.a]);
  await pool.query("DELETE FROM soul_circle_links WHERE id=$1",[p.link]);
  assert.equal((await confirm(blocked)).status,404);
  assert.deepEqual((await h.call(path,"GET",ca)).body.shares,[]);
});
test("private group synthesis uses real authorized projections and disappears on revoke",async context=>{
  const p=await pair(),c=await user(),linkAC=await friends(p.a,c);
  const invite=await repo.invite(p.a,p.group.id,linkAC);assert.ok(invite);
  const third=await repo.accept(c,p.group.id,invite.token);assert.ok(third);
  await profile(p.b);await profile(c);
  await pool.query("UPDATE soul_profiles SET birth_date='2000-01-02' WHERE user_id=$1",[c]);
  const h=await httpHarness(context),ca=await h.signIn(p.a),cb=await h.signIn(p.b),cc=await h.signIn(c);
  const path="/"+p.group.id,scope={groupId:p.group.id,myMemberRef:p.group.memberRef,revision:third.revision};
  const read=async(cookie:string,memberRef:string)=>{const res=await h.call(path,"GET",cookie);assert.equal(res.status,200);return buildGroupReadingCandidate(res.body,{...scope,myMemberRef:memberRef});};
  async function share(cookie:string){
    const body={revision:third!.revision,audienceRefs:[p.group.memberRef],selection:{fields:["lifePath"]}};
    const preview=await h.call(path+"/share-preview","POST",cookie,body);assert.equal(preview.status,200);assert.ok(preview.body.previewToken);
    assert.equal((await h.call(path+"/share","PUT",cookie,{...body,previewToken:preview.body.previewToken})).status,204);
  }
  await share(cb);
  assert.equal((await read(ca,p.group.memberRef))?.status,"insufficient");
  await share(cc);
  const reading=await read(ca,p.group.memberRef);assert.equal(reading?.status,"available");
  assert.deepEqual(reading?.themes.map(t=>[t.dimension,t.evidence]),[["lifePath",[{value:"4",count:1},{value:"5",count:1}]]]);
  assert.equal((await read(cb,p.member.memberRef))?.status,"insufficient");
  assert.equal((await read(cc,third.memberRef))?.status,"insufficient");
  assert.equal((await h.call(path+"/revoke","POST",cb,{})).status,204);
  assert.deepEqual(await read(ca,p.group.memberRef),{status:"insufficient",themes:[],contributors:0});
});
test("membership discovery and selected member reflections isolate viewers and refresh after revocation and leave",async context=>{
 const p=await pair(),other=await user();
 const personal=await repo.create(p.a,"family");assert.ok(personal);
 await profile(p.b);assert.equal(await reviewedShare(p.b,p.group.id,p.member.revision,[p.group.memberRef],selection),true);
 const h=await httpHarness(context),ca=await h.signIn(p.a),cb=await h.signIn(p.b),co=await h.signIn(other);
 const list=async(cookie:string)=>{const res=await h.call("/","GET",cookie);assert.equal(res.status,200);const page=parseGroupListPage(res.body,null);assert.ok(page);return page;};
 assert.deepEqual((await list(ca)).items.map(x=>x.id).sort(),[personal.id,p.group.id].sort());
 assert.deepEqual((await list(cb)).items,[{id:p.group.id,kind:"friends",revision:p.member.revision,myMemberRef:p.member.memberRef}]);
 assert.deepEqual(await list(co),{items:[],nextCursor:null});
 assert.equal((await h.call("/","GET","")).status,401);
 assert.equal((await h.call("/?after=invalid","GET",ca)).status,400);
 const row=(await list(ca)).items.find(x=>x.id===p.group.id)!;
 const scope={groupId:row.id,revision:row.revision,myMemberRef:row.myMemberRef},path="/"+row.id;
 const first=await h.call(path,"GET",ca);assert.equal(first.status,200);
 assert.deepEqual(getGroupMemberOptions(first.body,scope),[{memberRef:p.member.memberRef,label:"Chosen name"}]);
 assert.deepEqual(buildPrivateMemberReflection(first.body,scope,p.member.memberRef)?.reflections.map(x=>x.value),["4"]);
 const local={accountScope:p.a,astrology:null,birthDate:"2000-01-02",tier:"free" as const};
 assert.deepEqual(buildGroupMemberComparison(first.body,scope,p.member.memberRef,p.a,local)?.themes.map(t=>[t.key,t.yours,t.theirs]),[["lifePath","5","4"]]);
 assert.equal(buildGroupMemberComparison(first.body,scope,p.member.memberRef,p.b,local),null);
 assert.equal((await h.call(path+"/revoke","POST",cb,{})).status,204);
 const refreshed=await h.call(path,"GET",ca);
 assert.deepEqual(buildPrivateMemberReflection(refreshed.body,scope,p.member.memberRef),{status:"insufficient",reflections:[]});
 assert.deepEqual(buildGroupMemberComparison(refreshed.body,scope,p.member.memberRef,p.a,local)?.themes,[]);
 assert.equal((await h.call(path+"/leave","POST",cb,{})).status,204);
 assert.deepEqual(await list(cb),{items:[],nextCursor:null});
 assert.equal(getGroupMemberOptions((await h.call(path,"GET",ca)).body,scope),null);
});
test("membership discovery uses bounded keyset pages with no duplicate or foreign rows",async()=>{
 const member=await user(),expected:string[]=[];
 for(let i=0;i<26;i++){
   const creator=await user(),link=await friends(creator,member),group=await repo.create(creator,"friends");assert.ok(group);
   const invite=await repo.invite(creator,group.id,link);assert.ok(invite);
   assert.ok(await repo.accept(member,group.id,invite.token));expected.push(group.id);
 }
 const first=await repo.list(member);assert.ok(first);assert.equal(first.items.length,25);assert.ok(first.nextCursor);
 const second=await repo.list(member,first.nextCursor);assert.ok(second);assert.equal(second.items.length,1);assert.equal(second.nextCursor,null);
 assert.deepEqual([...first.items,...second.items].map(x=>x.id),expected.sort());
});

test("authenticated experience returns only own minimized projection and current server access",async context=>{
 const p=await pair(),outsider=await user();
 await profile(p.a);await profile(p.b);
 await pool.query("UPDATE soul_profiles SET birth_date='2000-01-02' WHERE user_id=$1",[p.a]);
 assert.equal(await reviewedShare(p.b,p.group.id,p.member.revision,[p.group.memberRef],selection),true);
 const h=await httpHarness(context),ca=await h.signIn(p.a),cb=await h.signIn(p.b),co=await h.signIn(outsider);
 const path="/"+p.group.id+"/experience";
 assert.equal((await h.call(path)).status,401);
 assert.equal((await h.call(path,"GET",co)).status,404);
 assert.equal((await h.call(path+"?userId="+p.b,"GET",ca)).status,400);
 const own=await h.call(path,"GET",ca);assert.equal(own.status,200);
 assert.deepEqual(own.body.viewerFields,{lifePath:5});assert.equal(own.body.accountScope,p.a);assert.equal(own.body.tier,"free");
 assert.deepEqual(Object.keys(own.body).sort(),["accountScope","snapshot","tier","viewerFields"]);
 const scope={groupId:p.group.id,myMemberRef:p.group.memberRef,revision:p.member.revision};
 const parsed=parseGroupExperience(own.body,scope,p.a);assert.ok(parsed);
 assert.deepEqual(buildGroupMemberComparison(parsed.snapshot,scope,p.member.memberRef,p.a,parsed.viewer)?.themes.map(t=>[t.key,t.yours,t.theirs]),[["lifePath","5","4"]]);
 assert.equal(parseGroupExperience(own.body,scope,p.b),null);
 const other=await h.call(path,"GET",cb);assert.equal(other.status,200);assert.deepEqual(other.body.viewerFields,{lifePath:4});assert.deepEqual(other.body.snapshot.shares,[]);
 await profile(p.a);
 const ambiguous=await h.call(path,"GET",ca);assert.equal(ambiguous.status,200);assert.equal(ambiguous.body.viewerFields,null);
 assert.equal((await h.call("/"+p.group.id+"/revoke","POST",cb,{})).status,204);
 const revoked=await h.call(path,"GET",ca);assert.deepEqual(revoked.body.snapshot.shares,[]);
});

test("invite choices are creator scoped and only admit live unambiguous pairwise names",async context=>{
 const a=await user(),b=await user(),c=await user(),d=await user(),g=await repo.create(a,"friends");assert.ok(g);
 const lb=await friends(a,b),lc=await friends(a,c);await friends(a,d);
 const add=async(owner:string,label:string)=>pool.query("INSERT INTO soul_circle_shares(owner_user_id,friend_user_id,selection,expires_at) VALUES($1,$2,$3::jsonb,$4)",[owner,a,JSON.stringify({fields:["displayName"],displayName:label}),new Date(clock.now.getTime()+86400000)]);
 await add(b,"Named friend");await add(c," named friend ");
 const h=await httpHarness(context),ca=await h.signIn(a),cb=await h.signIn(b),path="/"+g.id+"/invite-options";
 assert.equal((await h.call(path,"GET",cb)).status,404);
 assert.deepEqual((await h.call(path,"GET",ca)).body.options,[]);
 await pool.query("UPDATE soul_circle_shares SET revoked_at=$1 WHERE owner_user_id=$2 AND friend_user_id=$3",[clock.now,c,a]);
 assert.deepEqual((await h.call(path,"GET",ca)).body,{accountScope:a,groupId:g.id,options:[{friendshipId:lb,label:"Named friend"}]});
 await pool.query("UPDATE soul_circle_links SET status='blocked' WHERE id=$1",[lb]);
 assert.deepEqual((await h.call(path,"GET",ca)).body.options,[]);
});
