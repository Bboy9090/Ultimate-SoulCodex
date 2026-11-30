import React,{useEffect,useRef,useState} from "react";
import {SoulCircleGroupConsentCandidate} from "./SoulCircleGroupConsentCandidate";
import type {GroupManagementTransport,GroupRecipient} from "../lib/soulCircleGroupConsentCandidate";
import {GROUP_PRIVATE_REQUEST_TIMEOUT_MS} from "../lib/soulCircleGroupFreshnessCandidate";
type Props={accountScope:string;groupId:string;revision:number;members:readonly GroupRecipient[];eligibleRefs:readonly string[];transport:GroupManagementTransport;onChanged:(message:string)=>void;onLeft:()=>void};
/** Mount only within a fresh, authenticated group snapshot. No persisted draft or inferred recipients. */
export function SoulCircleGroupManagementCandidate(props:Props){
 const [mode,setMode]=useState<"share"|"revoke"|"leave">("share");
 return <section className="scx-stack" aria-label="Manage circle sharing">
  <div className="scx-panel"><h2>Your sharing controls</h2><p>Sharing is optional. Review your selection before granting access, or withdraw it at any time.</p><p className="scx-muted">For your privacy, refreshing the group clears unfinished selections. An interrupted mutation may still have reached the server.</p>
  <div role="group" aria-label="Sharing management actions" className="scx-toolbar">{(["share","revoke","leave"] as const).map(m=><button className="scx-control" type="button" key={m} aria-pressed={mode===m} onClick={()=>setMode(m)}>{m==="share"?"Choose sharing":m==="revoke"?"Withdraw sharing":"Leave circle"}</button>)}</div></div>
  {mode==="share"?<SoulCircleGroupConsentCandidate accountScope={props.accountScope} groupId={props.groupId} revision={props.revision} members={props.members} eligibleRefs={props.eligibleRefs} friendLabels={new Map()} transport={props.transport} onConfirmed={()=>props.onChanged("Group sharing confirmed by the server.")}/>:<ManagementAction key={mode} mode={mode} {...props}/>}
 </section>;
}
function ManagementAction({mode,groupId,transport,onChanged,onLeft}:Props&{mode:"revoke"|"leave"}){
 const [ack,setAck]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const active=useRef<AbortController|null>(null);
 useEffect(()=>()=>{active.current?.abort();active.current=null;},[]);
 async function run(){
  if(!ack||active.current)return;
  const c=new AbortController();active.current=c;setBusy(true);setError("");
  const timer=window.setTimeout(()=>{if(active.current!==c)return;c.abort();active.current=null;setBusy(false);setAck(false);setError("Server confirmation unavailable. Refresh the circle before trying again.");},GROUP_PRIVATE_REQUEST_TIMEOUT_MS);
  try{await transport[mode](groupId,c.signal);if(c.signal.aborted)return;if(mode==="leave")onLeft();else onChanged("Withdrawal confirmed by the server.");}
  catch{if(!c.signal.aborted){setAck(false);setError("Server confirmation unavailable. Refresh the circle before trying again.");}}
  finally{window.clearTimeout(timer);if(active.current===c){active.current=null;setBusy(false);}}
 }
 return <section className="scx-panel" aria-label={mode==="revoke"?"Withdraw group sharing":"Leave group membership"}>
  <h3>{mode==="revoke"?"Withdraw all my group sharing":"Leave this circle"}</h3>
  <p>{mode==="revoke"?"This withdraws your current group sharing and pending preview. It does not change separate individual friendships.":"Leaving removes your membership and invalidates existing group grants. You may need a new invitation to return."}</p>
  <label className="flex gap-2 items-center min-h-11"><input type="checkbox" checked={ack} disabled={busy} onChange={e=>setAck(e.target.checked)}/>I understand and want to proceed.</label>
  <button type="button" className="scx-control" disabled={!ack||busy} onClick={()=>void run()}>{mode==="revoke"?"Confirm withdrawal":"Confirm leaving"}</button>
  {busy&&<p role="status">Contacting server…</p>}{error&&<p role="alert">{error}</p>}
 </section>;
}
