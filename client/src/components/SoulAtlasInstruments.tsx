import React,{useId,useState,useMemo} from "react";
import SoulCrystalWebGLCanvas,{type CrystalRenderStatus} from "./SoulCrystalWebGLCanvas";
import type {CrystalMaterial} from "../lib/soulCrystalWebGL";
import OmniverseField from "./OmniverseField";
import {buildSoulCrystal,CRYSTAL_VIEWS,type CrystalView} from "../lib/soulCrystalGeometry";
import {ShieldCheck,Orbit,ChevronLeft,ChevronRight} from "lucide-react";
import type {ClaritySignal} from "../lib/clarityReadingModel";

const point=(i:number,total:number,r:number)=>({x:150+Math.cos((i/total)*Math.PI*2-Math.PI/2)*r,y:150+Math.sin((i/total)*Math.PI*2-Math.PI/2)*r});
const tone:Record<ClaritySignal["confidence"],string>={verified:"#7de4c9",deterministic:"#9dc9ff",stable:"#f0ca85",supported:"#c6a9ff",tentative:"#e5c99a",unavailable:"#b1a6be"};
export function AstralSeal({kind}:{kind:"identity"|"reading"|"connection"}){
  const id=useId().replace(/:/g,"");
  return <svg className="sca-seal" viewBox="0 0 300 300" aria-hidden="true" focusable="false">
    <defs><radialGradient id={id}><stop offset="0" stopColor="#cfb6ff" stopOpacity=".65"/><stop offset=".48" stopColor="#7954aa" stopOpacity=".25"/><stop offset="1" stopColor="#120c20" stopOpacity="0"/></radialGradient></defs>
    <circle cx="150" cy="150" r="144" fill={"url(#"+id+")"}/>
    {[130,109,86,58].map(r=><circle key={r} cx="150" cy="150" r={r} fill="none" stroke="#d8b77d" strokeOpacity=".3" strokeWidth=".7"/>)}
    <g className="sca-seal-turn" fill="none" stroke="#c7a4ee" strokeOpacity=".56">
      {Array.from({length:12},(_,i)=>{const a=point(i,12,109),b=point((i+5)%12,12,109);return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeWidth=".6"/>;})}
      {Array.from({length:12},(_,i)=>{const a=point(i,12,130);return <circle key={i} cx={a.x} cy={a.y} r={i%3===0?3:1.5} fill="#f5d89c"/>;})}
    </g>
    {kind==="reading"?<path d="M150 92 190 150 150 208 110 150Z M150 92V208 M110 150H190" fill="#e5c88a" fillOpacity=".14" stroke="#f5d89c" strokeWidth="1.4"/>:kind==="connection"?<g fill="none" stroke="#f5d89c" strokeWidth="1.5"><ellipse cx="130" cy="150" rx="40" ry="47" transform="rotate(-30 130 150)"/><ellipse cx="170" cy="150" rx="40" ry="47" transform="rotate(30 170 150)"/></g>:<g fill="none" stroke="#f5d89c" strokeWidth="1.4">{[0,30,60,90,120,150].map(a=><ellipse key={a} cx="150" cy="150" rx="29" ry="53" transform={"rotate("+a+" 150 150)"}/>)}</g>}
    <circle cx="150" cy="150" r="5" fill="#fff0c7"/>
  </svg>;
}
/** Layout is an evidence index, not a natal chart or a strength calculation. */
export function EvidenceConstellation({signals}:{signals:readonly ClaritySignal[]}){
  const [selected,setSelected]=useState<string|null>(null);
  const active=signals.find(s=>s.id===selected)??signals[0];
  const pageSize=8;
  const [page,setPage]=useState(0);
  const pages=Math.ceil(signals.length/pageSize),current=Math.min(page,Math.max(0,pages-1));
  const visible=signals.slice(current*pageSize,(current+1)*pageSize);
  const focused=visible.find(s=>s.id===active?.id)??visible[0];
  if(!focused)return <p>No supported summary signals are available.</p>;
  return <section className="sca-instrument" aria-label="Interactive evidence constellation">
    <div className="sca-instrument-top"><p className="sca-eyebrow"><ShieldCheck size={16} aria-hidden="true"/> Evidence atlas</p><span>{signals.length} source signals</span></div>
    <div className="sca-instrument-grid">
      <div className="sca-wheel-box sco-stage">
        <OmniverseField palette="evidence" pulseKey={focused.id}/>
        <svg viewBox="0 0 300 300" aria-hidden="true" focusable="false" className="sca-wheel">
          <circle cx="150" cy="150" r="131" fill="none" stroke="#775d98" strokeWidth=".6"/>
          <circle cx="150" cy="150" r="102" fill="none" stroke="#e8cb91" strokeOpacity=".35" strokeDasharray="2 6"/>
          <circle cx="150" cy="150" r="68" fill="none" stroke="#a78acf" strokeOpacity=".5"/>
          {visible.map((s,i)=>{const p=point(i,visible.length,102);return <g key={s.id}><line x1="150" y1="150" x2={p.x} y2={p.y} stroke={tone[s.confidence]} opacity={s.id===focused.id?1:.28}/><circle cx={p.x} cy={p.y} r={s.id===focused.id?18:14} fill="#20162f" stroke={tone[s.confidence]} strokeWidth={s.id===focused.id?2:1}/><text x={p.x} y={p.y+4} fontSize="11" textAnchor="middle" fill="#f8f2ff">{current*pageSize+i+1}</text><circle className="scj-dial-hit" data-testid={"evidence-node-"+i} cx={p.x} cy={p.y} r="22" fill="transparent" onClick={()=>setSelected(s.id)}/></g>})}
          <circle cx="150" cy="150" r="42" fill="#231735" stroke="#dfc084"/>
          <path d="M150 126 157 143 174 150 157 157 150 174 143 157 126 150 143 143Z" fill="#efd08d"/>
        </svg>
      </div>
      <div className="sca-inspector" aria-live="polite">
        <p className="sca-eyebrow" style={{color:tone[focused.confidence]}}>{focused.confidence}</p>
        <h3>{focused.label}</h3><p className="sca-value">{focused.value}</p>
        <dl><dt>Source</dt><dd>{focused.source}</dd><dt>Calculation</dt><dd>{focused.calculationCertainty}</dd><dt>Evidence</dt><dd>{focused.evidenceStatus}</dd><dt>Interpretation confidence</dt><dd>{focused.interpretationConfidence}</dd></dl>
      </div>
    </div>
    <div className="sca-selector" role="group" aria-label="Select evidence signal">{visible.map((s,i)=><button key={s.id} type="button" aria-pressed={focused.id===s.id} onClick={()=>setSelected(s.id)}><span>{String(current*pageSize+i+1).padStart(2,"0")}</span>{s.label}</button>)}</div>
    {pages>1&&<div className="sca-pager"><button type="button" disabled={current===0} onClick={()=>{setPage(current-1);setSelected(null)}}><ChevronLeft size={16} aria-hidden="true"/> Previous signals</button><span>{current+1} / {pages}</span><button type="button" disabled={current+1>=pages} onClick={()=>{setPage(current+1);setSelected(null)}}>Next signals <ChevronRight size={16} aria-hidden="true"/></button></div>}
    <p className="sca-footnote">Node positions are an index, not planetary positions, compatibility scores or confidence percentages.</p>
  </section>;
}
type CycleMonth={month:number;value:number;label:string};
const monthNames=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
/** Receives deterministic calendar-month values from the existing Timeline engine. */
export function CalendarCycleInstrument({year,personalYear,currentMonth,months}:{year:number;personalYear:number;currentMonth:number;months:readonly CycleMonth[]}){
  const [chosen,setChosen]=useState(currentMonth);
  const active=months.find(m=>m.month===chosen)??months.find(m=>m.month===currentMonth);
  if(!active||months.length!==12||months.some((m,i)=>m.month!==i+1||!Number.isInteger(m.value)||![1,2,3,4,5,6,7,8,9,11,22,33].includes(m.value)))return null;
  return <section className="sca-instrument sca-cycle" aria-label="Explore calendar numerology cycle">
    <div className="sca-instrument-top"><p className="sca-eyebrow"><Orbit size={17} aria-hidden="true"/> Cycle instrument</p><span>{year} · Personal Year {personalYear}</span></div>
    <div className="sca-instrument-grid">
      <div className="sca-wheel-box sco-stage">
        <OmniverseField palette="cycle" pulseKey={String(active.month)}/>
        <svg viewBox="0 0 300 300" className="sca-wheel" aria-hidden="true" focusable="false">
          <circle cx="150" cy="150" r="126" fill="none" stroke="#96784e" strokeWidth=".8"/>
          <circle cx="150" cy="150" r="94" fill="none" stroke="#b897de" strokeOpacity=".4" strokeDasharray="2 5"/>
          {months.map((m,i)=>{const p=point(i,12,111);return <g key={m.month}><circle cx={p.x} cy={p.y} r={m.month===active.month?19:15} fill={m.month===active.month?"#e6c17e":"#231b36"} stroke={m.month===currentMonth?"#8de6d0":"#8b72a9"} strokeWidth={m.month===currentMonth?2:1}/><text x={p.x} y={p.y+4} fill={m.month===active.month?"#20122d":"#e9ddf3"} textAnchor="middle" fontSize="10">{monthNames[i]}</text><circle className="scj-dial-hit" data-testid={"cycle-node-"+m.month} cx={p.x} cy={p.y} r="22" fill="transparent" onClick={()=>setChosen(m.month)}/></g>})}
          <circle cx="150" cy="150" r="62" fill="#20172f" stroke="#e8c884"/>
          <text x="150" y="151" textAnchor="middle" fontSize="42" fontFamily="Georgia,serif" fill="#efd08d">{active.value}</text><text x="150" y="171" textAnchor="middle" fill="#e9d5f8" fontSize="10">PERSONAL MONTH</text>
        </svg>
      </div>
      <div className="sca-inspector" aria-live="polite"><p className="sca-eyebrow">{monthNames[active.month-1]} {year}{active.month===currentMonth?" · Current month":""}</p><h3>{active.label}</h3><p className="sca-value">Personal Month {active.value}</p><p>Explore the calculated month number within this year's symbolic numerology cycle. It is not a forecast of events.</p><button className="sca-reset" type="button" onClick={()=>setChosen(currentMonth)}>Return to current month</button></div>
    </div>
    <div className="sca-selector sca-months" role="group" aria-label="Choose calendar month">{months.map(m=><button key={m.month} type="button" aria-pressed={m.month===active.month} onClick={()=>setChosen(m.month)}>{monthNames[m.month-1]} <span>{m.value}</span>{m.month===currentMonth&&<small>Now</small>}</button>)}</div>
    <p className="sca-footnote">Calendar-year convention. Values are generated by the same deterministic engine as Timeline.</p>
  </section>;
}

