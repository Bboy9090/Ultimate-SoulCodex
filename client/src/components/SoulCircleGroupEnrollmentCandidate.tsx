import React,{useEffect,useRef,useState} from "react";
import {GROUP_PRIVATE_REQUEST_TIMEOUT_MS,groupFreshnessRemaining} from "../lib/soulCircleGroupFreshnessCandidate";
import {parseGroupInvitationCode,parseInviteOptions,type GroupEnrollmentTransport,type GroupKind,type InviteOptions} from "../lib/soulCircleGroupEnrollmentCandidate";
function useOperation(){
 const active=useRef<AbortController|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 useEffect(()=>()=>{active.current?.abort();active.current=null;},[]);
 async function run<T>(perform:(signal:AbortSignal)=>Promise<T>,done:(result:T)=>void){
  if(active.current)return;
  const c=new AbortController();active.current=c;setBusy(true);setError("");
  const timer=window.setTimeout(()=>{if(active.current!==c)return;c.abort();active.current=null;setBusy(false);setError("Server confirmation unavailable. Refresh before retrying.");},GROUP_PRIVATE_REQUEST_TIMEOUT_MS);
  try{const result=await perform(c.signal);if(!c.signal.aborted&&active.current===c)done(result);}
  catch{if(!c.signal.aborted)setError("Operation unavailable. Refresh before retrying.");}
  finally{window.clearTimeout(timer);if(active.current===c){active.current=null;setBusy(false);}}
 }
 return {busy,error,run};
}
export function SoulCircleGroupEnrollmentCandidate({transport,onChanged}:{transport:GroupEnrollmentTransport;onChanged:(message:string)=>void}){
 const [mode,setMode]=useState<"create"|"join"|null>(null),[kind,setKind]=useState<GroupKind>("friends"),[code,setCode]=useState("");
 const op=useOperation();
 return <section className="scx-panel scx-stack" aria-label="Create or join a circle">
  <div className="scx-toolbar"><button className="scx-control" disabled={op.busy} type="button" onClick={()=>{setMode("create");setCode("");}}>Create circle</button><button className="scx-control" disabled={op.busy} type="button" onClick={()=>setMode("join")}>Join circle</button></div>
  {mode==="create"&&<><label>Circle type<select value={kind} disabled={op.busy} onChange={e=>setKind(e.target.value as GroupKind)}><option value="friends">Friends</option><option value="partners">Partners</option><option value="family">Family</option></select></label><p>Creating a circle shares no chart information. You choose what to share later.</p><button className="scx-control" type="button" disabled={op.busy} onClick={()=>void op.run(s=>transport.create(kind,s),()=>{setMode(null);onChanged("Circle creation confirmed by the server.");})}>Confirm creation</button></>}
  {mode==="join"&&<><label>Private invitation code<input autoComplete="off" spellCheck={false} maxLength={133} value={code} disabled={op.busy} onChange={e=>setCode(e.target.value)}/></label><p>Use a code sent by your friend. Joining does not grant permission to share your profile.</p><button className="scx-control" type="button" disabled={op.busy||!parseGroupInvitationCode(code)} onClick={()=>void op.run(s=>transport.accept(code,s),()=>{setCode("");setMode(null);onChanged("Circle membership confirmed by the server.");})}>Accept invitation</button></>}
  {op.busy&&<p role="status">Contacting server…</p>}{op.error&&<p role="alert">{op.error}</p>}
 </section>;
}
export function SoulCircleGroupInviteCandidate({accountScope,groupId,transport}:{accountScope:string;groupId:string;transport:GroupEnrollmentTransport}){
 const [choices,setChoices]=useState<InviteOptions|null>(null),[selected,setSelected]=useState(""),[code,setCode]=useState(""),[expires,setExpires]=useState(""),[status,setStatus]=useState("");
 const op=useOperation(),start=useRef(0);
 function load(){setChoices(null);setSelected("");setCode("");setStatus("");start.current=performance.now();void op.run(s=>transport.options(groupId,s),raw=>{const p=parseInviteOptions(raw,accountScope,groupId);if(!p||groupFreshnessRemaining(start.current,performance.now())===0)throw Error("Invalid options");setChoices(p);});}
 return <section className="scx-panel scx-stack" aria-label="Invite a friend to this circle">
  <h2>Invite a friend</h2><p>Only a circle creator can invite an existing friend. Only named, unambiguous connections are offered. A new code replaces an outstanding invitation for that friend.</p>
  <button className="scx-control" type="button" disabled={op.busy} onClick={load}>Load eligible friends</button>
  {choices!==null&&<><label>Eligible friend<select value={selected} disabled={op.busy||!!code} onChange={e=>setSelected(e.target.value)}><option value="">Choose a friend</option>{choices.map(c=><option key={c.friendshipId} value={c.friendshipId}>{c.label}</option>)}</select></label>{!choices.length&&<p>No named eligible friends are currently available.</p>}
  <button className="scx-control" type="button" disabled={op.busy||!!code||!choices.some(c=>c.friendshipId===selected)} onClick={()=>{if(groupFreshnessRemaining(start.current,performance.now())===0){setChoices(null);setSelected("");return;}void op.run(s=>transport.invite(groupId,selected,s),r=>{setCode(r.groupId+"."+r.token);setExpires(r.expiresAt);setStatus("Invitation created by the server.");});}}>Create private invitation</button></>}
  {code&&<><label>Private code to send to your selected friend<input readOnly value={code}/></label><p>Expires {new Date(expires).toLocaleString()}. Send only to the selected friend. This code does not grant chart access.</p><button className="scx-control" type="button" disabled={op.busy} onClick={()=>void op.run(s=>transport.cancel(code,s),()=>{setCode("");setExpires("");setChoices(null);setSelected("");setStatus("Invitation cancellation confirmed by the server.");})}>Cancel invitation</button></>}
  {op.busy&&<p role="status">Contacting server…</p>}{status&&<p role="status">{status}</p>}{op.error&&<p role="alert">{op.error}</p>}
 </section>;
}
