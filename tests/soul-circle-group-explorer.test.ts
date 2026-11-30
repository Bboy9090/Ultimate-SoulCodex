import assert from "node:assert/strict";
import {test} from "node:test";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {createGroupExplorerTransport,parseGroupListPage,getGroupMemberOptions} from "../client/src/lib/soulCircleGroupExplorerCandidate";
import {buildPrivateMemberReflection} from "../client/src/lib/soulCircleGroupSynthesisCandidate";
import {SoulCircleGroupExplorerCandidate} from "../client/src/components/SoulCircleGroupExplorerCandidate";
const id=(n:number)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const scope={groupId:id(1),myMemberRef:id(2),revision:3};
const a=id(3),b=id(4);
const row=(n:number)=>({id:id(n),kind:"family",revision:1,myMemberRef:id(n+100)});
test("list pages accept only ordered unique viewer membership rows and valid cursor",()=>{
 const items=Array.from({length:25},(_,i)=>row(i+1));
 assert.deepEqual(parseGroupListPage({items,nextCursor:id(25)},null),{items,nextCursor:id(25)});
 for(const invalid of [{items:[row(2),row(1)],nextCursor:null},{items:[row(1),row(1)],nextCursor:null},{items:[row(1)],nextCursor:id(1)},{items:[{...row(1),creatorId:"private"}],nextCursor:null}])assert.equal(parseGroupListPage(invalid,null),null);
 assert.equal(parseGroupListPage({items:[row(1)],nextCursor:null},id(1)),null);
});
function view(){return {id:scope.groupId,kind:"family",revision:scope.revision,myMemberRef:scope.myMemberRef,eligibleAudienceRefs:[a,b],audienceMembers:[{memberRef:a,displayName:"Chosen"},{memberRef:b}],shares:[{memberRef:a,fields:{displayName:"Chosen",lifePath:4}},{memberRef:b,fields:{lifePath:5}}]};}
test("member selection cannot blend another person's projection and rejects ungranted names",()=>{
 const raw=view();
 assert.deepEqual(getGroupMemberOptions(raw,scope),[{memberRef:a,label:"Chosen"},{memberRef:b,label:"Unidentified member 2"}]);
 assert.deepEqual(buildPrivateMemberReflection(raw,scope,a)?.reflections.map(x=>x.value),["4"]);
 assert.deepEqual(buildPrivateMemberReflection(raw,scope,b)?.reflections.map(x=>x.value),["5"]);
 assert.equal(buildPrivateMemberReflection(raw,scope,id(9)),null);
 assert.equal(buildPrivateMemberReflection(raw,{...scope,myMemberRef:id(9)},a),null);
 assert.equal(getGroupMemberOptions({...raw,audienceMembers:[{memberRef:a,displayName:"Forged"},{memberRef:b}]},scope),null);
 const revoked={...raw,audienceMembers:[{memberRef:a},{memberRef:b}],shares:raw.shares.slice(1)};
 assert.deepEqual(buildPrivateMemberReflection(revoked,scope,a),{status:"insufficient",reflections:[]});
});
test("transport does not cache or follow redirects and rejects malformed cursor",async()=>{
 const calls:unknown[]=[];
 const transport=createGroupExplorerTransport("/candidate/groups",async(input,init)=>{calls.push({input,init});return new Response(JSON.stringify({items:[],nextCursor:null}),{status:200});});
 const signal=new AbortController().signal;
 assert.deepEqual(await transport.list(id(1),signal),{items:[],nextCursor:null});
 assert.deepEqual(calls,[{input:"/candidate/groups?after="+id(1),init:{method:"GET",credentials:"same-origin",cache:"no-store",redirect:"error",signal}}]);
 assert.throws(()=>transport.list("bad",signal));assert.throws(()=>createGroupExplorerTransport("//external.invalid"));
});
test("unmounted SSR does not render private data before client freshness or without account",()=>{
 const transport=createGroupExplorerTransport("/candidate/groups");
 assert.match(renderToStaticMarkup(React.createElement(SoulCircleGroupExplorerCandidate,{accountScope:"fixture",transport})),/Connect to refresh/);
 assert.equal(renderToStaticMarkup(React.createElement(SoulCircleGroupExplorerCandidate,{accountScope:null,transport})),"");
});
