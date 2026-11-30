import React,{useEffect,useState} from "react";
import {getGroupMemberOptions,parseGroupListPage,type GroupExplorerTransport,type GroupListItem,type GroupListPage} from "../lib/soulCircleGroupExplorerCandidate";
import {buildPrivateMemberReflection,parseGroupReadingSnapshot} from "../lib/soulCircleGroupSynthesisCandidate";
import {SoulCircleGroupReadingCandidate} from "./SoulCircleGroupReadingCandidate";
const kindLabels={friends:"Friends",partners:"Partners",family:"Family"} as const;
type Load<T>={state:"loading"}|{state:"error"}|{state:"ready";value:T};
function useFresh<T>(read:(signal:AbortSignal)=>Promise<T|null>,dependency:unknown){
  const [result,setResult]=useState<{dependency:unknown;load:Load<T>}>({dependency,load:{state:"loading"}});
  useEffect(()=>{
    const controller=new AbortController();
    setResult({dependency,load:{state:"loading"}});
    void Promise.resolve().then(()=>read(controller.signal)).then(value=>{
      if(!controller.signal.aborted)setResult({dependency,load:value===null?{state:"error"}:{state:"ready",value}});
    }).catch(()=>{if(!controller.signal.aborted)setResult({dependency,load:{state:"error"}});});
    return ()=>controller.abort();
  },[dependency]);
  return result.dependency===dependency?result.load:{state:"loading" as const};
}
// No production mount. The caller supplies actual account scope and a stable same-origin transport.
export function SoulCircleGroupExplorerCandidate({accountScope,transport}:{accountScope:string|null;transport:GroupExplorerTransport}){
  const [available,setAvailable]=useState(false),[epoch,setEpoch]=useState(0);
  useEffect(()=>{
    const refresh=()=>{setAvailable(navigator.onLine&&document.visibilityState==="visible");setEpoch(e=>e+1);};
    refresh();
    window.addEventListener("online",refresh);window.addEventListener("offline",refresh);window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",refresh);
    return ()=>{window.removeEventListener("online",refresh);window.removeEventListener("offline",refresh);window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh);};
  },[]);
  if(!accountScope)return null;
  if(!available)return <p role="status">Connect to refresh your private circles.</p>;
  return <Explorer key={JSON.stringify([accountScope,epoch])} accountScope={accountScope} transport={transport}/>;
}
function Explorer({accountScope,transport}:{accountScope:string;transport:GroupExplorerTransport}){
  const [trail,setTrail]=useState<(string|null)[]>([null]),[chosen,setChosen]=useState<GroupListItem|null>(null),[refresh,setRefresh]=useState(0);
  const after=trail[trail.length-1];
  if(chosen)return <GroupDetail key={chosen.id} accountScope={accountScope} group={chosen} transport={transport} back={()=>{setChosen(null);setRefresh(v=>v+1);}}/>;
  return <section aria-label="My circles" className="min-w-0 space-y-3">
    <h2 className="text-xl font-semibold">Your circles</h2>
    <button type="button" className="min-h-11" onClick={()=>{setTrail([null]);setRefresh(v=>v+1);}}>Refresh circles</button>
    <GroupPage key={JSON.stringify([after,refresh])} after={after} transport={transport} choose={setChosen} next={cursor=>setTrail(t=>[...t,cursor])} previous={trail.length>1?()=>setTrail(t=>t.slice(0,-1)):null} pageNumber={trail.length}/>
  </section>;
}
function GroupPage({after,transport,choose,next,previous,pageNumber}:{after:string|null;transport:GroupExplorerTransport;choose:(row:GroupListItem)=>void;next:(cursor:string)=>void;previous:(()=>void)|null;pageNumber:number}){
  const load=useFresh<GroupListPage>(async signal=>parseGroupListPage(await transport.list(after,signal),after),transport);
  if(load.state==="loading")return <p role="status">Loading circles…</p>;
  if(load.state==="error")return <p role="alert">Circles unavailable. Refresh to try again.</p>;
  return <><p>Page {pageNumber}. Circles are numbered by list order.</p><ul className="space-y-2">
    {load.value.items.map((row,i)=><li key={row.id}><button type="button" className="min-h-11 w-full text-left border rounded px-3" onClick={()=>choose(row)}>{kindLabels[row.kind]} circle {(pageNumber-1)*25+i+1}</button></li>)}
  </ul>{!load.value.items.length&&<p>No circles on this page.</p>}
  {previous&&<button type="button" className="min-h-11 mr-4" onClick={previous}>Previous page</button>}
  {load.value.nextCursor&&<button type="button" className="min-h-11" onClick={()=>next(load.value.nextCursor!)}>Next page</button>}</>;
}
function GroupDetail({accountScope,group,transport,back}:{accountScope:string;group:GroupListItem;transport:GroupExplorerTransport;back:()=>void}){
  const [target,setTarget]=useState<string|null>(null),[refresh,setRefresh]=useState(0);
  return <section className="min-w-0 space-y-3" aria-label={kindLabels[group.kind]+" circle"}>
    <button type="button" className="min-h-11" onClick={back}>Back to circles</button>
    <button type="button" className="min-h-11 ml-4" onClick={()=>setRefresh(n=>n+1)}>Refresh reading</button>
    <GroupContent key={JSON.stringify([target,refresh])} accountScope={accountScope} group={group} transport={transport} target={target} choose={setTarget}/>
  </section>;
}
function GroupContent({accountScope,group,transport,target,choose}:{accountScope:string;group:GroupListItem;transport:GroupExplorerTransport;target:string|null;choose:(ref:string|null)=>void}){
  const scope={groupId:group.id,myMemberRef:group.myMemberRef,revision:group.revision};
  const load=useFresh(async signal=>parseGroupReadingSnapshot(await transport.view(group.id,signal),scope),transport);
  if(load.state==="loading")return <p role="status">Refreshing private reading…</p>;
  if(load.state==="error")return <p role="alert">Circle or membership changed. Return to your circles to reload.</p>;
  const options=getGroupMemberOptions(load.value,scope);
  if(!options)return <p role="alert">Member list unavailable.</p>;
  const index=options.findIndex(o=>o.memberRef===target);
  const reading=target?buildPrivateMemberReflection(load.value,scope,target):null;
  return <>
    <nav aria-label="Circle member navigation" className="space-y-2">
      <button type="button" className="min-h-11 w-full text-left border rounded px-3" aria-current={target===null?"true":undefined} onClick={()=>choose(null)}>Circle overview</button>
      <ul className="max-h-64 overflow-y-auto space-y-1">{options.map(o=><li key={o.memberRef}><button type="button" className="min-h-11 w-full text-left border rounded px-3 break-words" aria-current={target===o.memberRef?"true":undefined} onClick={()=>choose(o.memberRef)}>{o.label}</button></li>)}</ul>
      {target&&<div><button type="button" className="min-h-11 mr-4" disabled={index<=0} onClick={()=>choose(options[index-1].memberRef)}>Previous member</button><button type="button" className="min-h-11" disabled={index<0||index>=options.length-1} onClick={()=>choose(options[index+1].memberRef)}>Next member</button></div>}
    </nav>
    {target===null?<SoulCircleGroupReadingCandidate accountScope={accountScope} scope={scope} snapshot={load.value}/>:!reading||index<0?<p role="status">This member is no longer available.</p>:<article className="space-y-3 break-words">
      <h2 className="text-xl font-semibold">{options[index].label}</h2>
      <p>Only information this person currently shares with you. This is a symbolic reflection, not a compatibility assessment.</p>
      {reading.status==="insufficient"?<p role="status">No shared reading fields available.</p>:reading.reflections.map(t=><section key={t.dimension} className="space-y-1"><h3 className="font-semibold">{t.label}</h3><p>{t.reflection}</p><p><strong>Ask:</strong> {t.question}</p><p><strong>Try:</strong> {t.practice}</p><p>Shared value: {t.value}</p></section>)}
    </article>}
  </>;
}
