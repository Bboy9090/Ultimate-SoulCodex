import React, {useState} from "react";
import { ATLAS_SIGNS, type AtlasSign } from "../lib/astrologyAtlas";
import { isCanonicalHumanDesignAuthority } from "../lib/humanDesignTrust";
import type {ClarityReadingModel,ClaritySignal} from "../lib/clarityReadingModel";

type Reflection=NonNullable<ClarityReadingModel["diamondConnections"]>[number];
type Filter="all"|Reflection["kind"];
const FILTERS:readonly {key:Filter;label:string}[]=[{key:"all",label:"All reflections"},{key:"shared theme",label:"Shared themes"},{key:"competing priorities",label:"Contrasts"},{key:"decision reflection",label:"Decision practices"}];
type ReflectionSystem = "astrology" | "numerology" | "human-design";
/** Only source kinds that the governed editorial bridge rules actually use.
 * Distinguish the number set and celestial/HD vocabulary from status labels. */
function admittedSystem(signal: ClaritySignal): ReflectionSystem | undefined {
 const exact = signal.confidence === "verified" && signal.calculationCertainty === "verified" && signal.evidenceStatus === "verified-source";
 const stable = signal.confidence === "stable" && signal.calculationCertainty === "range-stable" && signal.evidenceStatus === "stable-across-range";
 const deterministic = signal.confidence === "deterministic" && signal.calculationCertainty === "deterministic" && signal.evidenceStatus === "calculated";
 if (typeof signal.source !== "string" || !signal.source.trim()) return undefined;
 if (["sun","moon","rising"].includes(signal.id) && (exact || stable) && ATLAS_SIGNS.includes(signal.value as AtlasSign)) return "astrology";
 if (["life-path","expression","soul-urge"].includes(signal.id) && deterministic && typeof signal.value === "string" && /^(?:[1-9]|11|22|33)$/.test(signal.value)) return "numerology";
 if (signal.id === "hd-authority" && (exact || stable) && isCanonicalHumanDesignAuthority(signal.value)) return "human-design";
 return undefined;
}
/** Resolve complete, distinct, currently admitted rows from at least two
 * different systems. Duplicate or unsupported rows never become evidence. */
export function reflectionReceipts(connections:readonly Reflection[],signals:readonly ClaritySignal[]){
 return connections.flatMap((connection,index)=>{
  if(!Array.isArray(connection.signalIds)||connection.signalIds.length<2||new Set(connection.signalIds).size!==connection.signalIds.length)return [];
  if (!FILTERS.slice(1).some(f=>f.key===connection.kind) || typeof connection.reflection!=="string" || !connection.reflection.trim()) return [];
  const rows=connection.signalIds.map(id=>signals.filter(s=>s.id===id));
  if(rows.some(r=>r.length!==1))return [];
  const sources=rows.map(r=>r[0]);
  const systems=sources.map(admittedSystem);
  if(systems.includes(undefined)||new Set(systems).size<2)return [];
  return [{connection,sources,index}];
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
