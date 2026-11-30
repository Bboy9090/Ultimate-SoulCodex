// Browser fixture only; not part of the app entry or authenticated runtime.
import React,{useState} from "react";
import {createRoot} from "react-dom/client";
import {SoulCircleGroupExplorerCandidate} from "../../client/src/components/SoulCircleGroupExplorerCandidate";
import type {GroupExplorerTransport} from "../../client/src/lib/soulCircleGroupExplorerCandidate";
const id=(n:number)=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const a=id(3),b=id(4),group=id(1),me=id(2);
let revoked=false,hang=false;
const delay=(signal:AbortSignal)=>new Promise<void>((resolve,reject)=>{const timer=setTimeout(resolve,100);signal.addEventListener("abort",()=>{clearTimeout(timer);reject(new Error("aborted"));},{once:true});});
const transport:GroupExplorerTransport={
 async list(_after,signal){await delay(signal);return {items:[{id:group,kind:"friends",revision:3,myMemberRef:me}],nextCursor:null};},
 async view(_id,signal){if(hang){await new Promise(resolve=>setTimeout(resolve,12000));}else await delay(signal);return {id:group,kind:"friends",revision:3,myMemberRef:me,eligibleAudienceRefs:[a,b],audienceMembers:[revoked?{memberRef:a}:{memberRef:a,displayName:"Alex fixture"},{memberRef:b,displayName:"Jordan fixture"}],shares:[...(revoked?[]:[{memberRef:a,fields:{displayName:"Alex fixture",lifePath:4,sunSign:"Virgo"}}]),{memberRef:b,fields:{displayName:"Jordan fixture",lifePath:5,sunSign:"Libra"}}]};}
};
function Fixture(){const [account,setAccount]=useState<string|null>("fixture");return <><button onClick={()=>{revoked=true}}>Fixture revoke</button><button onClick={()=>{hang=true}}>Fixture hang next read</button><button onClick={()=>setAccount(null)}>Fixture sign out</button><SoulCircleGroupExplorerCandidate accountScope={account} transport={transport} viewer={{accountScope:"fixture",birthDate:"2000-01-02",astrology:null,tier:"free"}}/></>;}
const root=document.getElementById("candidate-root");if(!root)throw Error("Missing fixture root");createRoot(root).render(<Fixture/>);
