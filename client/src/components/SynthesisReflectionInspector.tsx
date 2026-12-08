import {useState} from "react";
import type {ClarityReadingModel,ClaritySignal} from "../lib/clarityReadingModel";

type Reflection=NonNullable<ClarityReadingModel["diamondConnections"]>[number];
type Filter="all"|Reflection["kind"];
const FILTERS:readonly {key:Filter;label:string}[]=[{key:"all",label:"All reflections"},{key:"shared theme",label:"Shared themes"},{key:"competing priorities",label:"Contrasts"},{key:"decision reflection",label:"Decision practices"}];
function admitted(signal:ClaritySignal){
 return signal.confidence==="verified"&&signal.calculationCertainty==="verified"&&signal.evidenceStatus==="verified-source"||
 signal.confidence==="stable"&&signal.calculationCertainty==="range-stable"&&signal.evidenceStatus==="stable-across-range"||
 signal.confidence==="deterministic"&&signal.calculationCertainty==="deterministic"&&signal.evidenceStatus==="calculated";
}
/** Resolve only complete, distinct, currently admitted source rows. */
export function reflectionReceipts(connections:readonly Reflection[],signals:readonly ClaritySignal[]){
 return connections.flatMap((connection,index)=>{
  if(connection.signalIds.length<2||new Set(connection.signalIds).size!==connection.signalIds.length)return [];
  const rows=connection.signalIds.map(id=>signals.filter(s=>s.id===id));
  if(rows.some(r=>r.length!==1||!admitted(r[0])))return [];
  return [{connection,sources:rows.map(r=>r[0]),index}];
 });
}
export default function SynthesisReflectionInspector({connections,signals}:{connections:readonly Reflection[];signals:readonly ClaritySignal[]}){
 const [filter,setFilter]=useState<Filter>("all");
 const items=reflectionReceipts(connections,signals);
 const visible=items.filter(i=>filter==="all"||i.connection.kind===filter);
 if(!items.length)return null;
 return <section aria-label="Sources behind your reflection" className="rounded-xl border border-[var(--sc-line)] p-4 space-y-3" data-testid="synthesis-reflection-inspector">
  <h3 className="font-semibold">Sources behind your reflection</h3>
  <p className="text-sm text-[var(--sc-stone)]">These connections are editorial interpretations of admitted results, not independent proof of behavior.</p>
  <div className="sca-selector" role="group" aria-label="Filter symbolic reflections">{FILTERS.map(f=><button key={f.key} type="button" aria-pressed={filter===f.key} onClick={()=>setFilter(f.key)}>{f.label}</button>)}</div>
  <p className="text-xs text-[var(--sc-stone)]" role="status">{visible.length} of {items.length} reflections shown</p>
  {visible.length===0&&<p className="text-sm">No admitted reflection matches this filter.</p>}
  <ul className="space-y-3">{visible.map(({connection,sources,index})=><li key={index} className="rounded-lg border border-[var(--sc-line)] p-3 break-words" data-testid="synthesis-reflection">
    <p className="text-xs font-semibold text-[var(--sc-gold-bright)]">{connection.kind}</p>
    <p className="mt-1 text-sm">{sources.map(row=>row.label+": "+row.value).join(" · ")}</p>
    <p className="mt-2 text-sm leading-6">{connection.reflection}</p>
    {connection.action&&<p className="mt-2 text-sm leading-6"><strong>Put it to work: </strong>{connection.action}</p>}
    {connection.counterexample&&<p className="mt-2 text-sm leading-6 text-[var(--sc-stone)]"><strong>When to set it aside: </strong>{connection.counterexample}</p>}
    <details className="mt-3"><summary className="cursor-pointer min-h-11 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">Inspect source receipts</summary>
      <dl className="space-y-2 text-xs">{sources.map(s=><div key={s.id}><dt className="font-semibold">{s.label}: {s.value}</dt><dd>{s.calculationCertainty} · {s.evidenceStatus}</dd><dd>{s.source}</dd></div>)}</dl>
    </details>
  </li>)}</ul>
 </section>;
}
