import {useState} from "react";
import {buildHumanDesignGraph,GRAPH_CHANNELS} from "../lib/humanDesignGraph";
import OmniverseField from "./OmniverseField";

type Model=ReturnType<typeof buildHumanDesignGraph>;
const POS:Record<string,[number,number]>={Head:[160,36],Ajna:[160,100],Throat:[160,170],G:[160,247],Heart:[249,248],Spleen:[63,322],"Solar Plexus":[257,322],Sacral:[160,346],Root:[160,428]};
const COLOR={conscious:"#f1d6a1",unconscious:"#dd86bc",both:"#9de7df",none:"#64748e"};
const point=(p:number[])=>p.map(n=>n.toFixed(2)).join(" ");
function route(channel:typeof GRAPH_CHANNELS[number]){
 const [a,b]=channel.connects.map(c=>POS[c]);
 const group=GRAPH_CHANNELS.filter(c=>c.connects.slice().sort().join("|")===channel.connects.slice().sort().join("|"));
 const offset=(group.findIndex(c=>c.key===channel.key)-(group.length-1)/2)*20;
 const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
 // Use canonical center order for parallel offsets; direction remains gate order.
 const direction=channel.connects[0]<channel.connects[1]?1:-1;
 const c=[(a[0]+b[0])/2-dy/length*offset*direction,(a[1]+b[1])/2+dx/length*offset*direction];
 const ac=[(a[0]+c[0])/2,(a[1]+c[1])/2],cb=[(c[0]+b[0])/2,(c[1]+b[1])/2],mid=[(ac[0]+cb[0])/2,(ac[1]+cb[1])/2];
 return ["M"+point(a)+" Q"+point(ac)+" "+point(mid),"M"+point(mid)+" Q"+point(cb)+" "+point(b)];
}
const PATHS=GRAPH_CHANNELS.map(c=>({key:c.key,paths:route(c)}));
export default function BodygraphConstellation({model}:{model:Model}){
 const [layer,setLayer]=useState<"both"|"conscious"|"unconscious">("both");
 const [center,setCenter]=useState("G");
 const [gate,setGate]=useState(1);
 const chosen=model.gates.find(g=>g.gate===gate);
 const side=(n:number)=>{
  const g=model.gates[n-1];
  const a=layer!=="unconscious"&&g.conscious,b=layer!=="conscious"&&g.unconscious;
  return a&&b?"both":a?"conscious":b?"unconscious":"none";
 };
 if(!model.coherent)return <p role="status">BodyGraph withheld: activation, gate, channel or center evidence is incomplete or inconsistent.</p>;
 return <section className="sco-hd-atlas" aria-label="Interactive Human Design topology" data-testid="bodygraph-constellation">
  <p className="sca-eyebrow">9 centers · 36 channels · 64 gates</p>
  <div className="sca-selector" role="group" aria-label="Activation layer">{(["both","conscious","unconscious"] as const).map(l=><button type="button" key={l} aria-pressed={layer===l} onClick={()=>setLayer(l)}>{l==="both"?"Both layers":l==="conscious"?"Personality":"Design"}</button>)}</div>
  <div className="sco-hd-scene sco-stage"><OmniverseField palette="identity" pulseKey={center+":"+gate+":"+layer}/>
   <svg viewBox="0 0 320 466" role="img" aria-label="Schematic channel topology; center positions are illustrative">
    <path d="M160 12 Q126 13 123 47 Q120 68 137 85 L112 120 Q64 145 42 194 L19 305 L58 335 L91 250 L102 353 L87 452 L233 452 L218 353 L229 250 L262 335 L301 305 L278 194 Q256 145 208 120 L183 85 Q200 68 197 47 Q194 13 160 12Z" fill="#1b2845" fillOpacity=".35" stroke="#8b8dad" strokeOpacity=".3"/>
    {model.channels.map((c,i)=><g key={c.key} data-testid={"hd-channel-"+c.key} data-defined={String(c.defined)}>
     {PATHS[i].paths.map((d,j)=><path key={j} d={d} fill="none" stroke={COLOR[side(c.gates[j])]} strokeWidth={side(c.gates[j])==="none"?1.1:3.4} strokeOpacity={side(c.gates[j])==="none"?.4:.94} strokeLinecap="round"/>)}
    </g>)}
    {model.centers.map(c=>{const [x,y]=POS[c.name];return <g key={c.name} data-testid={"hd-center-"+c.name.replaceAll(" ","-")} data-state={c.state}>
     <circle cx={x} cy={y} r="26" fill="#101c32" stroke={c.name===center?"#ffe1a3":"#71849c"} strokeWidth={c.name===center?2:1}/>
     <path d={`M${x} ${y-20} L${x+20} ${y} L${x} ${y+20} L${x-20} ${y} Z`} fill={c.state==="defined"?"#c7a86d":"#1c2c43"} stroke="#c7b5d5" strokeDasharray={c.state==="completely open"?"2 3":undefined} fillOpacity={c.state==="defined"?.65:.7}/>
     <text x={x} y={y+3} fontSize="9" fill="#f4e7d0" textAnchor="middle">{c.name==="Solar Plexus"?"Solar":c.name}</text>
    </g>})}
   </svg>
  </div>
  <p className="sca-footnote">Gold: Personality · Rose: Design · Teal: both · Gray: inactive in selected layer. Center definition is always based on both layers.</p>
  <div className="sca-selector" role="group" aria-label="Inspect center">{model.centers.map(c=><button key={c.name} type="button" aria-pressed={center===c.name} onClick={()=>{setCenter(c.name);setGate(model.gates.find(g=>g.center===c.name)?.gate??1)}}>{c.name}<small>{c.state}</small></button>)}</div>
  <div className="sco-hd-gates" role="group" aria-label="Inspect gate">{model.gates.filter(g=>g.center===center).map(g=><button key={g.gate} type="button" aria-pressed={gate===g.gate} onClick={()=>setGate(g.gate)} style={{borderColor:COLOR[side(g.gate)]}}>Gate {g.gate}<small>{side(g.gate)==="none"?"Not active in layer":side(g.gate)}</small></button>)}</div>
  {chosen&&<article className="sca-inspector" aria-live="polite"><p className="sca-eyebrow">{chosen.center} · Gate {chosen.gate}</p><h3>{chosen.name}</h3><p>Traditional themes: {chosen.keywords.join(" · ")}</p>
   <p>{chosen.conscious||chosen.unconscious?"Activation present in supplied inventory.":"No activation in the supplied complete inventory."}</p>
   <ul>{model.activations.filter(a=>a.gate===gate&&(layer==="both"||layer===a.side)).map(a=><li key={a.side+a.body}>{a.side} · {a.body} · {a.gate}.{a.line}</li>)}</ul>
   <p>Connected gates: {model.channels.filter(c=>c.gates.includes(gate)).map(c=>c.gates.find(n=>n!==gate)).join(", ")}</p>
  </article>}
  <p className="sca-footnote">Traditional symbolic system. Schematic paths and shapes are interface geometry, not anatomical structures or independently verified new calculations.</p>
 </section>;
}
