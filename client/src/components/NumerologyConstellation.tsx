import {useId,useState} from "react";
import {calcLifePathReduction,calcBirthdayReduction,NUMEROLOGY_ENGINE_VERSION} from "@soulcodex/core";
import OmniverseField from "./OmniverseField";

type NumberKey="lifePath"|"birthday"|"expression"|"soulUrge"|"personality"|"maturity"|"personalYear";
const slots:readonly {key:NumberKey;label:string;nameBased?:boolean;formula:string;theme:string}[]=[
 {key:"lifePath",label:"Life Path",formula:"Birth month + day + year; then digit-reduce.",theme:"Broad symbolic direction and development."},
 {key:"birthday",label:"Birthday",formula:"Calendar day of birth; then digit-reduce.",theme:"A symbolic approach to developing abilities."},
 {key:"expression",label:"Expression",nameBased:true,formula:"Pythagorean letter values of the supplied full birth name; then digit-reduce.",theme:"Symbolic expression and contribution."},
 {key:"soulUrge",label:"Soul Urge",nameBased:true,formula:"Values of AEIOU vowels in the normalized name; then digit-reduce.",theme:"Symbolic motivations and priorities."},
 {key:"personality",label:"Personality Number",nameBased:true,formula:"Values of consonants, including Y, in the normalized name; then digit-reduce.",theme:"Symbolic outward expression, not a personality assessment."},
 {key:"maturity",label:"Maturity",nameBased:true,formula:"Life Path + Expression; then digit-reduce.",theme:"Symbolic integration of direction and expression."},
 {key:"personalYear",label:"Personal Year",formula:"Reduced birth month + reduced birth day + reduced target calendar year; then digit-reduce.",theme:"A changing symbolic cycle, not part of the permanent identity."},
];
const numberValid=(value:unknown):value is number=>typeof value==="number"&&[1,2,3,4,5,6,7,8,9,11,22,33].includes(value);
export default function NumerologyConstellation({values,birthDate,calendarYear,allowName}:{values:Record<NumberKey,number|null>;birthDate?:string;calendarYear:number;allowName:boolean}){
 const [selected,setSelected]=useState<NumberKey>("lifePath");
 const uid=useId().replace(/[^A-Za-z0-9_-]/g,"");
 const nodes=slots.map((slot,i)=>{
  const locked=Boolean(slot.nameBased&&!allowName);
  const value=!locked&&numberValid(values[slot.key])?values[slot.key]:null;
  const angle=-Math.PI/2+i*Math.PI*2/slots.length;
  return {...slot,value,locked,x:160+112*Math.cos(angle),y:160+112*Math.sin(angle)};
 });
 const active=nodes.find(n=>n.key===selected)??nodes[0];
 let steps:number[]|null=null;
 if(active.value!==null&&birthDate)try{
  const receipt=active.key==="lifePath"?calcLifePathReduction(birthDate):active.key==="birthday"?calcBirthdayReduction(birthDate):null;
  if(receipt?.value===active.value)steps=receipt.reductionPath;
 }catch{ /* no receipt rather than guessed arithmetic */ }
 return <div className="sca-instrument sco-number-atlas" data-testid="numerology-constellation">
  <div className="sca-instrument-top"><p className="sca-eyebrow">Numerology constellation</p><span>{NUMEROLOGY_ENGINE_VERSION}</span></div>
  <div className="sca-instrument-grid">
   <div className="sca-wheel-box sco-stage"><OmniverseField palette="cycle" pulseKey={active.key}/>
    <svg viewBox="0 0 320 320" className="sca-wheel" role="img" aria-label="Seven fixed numerology positions; values are calculated separately">
     <defs><radialGradient id={uid}><stop stopColor="#6a5a90"/><stop offset="1" stopColor="#111b32"/></radialGradient></defs>
     {[71,94,112,140].map(r=><circle key={r} cx="160" cy="160" r={r} fill="none" stroke="#ad97cd" strokeOpacity=".4" strokeWidth=".7" strokeDasharray={r===140?"2 5":undefined}/>)}
     {nodes.map(n=><g key={n.key}><line x1="160" y1="160" x2={n.x} y2={n.y} stroke={n.key===active.key?"#efd08d":"#7184a3"} strokeWidth={n.key===active.key?1.7:.7} opacity=".7"/><circle cx={n.x} cy={n.y} r="22" fill="#142238" stroke={n.key===active.key?"#ffe2a4":"#8193b0"} strokeWidth={n.key===active.key?2:1}/><text x={n.x} y={n.y+6} textAnchor="middle" fontSize="18" fill={n.value===null?"#a4b0c4":"#f7d9a0"}>{n.value??"—"}</text></g>)}
     <circle cx="160" cy="160" r="54" fill={"url(#"+uid+")"} stroke="#ead095" strokeWidth="1.2"/><circle cx="160" cy="160" r="46" fill="none" stroke="#b6a1d4" strokeOpacity=".6"/>
     <text x="160" y="169" textAnchor="middle" fontFamily="Georgia,serif" fontSize="40" fill="#ffe6b4">{active.value??"—"}</text>
    </svg>
   </div>
   <div className="sca-inspector" aria-live="polite">
    <p className="sca-eyebrow">{active.locked?"Access boundary":active.value===null?"Unresolved":"Deterministic calculation"}</p>
    <h3>{active.label}{active.value!==null?" · "+active.value:""}</h3>
    {active.locked?<p>Name-based values require Soul Codex+ and a supported full birth name.</p>:active.value===null?<p>The required input or letter subset is missing or unsupported. No number has been assigned.</p>:<><p>{active.theme}</p><p>{active.formula}</p>{active.key==="personalYear"&&<p>Calendar year: {calendarYear}</p>}{steps&&<div className="sco-reduction" data-testid="numerology-reduction">{steps.map((value,i)=><span key={i}>{i>0&&<span aria-hidden="true"> → </span>}<strong>{value}</strong></span>)}</div>}</>}
   </div>
  </div>
  <div className="sca-selector" role="group" aria-label="Select numerology number">{nodes.map(n=><button key={n.key} type="button" aria-pressed={active.key===n.key} onClick={()=>setSelected(n.key)}><span>{n.value??"—"}</span>{n.label}{n.locked?" · Plus":""}</button>)}</div>
  <p className="sca-footnote">Master numbers 11, 22 and 33 are preserved when reached under this convention. Orbital placement is an interface index, not a celestial measurement.</p>
 </div>;
}