/** A fixed four-facet identity instrument. Only admitted core values are allowed
 * to illuminate it. Positions and colors are symbolic encoding, not measurements. */
const signatureSigns=["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"] as const;
const signatureGlyphs=["♈","♉","♊","♋","♌","♍","♎","♏","♐","♑","♒","♓"];
const signatureColors=["#e0a17d","#a9d4a2","#d4d9ab","#8ec6e8","#ebc686","#b4d5bd","#e4b4d8","#bc9ce9","#e4af8b","#b6c2db","#9edce0","#a4b7ee"];
const signatureSlots=[{id:"sun",label:"Sun"},{id:"moon",label:"Moon"},{id:"rising",label:"Rising"},{id:"life-path",label:"Life Path"}] as const;
type SignatureSlot=typeof signatureSlots[number];
export function getSignatureFacets(signals:readonly ClaritySignal[]){
 return signatureSlots.map(slot=>{
  const matches=signals.filter(s=>s.id===slot.id);
  const signal=matches.length===1?matches[0]:null;
  const sign=signal?signatureSigns.findIndex(s=>s===signal.value):-1;
  const life=slot.id==="life-path";
  const valid=signal&&(life?/^(?:[1-9]|11|22|33)$/.test(signal.value)&&signal.confidence==="deterministic"&&signal.calculationCertainty==="deterministic"&&signal.evidenceStatus==="calculated":sign>=0&&((signal.confidence==="verified"&&signal.calculationCertainty==="verified"&&signal.evidenceStatus==="verified-source")||(signal.confidence==="stable"&&signal.calculationCertainty==="range-stable"&&signal.evidenceStatus==="stable-across-range")));
  const value=valid?signal:null;
  return {...slot,signal:value,glyph:value?(life?value.value:signatureGlyphs[sign]):"—",color:value?(life?"#efd19b":signatureColors[sign]):"#556071",signIndex:value&&!life?sign:null};
 });
}
/** Compact decorative rendering of the existing admitted four-facet mesh.
 * No additional personal claim or intensity score is encoded. */
