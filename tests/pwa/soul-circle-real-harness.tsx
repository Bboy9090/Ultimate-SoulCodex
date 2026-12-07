// Real candidate transport; only the session sign-in controls are fixture-specific.
import React,{useEffect,useRef,useState} from "react";
import {createRoot} from "react-dom/client";
import {SoulCircleGroupExplorerCandidate} from "../../client/src/components/SoulCircleGroupExplorerCandidate";
import {createGroupExplorerTransport} from "../../client/src/lib/soulCircleGroupExplorerCandidate";
const transport=createGroupExplorerTransport("/candidate/groups");
async function identity(signal?:AbortSignal){
 const response=await fetch("/__test/identity",{cache:"no-store",credentials:"same-origin",signal});
 if(response.status!==200)return null;
 const result=await response.json();return typeof result.id==="string"?result.id:null;
}
function Host(){
 const [account,setAccount]=useState<string|null>(null),[token,setToken]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const generation=useRef(0);
 useEffect(()=>{const c=new AbortController(),g=generation.current;void identity(c.signal).then(id=>{if(!c.signal.aborted&&generation.current===g)setAccount(id);}).catch(()=>{});return()=>c.abort();},[]);
 async function change(action:"login"|"logout"){
  const g=++generation.current;setAccount(null);setBusy(true);setError("");
  try{
   const res=await fetch("/__test/"+action,{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify(action==="login"?{token}:{})});
   if(res.status!==204)throw Error("Session change rejected");
   const id=action==="login"?await identity():null;
   if(action==="login"&&!id)throw Error("Identity unavailable");
   if(generation.current===g){setAccount(id);setToken("");}
  }catch{if(generation.current===g)setError("Fixture session change failed");}
  finally{if(generation.current===g)setBusy(false);}
 }
 return <><section aria-label="Isolated test session"><label>Fixture credential<input value={token} onChange={e=>setToken(e.target.value)} disabled={busy}/></label><button type="button" disabled={busy||!token} onClick={()=>void change("login")}>Switch fixture account</button><button type="button" disabled={busy||!account} onClick={()=>void change("logout")}>Sign out fixture</button><p role="status">{busy?"Changing session":account?"Fixture signed in":"Fixture signed out"}</p>{error&&<p role="alert">{error}</p>}</section><SoulCircleGroupExplorerCandidate accountScope={account} transport={transport}/></>;
}
const root=document.getElementById("candidate-root");if(!root)throw Error("Missing root");createRoot(root).render(<Host/>);
