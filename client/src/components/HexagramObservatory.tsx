import {useState} from "react";
import {KING_WEN,transformHexagram,type HexagramReference} from "../../../shared/omniverse-hexagrams";
import {TRIGRAMS} from "../../../shared/omniverse-system-candidates";
import OmniverseField from "./OmniverseField";

function Figure({value,marked=[]}:{value:HexagramReference;marked?:readonly number[]}){
 return <svg viewBox="0 0 180 184" role="img" aria-label={"Hexagram "+value.number+", bottom to top "+value.lines.join(", ")} className="sco-hex-figure">
  <circle cx="90" cy="90" r="82" fill="none" stroke="#a58fc6" strokeOpacity=".45"/>
  <circle cx="90" cy="90" r="68" fill="none" stroke="#bda674" strokeDasharray="2 5" strokeOpacity=".45"/>
  {value.lines.map((bit,i)=>{const y=143-i*21;return <g key={i} stroke={marked.includes(i+1)?"#8de6d6":"#f2d69f"} strokeWidth="8" strokeLinecap="round">{bit===1?<line x1="45" x2="135" y1={y} y2={y}/>:<><line x1="45" x2="78" y1={y} y2={y}/><line x1="102" x2="135" y1={y} y2={y}/></>}</g>})}
 </svg>;
}
const name=(id:string)=>TRIGRAMS.find(t=>t.id===id)?.symbol??"";
export default function HexagramObservatory(){
 const [number,setNumber]=useState(1);
 const [marked,setMarked]=useState<number[]>([]);
 const base=KING_WEN[number-1];
 const result=transformHexagram(number,marked);
 const choose=(n:number)=>{setNumber(n);setMarked([]);};
 return <section className="sco-hex-atlas" aria-label="King Wen hexagram observatory" data-testid="hexagram-observatory">
  <header><p className="sca-eyebrow">64 structures · King Wen order</p><h3 className="sco-title">Architecture of change</h3><p>Explore the six-line reference figures. Select a figure, then toggle individual lines to inspect their geometric transformation. This is not a birth assignment, oracle or prediction.</p></header>
  <div className="sco-hex-grid" role="group" aria-label="Select hexagram">{KING_WEN.map(h=><button key={h.number} type="button" aria-label={"Hexagram "+h.number+" "+h.title} aria-pressed={number===h.number} onClick={()=>choose(h.number)}><span aria-hidden="true">{h.glyph}</span><small>{h.number}</small></button>)}</div>
  <div className="sco-hex-scene sco-stage"><OmniverseField palette="identity" pulseKey={number+":"+marked.join(",")}/>
   <div className="sco-hex-pair">
    <article><Figure value={base} marked={marked}/><h4>{base.number} · {base.title}</h4><p>{name(base.upper)} above {name(base.lower)}</p></article>
    <article>{result&&<><Figure value={result}/><h4 data-testid="hexagram-result">{result.number} · {result.title}</h4><p>{name(result.upper)} above {name(result.lower)}</p></>}</article>
   </div>
  </div>
  <div className="sca-selector" role="group" aria-label="Toggle lines from bottom to top">{Array.from({length:6},(_,i)=><button type="button" key={i} aria-pressed={marked.includes(i+1)} onClick={()=>setMarked(v=>v.includes(i+1)?v.filter(n=>n!==i+1):[...v,i+1].sort((a,b)=>a-b))}>Line {i+1} · {base.lines[i]?"Yang":"Yin"}</button>)}</div>
  <p aria-live="polite" className="sca-footnote">{marked.length? "Selected lines: "+marked.join(", ")+". Resulting structure "+result?.number+".":"No changed lines selected; the figures are identical."}</p>
  <button className="sca-reset" type="button" onClick={()=>setMarked([])}>Reset line selection</button>
 </section>;
}
