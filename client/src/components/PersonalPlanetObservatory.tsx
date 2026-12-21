import {CelestialMaterial} from "./CelestialMaterial";
import {memo,useId,useState} from "react";
import type {ChartPlacementReading} from "@/lib/chartPlacementReading";
import OmniverseField from "./OmniverseField";
import "@/theme/planetarium.css";

const BODIES=[
 ["sun","☉","#ffc477"],["moon","☽","#dce9fc"],["mercury","☿","#9cd8cd"],["venus","♀","#edb5d6"],["mars","♂","#f49984"],["jupiter","♃","#e7b88e"],["saturn","♄","#e5d198"],["uranus","♅","#89dce3"],["neptune","♆","#9caaf7"],["pluto","♇","#c5a3ee"]
] as const;
const ZODIAC:Record<string,string>={Aries:"♈",Taurus:"♉",Gemini:"♊",Cancer:"♋",Leo:"♌",Virgo:"♍",Libra:"♎",Scorpio:"♏",Sagittarius:"♐",Capricorn:"♑",Aquarius:"♒",Pisces:"♓"};
// Fixed instrument slots are UI indices, not astronomical longitudes.
const SLOTS=BODIES.map(([key,glyph,color],i)=>{
 const a=i*Math.PI*2/BODIES.length-Math.PI/2;
 return {key,glyph,color,x:160+115*Math.cos(a),y:160+115*Math.sin(a)};
});
export function planetObservatoryRows(readings:readonly ChartPlacementReading[]){
 return SLOTS.flatMap(slot=>{
  const rows=readings.filter(r=>r.key===slot.key);
  return rows.length===1?[{...slot,reading:rows[0]}]:[];
 });
}
const Rings=memo(function Rings(){
 return <g aria-hidden="true" fill="none">
  {[73,94,115,139,148].map((r,i)=><circle key={r} cx="160" cy="160" r={r} stroke="#c0aad8" strokeOpacity={i%2===0?.44:.24} strokeWidth=".7" strokeDasharray={i===4?"1 5":undefined}/>)}
  {Array.from({length:60},(_,i)=>{const a=i*Math.PI/30;return <line key={i} x1={160+Math.cos(a)*141} y1={160+Math.sin(a)*141} x2={160+Math.cos(a)*(i%5===0?150:145)} y2={160+Math.sin(a)*(i%5===0?150:145)} stroke="#ead1a0" strokeOpacity={i%5===0?.72:.22} strokeWidth=".8"/>})}
  <ellipse cx="160" cy="160" rx="87" ry="36" transform="rotate(-32 160 160)" stroke="#8ccbdd" strokeOpacity=".32"/>
  <ellipse cx="160" cy="160" rx="87" ry="36" transform="rotate(32 160 160)" stroke="#c3a4e2" strokeOpacity=".32"/>
 </g>;
});
export default function PersonalPlanetObservatory({readings,selected,onSelect}:{readings:readonly ChartPlacementReading[];selected:string;onSelect:(key:string)=>void}){
 const [closeup,setCloseup]=useState(false);
 const rows=planetObservatoryRows(readings);
 const active=rows.find(r=>r.key===selected);
 const uid=useId().replace(/[^A-Za-z0-9_-]/g,"");
 if(!rows.length)return null;
 return <div className="sco-personal-observatory" data-testid="personal-planet-observatory">
  <div className="sco-personal-sky sco-stage">
   <OmniverseField palette="evidence" pulseKey={active?.key??""}/>
   <svg viewBox={closeup?"91 91 138 138":"0 0 320 320"} role="img" aria-label={closeup?"Decorative planetary surface close-up, not a scientific surface map":"Decorative selection map of available personal placements; not natal longitudes"} className="sco-personal-orbit">
    <defs><radialGradient id={uid}><stop stopColor={active?.color??"#b7a8d2"} stopOpacity=".75"/><stop offset=".48" stopColor="#374368"/><stop offset="1" stopColor="#121d32"/></radialGradient></defs>
    <Rings/>
    {rows.map(row=><g key={row.key} data-testid={"personal-orbit-node-"+row.key}>
      <line x1="160" y1="160" x2={row.x} y2={row.y} stroke={row.color} strokeWidth={row.key===active?.key?2:0.7} strokeOpacity={row.key===active?.key?0.9:0.26}/>
      <circle cx={row.x} cy={row.y} r={row.key===active?.key?20:16} fill="#17243a" stroke={row.color} strokeWidth={row.key===active?.key?2:1}/>
      <text x={row.x} y={row.y+1} dominantBaseline="middle" textAnchor="middle" fontSize="19" fill={row.color}>{row.glyph}</text>
    </g>)}
    <g key={active?.key??"none"} className="sco-personal-core">
     <circle cx="160" cy="160" r="59" fill={"url(#"+uid+")"} stroke={active?.color??"#c6b4dc"} strokeWidth="1.1"/>
     <path d="M160 108 L212 160 L160 212 L108 160 Z M160 108 L160 212 M108 160 L212 160" stroke="#ead3a0" strokeOpacity=".4" fill="none"/>
     {active&&<CelestialMaterial body={active.key} x={160} y={160} size={116}/>}
     <circle cx="160" cy="160" r="18" fill="#141f34" fillOpacity=".82" stroke="#ead3a0" strokeOpacity=".8"/>
     <text x="160" y="158" textAnchor="middle" dominantBaseline="middle" fontSize="25" fill={active?.color??"#e8d0a0"}>{active?.glyph??"◇"}</text>
     <text x="160" y="204" textAnchor="middle" fontSize="16" fill="#eedab7">{active?.reading.sign?ZODIAC[active.reading.sign]??"":""}</text>
    </g>
   </svg>
  </div>
  <div className="sco-personal-side">
  <div className="sco-stage-caption" aria-live="polite">
    {active ? <strong>{active.reading.title}</strong> : <strong>Choose a planet</strong>}
    <span>{closeup ? "Illustrative surface" : "Planet selection map · not natal longitude"}</span>
  </div>
  <div className="sco-view-toggle" role="group" aria-label="Planetary view"><button type="button" aria-pressed={!closeup} onClick={()=>setCloseup(false)}>Orbit view</button><button type="button" aria-pressed={closeup} onClick={()=>setCloseup(true)}>Surface view</button></div>
  <div className="sco-personal-controls" role="group" aria-label="Choose a personal planet">
   {rows.map(row=><button key={row.key} type="button" aria-pressed={active?.key===row.key} onClick={()=>onSelect(row.key)}><span aria-hidden="true" style={{color:row.color}}>{row.glyph}</span><span>{row.reading.title}</span></button>)}
  </div>
  </div>
  <p className="sca-footnote">Artwork is illustrative; orbit slots are navigation, not birth longitudes.</p>
 </div>;
}
