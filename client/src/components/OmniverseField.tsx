import {memo,useId} from "react";

export type OmniversePalette = "identity" | "connection" | "cycle" | "evidence";
const PALETTES = {
  identity:["#8272ed","#4ac9da","#efbc83"],
  connection:["#5d92ec","#d06bac","#f2c880"],
  cycle:["#4bced0","#8674e8","#f7bf73"],
  evidence:["#8c75db","#51b4db","#f3d396"],
} as const;
// Fixed art, no astronomical claim, no personal-data seed or random render.
const STARS=Array.from({length:78},(_,i)=>({x:(i*137+53)%600,y:(i*83+31)%360,r:i%13===0?1.8:i%4===0?1.1:.55,opacity:.25+(i%7)*.10}));
const SPIRAL=Array.from({length:2},(_,arm)=>Array.from({length:81},(_,i)=>{
    const t=i/80,angle=arm*Math.PI+t*4.6,r=12+235*t;
    return (i?"L":"M")+(300+r*Math.cos(angle)).toFixed(2)+" "+(180+r*.51*Math.sin(angle)).toFixed(2);
  }).join(" "));
// Keep the fixed starfield and gradients out of selection-driven reconciliation.
const GalaxyLayers=memo(function GalaxyLayers({id,palette}:{id:string;palette:OmniversePalette}){
 const [a,b,c]=PALETTES[palette];
 return <>
    <defs>
      <radialGradient id={id+"a"}><stop stopColor={a} stopOpacity=".46"/><stop offset=".55" stopColor={a} stopOpacity=".13"/><stop offset="1" stopColor={a} stopOpacity="0"/></radialGradient>
      <radialGradient id={id+"b"}><stop stopColor={b} stopOpacity=".32"/><stop offset="1" stopColor={b} stopOpacity="0"/></radialGradient>
      <radialGradient id={id+"c"}><stop stopColor={c} stopOpacity=".65"/><stop offset=".25" stopColor={c} stopOpacity=".18"/><stop offset="1" stopColor={c} stopOpacity="0"/></radialGradient>
      <linearGradient id={id+"arc"} x1="0%" y1="0%" x2="100%" y2="100%"><stop stopColor={a} stopOpacity=".05"/><stop offset=".5" stopColor={b} stopOpacity=".8"/><stop offset="1" stopColor={c} stopOpacity=".05"/></linearGradient>
    </defs>
    <g className="sco-nebula">
      <ellipse cx="180" cy="112" rx="250" ry="150" fill={"url(#"+id+"a)"}/>
      <ellipse cx="430" cy="240" rx="260" ry="175" fill={"url(#"+id+"b)"}/>
      <ellipse cx="300" cy="180" rx="120" ry="83" fill={"url(#"+id+"c)"}/>
    </g>
    <g transform="rotate(-23 300 180)" fill="none">
      {SPIRAL.map((d,i)=><g key={i}><path d={d} stroke={a} strokeWidth="22" opacity=".045"/><path d={d} stroke={"url(#"+id+"arc)"} strokeWidth="1.1" opacity=".65"/></g>)}
      {[82,128,177,228].map((r,i)=><ellipse key={r} cx="300" cy="180" rx={r} ry={r*.51} stroke={i%2?c:b} strokeOpacity=".18" strokeWidth=".6" strokeDasharray={i%2?"2 7":undefined}/>)}
    </g>
    {STARS.map((s,i)=><g key={i} opacity={s.opacity}><circle cx={s.x} cy={s.y} r={s.r} fill={i%5===0?c:"#e8edff"}/>{i%13===0&&<path d={"M"+(s.x-4)+" "+s.y+"h8M"+s.x+" "+(s.y-4)+"v8"} stroke={c} strokeWidth=".5"/>}</g>)}
 </>;
});
/** Finite, decorative celestial layer. Does not rotate real chart geometry. */
export default function OmniverseField({palette="identity",pulseKey=""}:{palette?:OmniversePalette;pulseKey?:string}){
  const id=useId().replace(/[^A-Za-z0-9_-]/g,"");
  const [,b,c]=PALETTES[palette];
  return <svg className="sco-field" viewBox="0 0 600 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false" data-testid="omniverse-field">
    <GalaxyLayers id={id} palette={palette}/>
    <g key={pulseKey} className="sco-pulse" data-testid="omniverse-selection-pulse" fill="none"><ellipse cx="300" cy="180" rx="100" ry="55" stroke={c} strokeWidth="1.2"/><ellipse cx="300" cy="180" rx="115" ry="68" stroke={b} strokeWidth=".6"/></g>
  </svg>;
}
