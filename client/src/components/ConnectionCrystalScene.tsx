import {useId,useState} from "react";
import type {ChartPlacementMatch} from "../lib/friendChartCompatibility";
import {connectionCrystalModel,CRYSTAL_COLORS,CONNECTION_CRYSTAL_THEMES} from "../lib/connectionCrystalModel";
import OmniverseField from "./OmniverseField";

export function ConnectionCrystalScene({matches,activeTheme}:{matches:readonly ChartPlacementMatch[];activeTheme:string}){
 const [view,setView]=useState<"paired"|"separate">("paired");
 const uid=useId().replace(/[^A-Za-z0-9_-]/g,"");
 const model=connectionCrystalModel(matches);
 const active=CONNECTION_CRYSTAL_THEMES.findIndex(t=>t===activeTheme);
 if(!model.available||active<0||model.slots[active].yours===null)return null;
 return <div className="sco-connection-crystals" data-testid="connection-crystal-scene">
  <div className="sco-view-toggle" role="group" aria-label="Connection crystal presentation">
   <button type="button" aria-pressed={view==="paired"} onClick={()=>setView("paired")}>Connection view</button>
   <button type="button" aria-pressed={view==="separate"} onClick={()=>setView("separate")}>Individual view</button>
  </div>
  <div className="sco-crystal-dual-stage sco-stage">
   <OmniverseField palette="connection" pulseKey={activeTheme+":"+view}/>
   <svg className="sco-fusion-art sco-crystal-dual-art" viewBox="0 0 420 245" role="img" aria-label="Two equal-sized illustrative crystals, using available comparison signs" data-view={view}>
    <defs>{model.sides.map(s=>s.categories.map((category,i)=>{
     const color=category===null?"#5c6980":CRYSTAL_COLORS[category];
     return <linearGradient key={s.side+i} id={uid+s.side+i} x1="0%" y1="0%" x2="100%" y2="100%"><stop stopColor="#fff3da" stopOpacity=".8"/><stop offset=".35" stopColor={color}/><stop offset="1" stopColor="#101a30"/></linearGradient>;
    }))}</defs>
    {view==="paired"&&<g className="sco-fusion-bridge" data-testid="connection-crystal-bridge" fill="none" stroke="#efd19b"><path d="M156 110 Q210 76 264 110 Q210 144 156 110Z" strokeOpacity=".65"/><path d="M156 110 Q210 144 264 110 M156 110Q210 76 264 110" strokeWidth="1.5"/><circle cx="210" cy="110" r="12" fill="#1b2941"/><path d="M210 101L219 110L210 119L201 110Z"/></g>}
    {model.sides.map((s,i)=>{
     const x=view==="paired"?(i?306:114):(i?320:100);
     return <g key={s.side} data-testid={"connection-crystal-"+s.side}>
      <g className={i?"sco-fusion-right":"sco-fusion-left"} fill="none" stroke="#d8c39c" strokeOpacity=".55"><ellipse cx={x} cy="110" rx="86" ry="36" transform={"rotate("+(i?26:-26)+" "+x+" 110)"}/><circle cx={x} cy="110" r="91" strokeDasharray="1 4"/><ellipse cx={x} cy="193" rx="55" ry="10"/></g>
      <g transform={"translate("+(x-180*.62)+" "+(110-180*.62)+") scale(.62)"}>
      {s.faces.map(f=>{const cat=s.categories[f.slot];return <polygon key={f.key} points={f.points} fill={cat===null?"#5c6980":"url(#"+uid+s.side+f.slot+")"} fillOpacity={cat===null?.15:[.55,.78,.95][f.shade]} stroke={f.slot===active?"#fbe5b6":cat===null?"#58677e":CRYSTAL_COLORS[cat]} strokeWidth={f.slot===active?1.5:.8} data-slot={CONNECTION_CRYSTAL_THEMES[f.slot]} data-admitted={cat!==null?"true":"false"}/>})}
      </g><text x={x} y="223" textAnchor="middle" fontSize="13" fill="#f0dfbe">{s.side==="yours"?"Your perspective":"Their perspective"}</text>
     </g>;
    })}
   </svg>
  </div>
  <p className="sca-footnote">{model.available} of 4 comparison themes available. Neutral facets represent unavailable themes. Equal size and decorative bridge do not measure closeness, attraction or compatibility.</p>
 </div>;
}
