import {SoulCircleGroupEnrollmentCandidate,SoulCircleGroupInviteCandidate} from "./SoulCircleGroupEnrollmentCandidate";
import {SoulCircleGroupManagementCandidate} from "./SoulCircleGroupManagementCandidate";
import {buildGroupMemberComparison,parseGroupExperience,type GroupViewerContext} from "../lib/soulCircleGroupMemberComparisonCandidate";
import {SoulCircleGroupMemberComparisonCandidate} from "./SoulCircleGroupMemberComparisonCandidate";
import {CircleConstellationMap} from "./SoulJourneyNavigator";
import React,{useEffect,useLayoutEffect,useState} from "react";
import {flushSync} from "react-dom";
import {GROUP_PRIVATE_REQUEST_TIMEOUT_MS,groupFreshnessRemaining} from "../lib/soulCircleGroupFreshnessCandidate";
import {getGroupMemberOptions,parseGroupListPage,type GroupExplorerTransport,type GroupListItem,type GroupListPage} from "../lib/soulCircleGroupExplorerCandidate";
import {buildPrivateMemberReflection,parseGroupReadingSnapshot} from "../lib/soulCircleGroupSynthesisCandidate";
import {SoulCircleGroupReadingCandidate} from "./SoulCircleGroupReadingCandidate";
import {CircleHero,CircleGlyph,CircleArrow,CircleLoading,CirclePrivateNote,CircleThemeIcon,CirclePractice} from "./SoulCircleVisualCandidate";
const kindLabels={friends:"Friends",partners:"Partners",family:"Family"} as const;
type Load<T>={state:"loading"}|{state:"error"}|{state:"ready";value:T};
// The explorer is only mounted in a live browser; layout cleanup prevents old
// transport results from surviving a committed transport change.
const useBrowserLayoutEffect=typeof window==="undefined"?useEffect:useLayoutEffect;
function useFresh<T>(read:(signal:AbortSignal)=>Promise<T|null>,dependency:unknown){
  const [result,setResult]=useState<{dependency:unknown;load:Load<T>}>({dependency,load:{state:"loading"}});
  useBrowserLayoutEffect(()=>{
    let disposed=false;
    let active:AbortController|null=null;
    let deadline:number|undefined,renewal:number|undefined;
    const clearTimers=()=>{window.clearTimeout(deadline);window.clearTimeout(renewal);};
    const publish=(load:Load<T>)=>{if(!disposed)setResult({dependency,load});};
    function begin(){
      if(disposed)return;
      clearTimers();active?.abort();
      const controller=new AbortController();active=controller;
      const started=performance.now();
      // Never retain old names, values or comparisons during a revalidation.
      publish({state:"loading"});
      deadline=window.setTimeout(()=>{if(disposed||active!==controller)return;controller.abort();publish({state:"error"});},GROUP_PRIVATE_REQUEST_TIMEOUT_MS);
      void Promise.resolve().then(()=>read(controller.signal)).then(value=>{
        if(disposed||active!==controller||controller.signal.aborted)return;
        window.clearTimeout(deadline);
        const remaining=groupFreshnessRemaining(started,performance.now());
        if(value===null||remaining===0){controller.abort();publish({state:"error"});return;}
        publish({state:"ready",value});
        renewal=window.setTimeout(()=>{
          if(disposed||active!==controller)return;
          // A foreground expiration replaces the old DOM before making another request.
          flushSync(()=>begin());
        },remaining);
      }).catch(()=>{if(!disposed&&active===controller&&!controller.signal.aborted){window.clearTimeout(deadline);controller.abort();publish({state:"error"});}});
    }
    begin();
    return ()=>{disposed=true;clearTimers();active?.abort();};
  },[dependency]);
  return result.dependency===dependency?result.load:{state:"loading" as const};
}
// No production mount. The caller supplies actual account scope and a stable same-origin transport.
export function SoulCircleGroupExplorerCandidate({accountScope,transport,viewer=null}:{accountScope:string|null;transport:GroupExplorerTransport;viewer?:GroupViewerContext|null}){
  const [available,setAvailable]=useState(false),[epoch,setEpoch]=useState(0);
  useEffect(()=>{
    const update=()=>{setAvailable(navigator.onLine&&document.visibilityState==="visible");setEpoch(e=>e+1);};
    const refresh=()=>flushSync(update);
    const suspend=()=>flushSync(()=>{setAvailable(false);setEpoch(e=>e+1);});
    update();
    window.addEventListener("online",refresh);window.addEventListener("offline",suspend);window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",refresh);
    window.addEventListener("pagehide",suspend);window.addEventListener("pageshow",refresh);
    return ()=>{window.removeEventListener("online",refresh);window.removeEventListener("offline",suspend);window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh);window.removeEventListener("pagehide",suspend);window.removeEventListener("pageshow",refresh);};
  },[]);
  if(!accountScope)return null;
  if(!available)return <p role="status">Connect to refresh your private circles.</p>;
  return <div className="scx-shell"><Explorer key={JSON.stringify([accountScope,epoch])} accountScope={accountScope} transport={transport} viewer={viewer}/></div>;
}
function Explorer({accountScope,transport,viewer}:{accountScope:string;transport:GroupExplorerTransport;viewer:GroupViewerContext|null}){
  const [trail,setTrail]=useState<(string|null)[]>([null]),[chosen,setChosen]=useState<GroupListItem|null>(null),[refresh,setRefresh]=useState(0),[notice,setNotice]=useState("");
  const after=trail[trail.length-1];
  if(chosen)return <GroupDetail key={chosen.id} accountScope={accountScope} group={chosen} transport={transport} viewer={viewer} back={()=>{setChosen(null);setRefresh(v=>v+1);}}/>;
  return <section aria-label="My circles" className="scx-stack">
    <CircleHero eyebrow="Soul Circle / Explore" title="Your circles" description="Different lives. Shared ground. Explore the connections that matter." />
    {notice&&<p role="status" className="scx-panel">{notice}</p>}
    {transport.enrollment&&<SoulCircleGroupEnrollmentCandidate transport={transport.enrollment} onChanged={message=>{setNotice(message);setTrail([null]);setRefresh(v=>v+1);}}/>}
    <button type="button" className="scx-control" onClick={()=>{setTrail([null]);setRefresh(v=>v+1);}}>Refresh circles</button>
    <GroupPage key={JSON.stringify([after,refresh])} after={after} transport={transport} choose={setChosen} next={cursor=>setTrail(t=>[...t,cursor])} previous={trail.length>1?()=>setTrail(t=>t.slice(0,-1)):null} pageNumber={trail.length}/>
  </section>;
}
function GroupPage({after,transport,choose,next,previous,pageNumber}:{after:string|null;transport:GroupExplorerTransport;choose:(row:GroupListItem)=>void;next:(cursor:string)=>void;previous:(()=>void)|null;pageNumber:number}){
  const load=useFresh<GroupListPage>(async signal=>parseGroupListPage(await transport.list(after,signal),after),transport);
  if(load.state==="loading")return <CircleLoading>Loading circles…</CircleLoading>;
  if(load.state==="error")return <p role="alert">Circles unavailable. Refresh to try again.</p>;
  return <><p className="scx-muted">Page {pageNumber}. Circles are numbered by list order.</p><ul className="scx-circle-grid">
    {load.value.items.map((row,i)=><li key={row.id}><button type="button" className="scx-tile" onClick={()=>choose(row)}><CircleGlyph kind={row.kind}/><span>{kindLabels[row.kind]} circle {(pageNumber-1)*25+i+1}<small>Explore connection</small></span><CircleArrow/></button></li>)}
  </ul>{!load.value.items.length&&<p>No circles on this page.</p>}
  {previous&&<button type="button" className="min-h-11 mr-4" onClick={previous}>Previous page</button>}
  {load.value.nextCursor&&<button type="button" className="min-h-11" onClick={()=>next(load.value.nextCursor!)}>Next page</button>}</>;
}
function GroupDetail({accountScope,group,transport,back,viewer}:{accountScope:string;group:GroupListItem;transport:GroupExplorerTransport;back:()=>void;viewer:GroupViewerContext|null}){
  const [target,setTarget]=useState<string|null>(null),[refresh,setRefresh]=useState(0),[notice,setNotice]=useState("");
  const changed=(message:string)=>{setNotice(message);setRefresh(n=>n+1);};
  return <section className="scx-stack" aria-label={kindLabels[group.kind]+" circle"}>
    <p className="scx-muted">Private results refresh automatically while this page is active. A failed refresh hides the reading.</p>
    <div className="scx-toolbar"><button type="button" className="scx-control" onClick={back}>Back to circles</button><button type="button" className="scx-control" onClick={()=>setRefresh(n=>n+1)}>Refresh reading</button></div>
    <CircleHero eyebrow="Soul Circle / Private space" title={kindLabels[group.kind]+" circle"} description="Explore the shared patterns, then get to know each connection." kind={group.kind}/>
    {notice&&<p role="status" className="scx-panel">{notice}</p>}
    <GroupContent key={JSON.stringify([target,refresh])} accountScope={accountScope} group={group} transport={transport} target={target} choose={setTarget} viewer={viewer} onChanged={changed} onLeft={back}/>
  </section>;
}
function GroupContent({accountScope,group,transport,target,choose,viewer,onChanged,onLeft}:{accountScope:string;group:GroupListItem;transport:GroupExplorerTransport;target:string|null;choose:(ref:string|null)=>void;viewer:GroupViewerContext|null;onChanged:(message:string)=>void;onLeft:()=>void}){
  const [manage,setManage]=useState(false),[invite,setInvite]=useState(false);
  const scope={groupId:group.id,myMemberRef:group.myMemberRef,revision:group.revision};
  const load=useFresh(async signal=>{
    if(transport.experience)return parseGroupExperience(await transport.experience(group.id,signal),scope,accountScope);
    const snapshot=parseGroupReadingSnapshot(await transport.view(group.id,signal),scope);
    return snapshot?{snapshot,viewer:null}:null;
  },transport);
  if(load.state==="loading")return <CircleLoading>Refreshing private reading…</CircleLoading>;
  if(load.state==="error")return <p role="alert">Circle or membership changed. Return to your circles to reload.</p>;
  const options=getGroupMemberOptions(load.value.snapshot,scope);
  if(!options)return <p role="alert">Member list unavailable.</p>;
  const index=options.findIndex(o=>o.memberRef===target);
  const reading=target?buildPrivateMemberReflection(load.value.snapshot,scope,target):null;
  const comparison=target?buildGroupMemberComparison(load.value.snapshot,scope,target,accountScope,transport.experience?load.value.viewer:viewer):null;
  if(transport.experience&&transport.enrollment&&invite)return <><button type="button" className="scx-control" onClick={()=>setInvite(false)}>Return to circle reading</button><SoulCircleGroupInviteCandidate accountScope={accountScope} groupId={group.id} transport={transport.enrollment}/></>;
  if(transport.experience&&transport.management&&manage)return <><button type="button" className="scx-control" onClick={()=>setManage(false)}>Return to circle reading</button><SoulCircleGroupManagementCandidate accountScope={accountScope} groupId={group.id} revision={group.revision} members={load.value.snapshot.audienceMembers} eligibleRefs={load.value.snapshot.eligibleAudienceRefs} transport={transport.management} onChanged={onChanged} onLeft={onLeft}/></>;
  return <>
    {(transport.experience&&(transport.enrollment||transport.management))&&<div className="scx-console"><div><p className="scx-kicker">Private circle controls</p><p className="scx-muted">Membership and permissions are separate.</p></div><div className="scx-toolbar">
    {transport.enrollment&&<button type="button" className="scx-control" onClick={()=>setInvite(true)}>Invite to circle</button>}
    {transport.management&&<button type="button" className="scx-control" onClick={()=>setManage(true)}>Manage my sharing</button>}
    </div></div>}
    <div className="scx-observatory" data-testid="circle-observatory">
    <nav aria-label="Circle member navigation" className="scx-nav">
      <div className="scx-nav-heading"><p className="scx-kicker">Explore your connections</p><span>{options.length} {options.length===1?"member":"members"}</span></div>
      <button type="button" className="scx-tile" aria-current={target===null?"true":undefined} onClick={()=>choose(null)}><CircleGlyph/><span>Circle overview<small>Shared patterns</small></span><CircleArrow/></button>
      <ul className="scx-member-list">{options.map((o,i)=><li key={o.memberRef}><button type="button" className="scx-tile" aria-current={target===o.memberRef?"true":undefined} onClick={()=>choose(o.memberRef)}><span className="scx-avatar" aria-hidden="true">{String(i+1).padStart(2,"0")}</span><span>{o.label}<small>Private reflection</small></span><CircleArrow/></button></li>)}</ul>
      {target&&<div className="scx-toolbar"><button type="button" className="scx-control" disabled={index<=0} onClick={()=>choose(options[index-1].memberRef)}>Previous member</button><button type="button" className="scx-control" disabled={index<0||index>=options.length-1} onClick={()=>choose(options[index+1].memberRef)}>Next member</button></div>}
    </nav>
    <div className="scx-reading-stage" data-testid="circle-reading-stage">
    {target===null?<SoulCircleGroupReadingCandidate accountScope={accountScope} scope={scope} snapshot={load.value.snapshot}/>:!reading||index<0?<p role="status">This member is no longer available.</p>:<article className="scx-stack scx-reveal">
      <header className="scx-panel scx-member-heading"><p className="scx-kicker">Connection {String(index+1).padStart(2,"0")} / {options.length}</p><h2>{options[index].label}</h2><p>See what you can learn about this connection, what is uncertain, and what is worth talking about.</p></header>
      <CirclePrivateNote>Only information this person currently shares with you. This is a symbolic reflection, not a compatibility assessment.</CirclePrivateNote>
      {comparison&&<SoulCircleGroupMemberComparisonCandidate reading={comparison}/>}
      {reading.status==="insufficient"?<p role="status">No shared reading fields available.</p>:reading.reflections.map(t=><section key={t.dimension} className="scx-panel"><div className="scx-theme-title"><CircleThemeIcon dimension={t.dimension}/><h3>{t.label}</h3></div><p>{t.reflection}</p><p><strong>Ask:</strong> {t.question}</p><CirclePractice>{t.practice}</CirclePractice><details className="scx-evidence"><summary>Explore shared value</summary><p>Shared value: {t.value}</p></details></section>)}
    </article>}
    </div>
    <div className="scx-map-stage"><CircleConstellationMap members={options} selected={target} onSelect={choose}/></div>
    </div>
  </>;
}
