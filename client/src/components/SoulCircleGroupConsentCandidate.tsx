import React, {useEffect,useRef,useState} from "react";
import {acceptGroupConsentPreview,buildGroupConsentRequest,canConfirmGroupConsent,groupConsentFields,identifyGroupRecipients,type GroupConsentField,type GroupConsentPreview,type GroupConsentRequest,type GroupConsentTransport,type GroupRecipient,type IdentifiedRecipient} from "../lib/soulCircleGroupConsentCandidate";

const labels:Record<GroupConsentField,string>={displayName:"Display name",sunSign:"Sun sign",moonSign:"Moon sign",risingSign:"Rising sign",lifePath:"Life Path",comparisonChart:"Available chart placements"};
type Props={accountScope:string|null;groupId:string;revision:number;members:readonly GroupRecipient[];eligibleRefs:readonly string[];friendLabels:ReadonlyMap<string,string>;transport:GroupConsentTransport;onConfirmed?:()=>void};
// The host must provide a fresh, authenticated group snapshot and scoped friend labels,
// and unmount immediately on sign-out, account switch or stale/offline membership.
// This candidate is intentionally not imported by App.tsx.
export function SoulCircleGroupConsentCandidate(props:Props){
  if(!props.accountScope)return null;
  const recipients=identifyGroupRecipients(props.members,props.eligibleRefs,props.friendLabels);
  return <ConsentForm key={JSON.stringify([props.accountScope,props.groupId,props.revision,recipients])} {...props} recipients={recipients}/>;
}
function ConsentForm({groupId,revision,recipients,transport,onConfirmed}:Props&{recipients:IdentifiedRecipient[]}){
  const [selectedRefs,setRefs]=useState<string[]>([]);
  const [fields,setFields]=useState<GroupConsentField[]>([]);
  const [name,setName]=useState("");
  const [preview,setPreview]=useState<{request:GroupConsentRequest;result:GroupConsentPreview}|null>(null);
  const [ack,setAck]=useState(false);
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState("");
  const [error,setError]=useState("");
  const active=useRef<AbortController|null>(null);
  useEffect(()=>()=>{active.current?.abort();active.current=null;},[]);
  const request=buildGroupConsentRequest(revision,recipients,selectedRefs,fields,name);
  function invalidate(){setPreview(null);setAck(false);setStatus("");setError("");}
  function toggle<T,>(values:T[],value:T){return values.includes(value)?values.filter(v=>v!==value):[...values,value];}
  async function run(action:"preview"|"share"){
    if(active.current||!request||(action==="share"&&(!ack||!canConfirmGroupConsent(request,preview))))return;
    const controller=new AbortController();active.current=controller;setBusy(true);setError("");setStatus("");
    setPreview(null);setAck(false);
    try{
      if(action==="preview"){
        const result=acceptGroupConsentPreview(request,await transport.preview(groupId,request,controller.signal));
        if(controller.signal.aborted)return;
        if(!result)throw new Error("Invalid preview");
        setPreview({request,result});
        setStatus("Preview ready. Nothing has been shared.");
      }else{
        if(!preview?.result.previewToken)throw new Error("Preview required");
        await transport.share(groupId,request,preview.result.previewToken,controller.signal);
        if(controller.signal.aborted)return;
        setRefs([]);setFields([]);setName("");setStatus("Group sharing confirmed by the server.");onConfirmed?.();
      }
    }catch{
      if(!controller.signal.aborted)setError(action==="preview"?"Preview unavailable. Refresh your group and try again.":"Sharing could not be confirmed. Refresh your group before trying again.");
    }finally{
      if(active.current===controller){active.current=null;setBusy(false);}
    }
  }
  return <section className="space-y-4 min-w-0 scx-panel" aria-label="Group sharing consent">
    <h2 className="text-xl font-semibold">Choose what to share</h2>
    <p>Only selected people can receive the selected fields. Joining a group shares nothing automatically.</p>
    <fieldset disabled={busy} className="space-y-2"><legend className="font-medium">Recipients</legend>
      {recipients.length===0&&<p>No eligible recipients available.</p>}
      {recipients.map((m,i)=><label key={m.memberRef} className="flex items-center gap-2 min-h-11 break-words"><input type="checkbox" disabled={!m.label} checked={selectedRefs.includes(m.memberRef)} onChange={()=>{invalidate();setRefs(toggle(selectedRefs,m.memberRef));}}/>{m.label??("Unidentified recipient "+(i+1)+" — sharing unavailable")}</label>)}
    </fieldset>
    <fieldset disabled={busy} className="space-y-2"><legend className="font-medium">Information</legend>
      {groupConsentFields.map(f=><label key={f} className="flex items-center gap-2 min-h-11"><input type="checkbox" checked={fields.includes(f)} onChange={()=>{invalidate();setFields(toggle(fields,f));}}/>{labels[f]}</label>)}
      {fields.includes("displayName")&&<label className="block">Name you choose to share<input className="block w-full min-h-11 border rounded bg-transparent" value={name} maxLength={80} onChange={e=>{invalidate();setName(e.target.value);}}/></label>}
    </fieldset>
    <button type="button" className="border rounded px-4 min-h-11 disabled:opacity-50" disabled={!request||busy} onClick={()=>void run("preview")}>Preview selected sharing</button>
    {preview&&<div className="space-y-2 break-words">
      <h3 className="font-semibold">What they can see right now</h3>
      <p>Recipients: {recipients.filter(m=>preview.request.audienceRefs.includes(m.memberRef)).map(m=>m.label).join(", ")}</p>
      <dl>{groupConsentFields.filter(f=>Object.hasOwn(preview.result.fields,f)).map(f=><React.Fragment key={f}><dt className="font-medium">{labels[f]}</dt><dd>{f==="comparisonChart"?<ul>{preview.result.fields.comparisonChart?.map(p=><li key={p.key}>{p.key}: {p.sign}, house {p.house}</li>)}</ul>:String(preview.result.fields[f])}</dd></React.Fragment>)}</dl>
      {preview.result.unavailableFields.length>0?<p>Not currently available: {preview.result.unavailableFields.map(f=>labels[f]).join(", ")}. Deselect unavailable information and preview again.</p>:<><p>Confirm within five minutes. Changes before confirmation require a fresh preview. After sharing, these values can change when your verified profile changes. Sharing replaces your previous group selection, expires after 180 days, and can be revoked. Membership changes invalidate it.</p><label className="flex items-center gap-2 min-h-11"><input type="checkbox" checked={ack} disabled={busy} onChange={e=>setAck(e.target.checked)}/>I consent to these recipients and fields.</label></>}
      <button type="button" className="border rounded px-4 min-h-11 disabled:opacity-50" disabled={busy||!ack||!canConfirmGroupConsent(request,preview)} onClick={()=>void run("share")}>Confirm sharing</button>
    </div>}
    <p role="status" aria-live="polite">{busy?"Contacting server…":status}</p>
    {error&&<p role="alert">{error}</p>}
  </section>;
}
