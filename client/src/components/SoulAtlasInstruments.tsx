import React,{useId,useState} from "react";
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
      <div className="sca-wheel-box">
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
  if(!active||months.length!==12||months.some((m,i)=>m.month!==i+1||!Number.isInteger(m.value)||m.value<1||m.value>9))return null;
  return <section className="sca-instrument sca-cycle" aria-label="Explore calendar numerology cycle">
    <div className="sca-instrument-top"><p className="sca-eyebrow"><Orbit size={17} aria-hidden="true"/> Cycle instrument</p><span>{year} · Personal Year {personalYear}</span></div>
    <div className="sca-instrument-grid">
      <div className="sca-wheel-box">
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