export function SoulSignaturePreview({facets}:{facets:ReturnType<typeof getSignatureFacets>}){
 const uid=useId().replace(/[^A-Za-z0-9_-]/g,"")+"-preview";
 const categories=facets.map(f=>!f.signal?null:f.signIndex??[1,2,3,4,5,6,7,8,9,11,22,33].indexOf(Number(f.signal.value)));
 const mesh=buildSoulCrystal(categories,"front");
 return <svg className="scd-crystal-preview" viewBox="0 0 360 360" aria-hidden="true" focusable="false">
  <defs>
   <radialGradient id={uid+"-halo"}><stop stopColor="#ad91f3" stopOpacity=".6"/><stop offset=".6" stopColor="#3c967e" stopOpacity=".16"/><stop offset="1" stopColor="#131123" stopOpacity="0"/></radialGradient>
   {facets.map(f=><linearGradient key={f.id} id={uid+"-"+f.id} x1="0" y1="0" x2="1" y2="1"><stop stopColor={f.signal?"#f1e7ff":"#536074"} stopOpacity={f.signal?.confidence==="stable"?.55:.95}/><stop offset=".55" stopColor={f.color}/><stop offset="1" stopColor="#25203e"/></linearGradient>)}
  </defs>
  <circle cx="180" cy="180" r="178" fill={"url(#"+uid+"-halo)"}/>
  <g fill="none" stroke="#c3b2ec" strokeOpacity=".44" strokeWidth=".9">
   {[155,130,105].map(r=><circle key={r} cx="180" cy="180" r={r} strokeDasharray={r===130?"2 5":undefined}/>)}
   {[-35,35,90].map(a=><ellipse key={a} cx="180" cy="180" rx="151" ry="57" transform={"rotate("+a+" 180 180)"}/>)}
  </g>
  <g>
   {mesh.map(face=>{const f=facets[face.slot];return <polygon key={face.key} points={face.points} fill={"url(#"+uid+"-"+f.id+")"} fillOpacity={f.signal?[.65,.83,1][face.shade]:.27} stroke={f.signal?"#e8dcff":"#747f92"} strokeOpacity={f.signal?.confidence==="stable"?.65:.9} strokeWidth={f.signal?1.4:.65} strokeDasharray={f.signal?.confidence==="stable"?"3 3":undefined}/>})}
  </g>
 </svg>;
}
export function SoulSignature({signals}:{signals:readonly ClaritySignal[]}){
 const uid=useId().replace(/[^A-Za-z0-9_-]/g,""),id=(part:string)=>uid+"-"+part;
 const facets=getSignatureFacets(signals);
 const [selected,setSelected]=useState<SignatureSlot["id"]>("sun");
 const focus=facets.find(f=>f.id===selected)??facets[0];
 const illuminated=facets.filter(f=>f.signal).length;
 const [view,setView]=useState<CrystalView>("front");
 const categories=facets.map(f=>!f.signal?null:f.signIndex??[1,2,3,4,5,6,7,8,9,11,22,33].indexOf(Number(f.signal.value)));
 const mesh=buildSoulCrystal(categories,view);
 const [renderer,setRenderer]=useState<"svg"|"webgl">("svg");
 const [renderStatus,setRenderStatus]=useState<CrystalRenderStatus>("idle");
 const [retry,setRetry]=useState(0);
 const gpuKey=JSON.stringify(categories);
 const materialKey=JSON.stringify(facets.map(f=>({color:f.color,confidence:f.signal?.confidence??"unavailable"})));
 const gpuCategories=useMemo(()=>JSON.parse(gpuKey) as (number|null)[],[gpuKey]);
 const gpuMaterials=useMemo(()=>JSON.parse(materialKey) as CrystalMaterial[],[materialKey]);
 const gpuReady=renderer==="webgl"&&renderStatus==="ready";
 const chooseRenderer=(next:"svg"|"webgl")=>{setRenderStatus("idle");setRenderer(next);setRetry(n=>n+1);};
 const anchors=[{x:180,y:23},{x:326,y:176},{x:180,y:335},{x:34,y:176}];
 return <section className="scs-signature" aria-label="Personal Soul Signature" data-testid="soul-signature">
  <header className="scs-heading"><div><p className="sca-eyebrow">Identity instrument</p><h2>Your Soul Signature</h2></div><span>{illuminated} of 4 core inputs available</span></header>
  <div className="scs-grid">
   <div className="scs-art sco-stage">
    <OmniverseField palette="identity" pulseKey={focus.id+":"+view}/>
    <svg viewBox="0 0 360 360" role="img" aria-label="Projected faceted crystal: symbolic illustration of available core profile inputs">
     <defs><radialGradient id={id("halo")}><stop stopColor="#b2a5e8" stopOpacity=".3"/><stop offset="1" stopColor="#101624" stopOpacity="0"/></radialGradient>{facets.map(f=><linearGradient key={f.id} id={id(f.id)} x1="0" y1="0" x2="1" y2="1"><stop stopColor={f.color} stopOpacity={f.signal?.confidence==="stable"?.48:.86}/><stop offset=".58" stopColor={f.color} stopOpacity=".25"/><stop offset="1" stopColor="#111928" stopOpacity=".95"/></linearGradient>)}</defs>
     <circle cx="180" cy="180" r="179" fill={"url(#"+id("halo")+")"}/>
     <g className="sco-crystal-crown" fill="none" stroke="#d8bf91" strokeOpacity=".52"><path d="M180 36 285 96 285 248 180 324 75 248 75 96Z"/><path d="M180 36 180 324 M75 96 285 248 M285 96 75 248" strokeWidth=".5" strokeDasharray="2 5"/></g>
     {[151,132,101].map(radius=><circle key={radius} cx="180" cy="180" r={radius} fill="none" stroke="#c2a77a" strokeOpacity=".55" strokeWidth=".7"/>)}
     {Array.from({length:48},(_,i)=>{const a=i*Math.PI/24,from=i%4===0?146:151;return <line key={i} x1={180+Math.cos(a)*from} y1={180+Math.sin(a)*from} x2={180+Math.cos(a)*159} y2={180+Math.sin(a)*159} stroke="#d9bd86" opacity={i%4===0?.85:.25}/>})}
     <g className="scs-orbits" fill="none" stroke="#a7b5d3" strokeOpacity=".4" strokeWidth=".8">{[-32,32,90].map(a=><ellipse key={a} cx="180" cy="180" rx="148" ry="53" transform={"rotate("+a+" 180 180)"}/>)}</g>
     <g data-testid="soul-crystal-mesh" data-view={view} className="sco-crystal-mesh" style={{visibility:gpuReady?"hidden":"visible"}}>
      {mesh.map(face=>{const f=facets[face.slot];return <polygon key={face.key} points={face.points} fill={f.signal?"url(#"+id(f.id)+")":f.color} fillOpacity={f.signal?(f.signal.confidence==="stable"?.48:.83)*[.56,.83,1][face.shade]:.17} stroke={f.id===focus.id?"#ffebc2":f.color} strokeOpacity={f.signal?.confidence==="stable"?.6:.84} strokeWidth={f.id===focus.id?1.35:.65} strokeDasharray={f.signal?.confidence==="stable"?"3 3":undefined} data-facet={f.id} data-cut-state={f.signal?"admitted":"unavailable"}/>})}
     </g>
     {facets.map((f,i)=><g key={f.id} data-testid={"signature-facet-"+f.id} data-value={f.signal?.value??"unavailable"}>
       <path d={"M180 180 L"+anchors[i].x+" "+anchors[i].y} fill="none" stroke={f.color} strokeOpacity=".45" strokeDasharray="2 5"/>
       <circle cx={anchors[i].x} cy={anchors[i].y} r="19" fill="#101a2a" stroke={f.id===focus.id?"#ffebc2":f.color} strokeWidth={f.id===focus.id?2:1}/>
       <text x={anchors[i].x} y={anchors[i].y+6} fill={f.color} textAnchor="middle" fontSize="18">{f.glyph}</text>
     </g>)}
     <circle cx="180" cy="180" r="3" fill={illuminated?"#fff0c9":"#657082"}/>
    </svg>
    {renderer==="webgl"&&<SoulCrystalWebGLCanvas key={retry} categories={gpuCategories} materials={gpuMaterials} view={view} focus={facets.indexOf(focus)} visible={gpuReady} onStatus={setRenderStatus}/>}
   </div>
   <div className="scs-controls"><div className="sco-view-toggle" role="group" aria-label="Crystal rendering mode"><button type="button" aria-pressed={renderer==="svg"} onClick={()=>chooseRenderer("svg")}>SVG artwork</button><button type="button" aria-pressed={renderer==="webgl"} onClick={()=>chooseRenderer("webgl")}>WebGL preview</button></div><p className="sca-footnote" role="status" data-testid="crystal-render-status">{renderer==="svg"?"SVG artwork active":gpuReady?"WebGL preview active (device acceleration not measured)":renderStatus==="lost"?"WebGL context lost; SVG artwork restored":renderStatus==="unavailable"?"WebGL unavailable; SVG artwork restored":"Preparing WebGL preview…"}</p><div className="sco-view-toggle sco-crystal-views" role="group" aria-label="Crystal viewing angle">{CRYSTAL_VIEWS.map(v=><button type="button" key={v} aria-pressed={view===v} onClick={()=>setView(v)}>{v==="front"?"Front":v==="quarter"?"Quarter":"Reverse"}</button>)}</div><div role="group" aria-label="Inspect signature facet" className="scs-facets">{facets.map(f=><button key={f.id} type="button" aria-pressed={f.id===focus.id} onClick={()=>setSelected(f.id)}><span className="scs-glyph" aria-hidden="true" style={{color:f.color}}>{f.glyph}</span><span><small>{f.label}</small><strong>{f.signal?.value??"Unavailable"}</strong></span></button>)}</div>
   <div className="scs-inspection" aria-live="polite"><p className="sca-eyebrow">{focus.label} · {focus.signal?.confidence??"unavailable"}</p><h3>{focus.signal?.value??"Not established"}</h3>{focus.signal?<dl><dt>Source</dt><dd>{focus.signal.source}</dd><dt>Calculation</dt><dd>{focus.signal.calculationCertainty}</dd><dt>Evidence</dt><dd>{focus.signal.evidenceStatus}</dd></dl>:<p>No admitted core result for this facet. It remains unlit rather than guessed.</p>}</div>
   </div>
  </div>
  <p className="sca-footnote">A visual encoding of available core results, not a unique identifier, measured personality, compatibility score or natal chart. Matching inputs can produce matching art. Camera views expose different sides of the same decorative mesh. No extra personal information is used.</p>
 </section>;
}
