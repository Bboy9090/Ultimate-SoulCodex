import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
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
async function grant(p:Awaited<ReturnType<typeof pair>>){
  await profile(p.b);
  assert.equal(await repo.setShare(p.b,p.group.id,p.member.revision,[p.group.memberRef],selection),true);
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
  assert.doesNotMatch(JSON.stringify(view),/Private legal name|birthDate|numerologyData|99/);
  assert.ok(!JSON.stringify(view).includes(p.b));
  assert.deepEqual((await repo.view(p.b,p.group.id))?.shares,[]);
  assert.equal(await repo.setShare(p.b,p.group.id,p.member.revision,[p.group.memberRef],{fields:["archetypeTitle"]}),false);
  assert.equal(await repo.setShare(p.b,p.group.id,p.member.revision,[p.member.memberRef],selection),false);
});
test("joining a third person invalidates all previous grants and requires explicit reconsent",async()=>{
  const p=await pair();await grant(p);
  const c=await user(),link=await friends(p.a,c);
  const invite=await repo.invite(p.a,p.group.id,link);assert.ok(invite);
  const third=await repo.accept(c,p.group.id,invite.token);assert.ok(third);
  assert.equal(third.revision,3);
  assert.deepEqual((await repo.view(p.a,p.group.id))?.shares,[]);
  assert.deepEqual((await repo.view(c,p.group.id))?.shares,[]);
  assert.equal(await repo.setShare(p.b,p.group.id,p.member.revision,[p.group.memberRef],selection),false);
  assert.equal(await repo.setShare(p.b,p.group.id,third.revision,[p.group.memberRef],selection),true);
  assert.equal((await repo.view(p.a,p.group.id))?.shares.length,1);
  assert.deepEqual((await repo.view(c,p.group.id))?.shares,[]);
});
test("revoked, expired, cancelled and replaced invitations or grants do not return",async()=>{
  const p=await pair();await grant(p);
  assert.equal(await repo.revoke(p.b,p.group.id),true);
  assert.deepEqual((await repo.view(p.a,p.group.id))?.shares,[]);
  assert.equal(await repo.setShare(p.b,p.group.id,p.member.revision,[p.group.memberRef],selection),true);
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
  assert.equal(await repo.setShare(p.b,p.group.id,p.member.revision,[p.group.memberRef],selection),false);
  await pool.query("DELETE FROM soul_circle_links WHERE id=$1",[p.link]);
  assert.deepEqual((await repo.view(p.a,p.group.id))?.shares,[]);
});
test("concurrent leave and share never leave an accessible grant for a departed subject",async()=>{
  const p=await pair();await grant(p);
  await Promise.all([repo.setShare(p.b,p.group.id,p.member.revision,[p.group.memberRef],selection),repo.leave(p.b,p.group.id)]);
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
  assert.equal(await repo.setShare(p.b,p.group.id,p.member.revision,[p.group.memberRef],selection),true);
  assert.deepEqual((await repo.view(p.a,p.group.id))?.shares,[]);
  await profile(p.b);await profile(p.b);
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
