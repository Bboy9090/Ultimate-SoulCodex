import React,{useId} from "react";
import {Orbit, Sparkles, UsersRound, HeartHandshake, House, ChevronRight, ShieldCheck, Moon, Sun, Compass, MessageCircle, Heart, Flame, Hash} from "lucide-react";
const icons={sun:Sun,moon:Moon,rising:Compass,mercury:MessageCircle,venus:Heart,mars:Flame,lifePath:Hash} as const;
export function CircleGlyph({kind="friends"}:{kind?:"friends"|"partners"|"family"}){
 const Icon=kind==="family"?House:kind==="partners"?HeartHandshake:UsersRound;
 return <span className="scx-glyph" aria-hidden="true"><Icon size={22}/></span>;
}
/** Original vector ornament. Equal geometry is decorative, never a chart or relationship score. */
function CelestialInstrument({kind}:{kind:"friends"|"partners"|"family"}){
 const uid=useId().replace(/[^A-Za-z0-9_-]/g,""),g=(name:string)=>uid+"-"+name;
 const cx=180,cy=180;
 const polar=(angle:number,r:number)=>[cx+Math.cos(angle)*r,cy+Math.sin(angle)*r];
 const hue=kind==="partners"?"#d09bc5":kind==="family"?"#8bc6ba":"#9caee9";
 return <svg className="scx-orbit scx-instrument-art" viewBox="0 0 360 360" aria-hidden="true" focusable="false">
  <defs>
   <radialGradient id={g("halo")}><stop stopColor={hue} stopOpacity=".24"/><stop offset=".64" stopColor="#372c55" stopOpacity=".16"/><stop offset="1" stopColor="#111522" stopOpacity="0"/></radialGradient>
   <linearGradient id={g("metal")} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff2c6"/><stop offset=".32" stopColor="#b49761"/><stop offset=".62" stopColor="#483d48"/><stop offset="1" stopColor="#e3c58e"/></linearGradient>
   <linearGradient id={g("glass")} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#f4e2bd" stopOpacity=".9"/><stop offset=".37" stopColor={hue} stopOpacity=".65"/><stop offset="1" stopColor="#27243f" stopOpacity=".85"/></linearGradient>
  </defs>
  <circle cx={cx} cy={cy} r="179" fill={"url(#"+g("halo")+")"} stroke="none"/>
  {Array.from({length:48},(_,i)=>{const angle=i*Math.PI/24,p=polar(angle,i%4===0?151:157),q=polar(angle,163);return <line key={i} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke={i%4===0?"#e4c68f":"#a99ab3"} opacity={i%4===0?.88:.35} strokeWidth={i%4===0?1.25:.55}/>;})}
  {[167,148,132,108,77].map((radius,i)=><circle key={radius} cx={cx} cy={cy} r={radius} fill="none" stroke={"url(#"+g("metal")+")"} strokeWidth={i===0?1.6:.65} opacity={i===0?.95:.55}/>)}
  {[0,60,120].map(angle=><ellipse key={angle} cx={cx} cy={cy} rx="141" ry="52" transform={"rotate("+angle+" 180 180)"} fill="none" stroke={hue} strokeWidth=".8" opacity=".48"/>)}
  {Array.from({length:12},(_,i)=>{const p=polar(i*Math.PI/6-Math.PI/2,119);return <path key={i} d={"M"+p[0]+" "+(p[1]-4)+" l4 4 -4 4 -4 -4Z"} fill="none" stroke="#d9b980" strokeWidth=".75"/>;})}
  <g className="scx-orbit-stars">{[0,2.15,4.18].map((angle,i)=>{const p=polar(angle-Math.PI/2,132);return <g key={i}><circle cx={p[0]} cy={p[1]} r="9" fill="#111624" stroke="#e3c38e" strokeWidth=".8"/><circle cx={p[0]} cy={p[1]} r="3" fill={hue}/></g>;})}</g>
  <g stroke={"url(#"+g("metal")+")"} strokeWidth="1.3" strokeLinejoin="round">
   <path d="M180 105 234 145 224 209 180 253 136 209 126 145Z" fill="#101523"/>
   <path d="M180 105 180 180 126 145Z" fill={"url(#"+g("glass")+")"}/>
   <path d="M180 105 234 145 180 180Z" fill={hue} fillOpacity=".45"/>
   <path d="M126 145 180 180 136 209Z" fill={hue} fillOpacity=".22"/>
   <path d="M234 145 224 209 180 180Z" fill={"url(#"+g("glass")+")"}/>
   <path d="M136 209 180 180 180 253Z" fill={"url(#"+g("glass")+")"}/>
   <path d="M180 180 224 209 180 253Z" fill={hue} fillOpacity=".34"/>
   <path d="M180 137 211 180 180 223 149 180Z" fill="none" stroke="#f7dfac" strokeOpacity=".85"/>
  </g>
  <circle cx="180" cy="180" r="5" fill="#fff1c9" stroke="none"/>
 </svg>;
}
export function CircleHero({eyebrow,title,description,kind="friends"}:{eyebrow:string;title:string;description:string;kind?:"friends"|"partners"|"family"}){
 return <header className={"scx-hero scx-hero--"+kind}>
   <CelestialInstrument kind={kind}/>
   <div className="scx-hero-copy"><div className="scx-hero-mark"><CircleGlyph kind={kind}/><span>SOUL CODEX<span>CONNECTION ATLAS</span></span></div><p className="scx-kicker">{eyebrow}</p><h2>{title}</h2><p>{description}</p><div className="scx-hero-rule" aria-hidden="true"/></div>
 </header>;
}
/** Shared composition for pairwise and group comparison. Geometry is not an aspect diagram. */
export function CirclePairArt(){
 const id=useId().replace(/[^A-Za-z0-9_-]/g,"");
 return <svg viewBox="0 0 420 180" preserveAspectRatio="xMidYMid slice" className="scr-pair-art" aria-hidden="true" focusable="false">
  <defs><radialGradient id={id+"a"}><stop stopColor="#9bbce9" stopOpacity=".35"/><stop offset="1" stopColor="#192332" stopOpacity="0"/></radialGradient><radialGradient id={id+"b"}><stop stopColor="#d9a9b7" stopOpacity=".34"/><stop offset="1" stopColor="#2a202f" stopOpacity="0"/></radialGradient></defs>
  {[105,315].map((x,i)=><g key={x}><circle cx={x} cy="90" r="89" fill={"url(#"+id+(i?"b":"a")+")"}/><circle cx={x} cy="90" r="70" fill="none" stroke="#c6af7e" strokeOpacity=".65"/><circle cx={x} cy="90" r="62" fill="none" stroke="#e9d4a2" strokeDasharray="1 7" strokeOpacity=".55"/><circle cx={x} cy="90" r="50" fill="#111827" fillOpacity=".48" stroke={i?"#d3a9bd":"#a3bedf"} strokeOpacity=".7"/><path d={"M"+x+" 25 l37 65 -37 65 -37 -65Z"} fill="none" stroke={i?"#d3a9bd":"#a3bedf"} strokeOpacity=".43"/><ellipse cx={x} cy="90" rx="78" ry="25" transform={"rotate("+(i?24:-24)+" "+x+" 90)"} fill="none" stroke="#cfb383" strokeOpacity=".54"/></g>)}
  <path d="M176 90 Q210 60 244 90 Q210 120 176 90Z" fill="none" stroke="#cfb383" strokeWidth=".9"/>
 </svg>;
}
export function CirclePrivateNote({children}:{children:React.ReactNode}){return <p className="scx-private"><ShieldCheck size={17} aria-hidden="true"/><span>{children}</span></p>;}
export function CircleThemeIcon({dimension}:{dimension:keyof typeof icons}){const Icon=icons[dimension];return <span className="scx-theme-icon" aria-hidden="true"><Icon size={19}/></span>;}
export function CircleArrow(){return <ChevronRight size={18} aria-hidden="true" className="scx-arrow"/>;}
export function CircleLoading({children}:{children:React.ReactNode}){return <div className="scx-loading" role="status"><Orbit className="scx-load-icon" size={26} aria-hidden="true"/><span>{children}</span></div>;}
export function CirclePractice({children}:{children:React.ReactNode}){return <div className="scx-practice"><Sparkles size={18} aria-hidden="true"/><div><strong>Try this</strong><p>{children}</p></div></div>;}
