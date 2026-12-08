import React,{useState} from "react";
import OmniverseField from "./OmniverseField";
import {CirclePairArt} from "./SoulCircleVisualCandidate";
import {Moon,MessageCircle,Heart,Sparkles,ShieldCheck} from "lucide-react";
import AureonAvatar from "./AureonAvatar";
import {circleRelationshipStory,type ChartPlacementMatch,type CircleRelationshipMode} from "../lib/friendChartCompatibility";

const signColors:Record<string,string>={Aries:"#f3a78c",Taurus:"#a6d6ae",Gemini:"#e3d6a3",Cancer:"#91cde8",Leo:"#f0c67a",Virgo:"#b7d8b4",Libra:"#e6b6d3",Scorpio:"#bb9be3",Sagittarius:"#e8ac8a",Capricorn:"#bac9dd",Aquarius:"#9ddce1",Pisces:"#b5b9f2"};
const labels:Record<string,{name:string;Icon:typeof Moon}>={moon:{name:"Emotional rhythm",Icon:Moon},mercury:{name:"Communication",Icon:MessageCircle},venus:{name:"Care and appreciation",Icon:Heart},jupiter:{name:"Growth and encouragement",Icon:Sparkles}};
/** Only the same access-tier admitted matches as the existing story. */
export function RelationshipLens({matches,mode}:{matches:readonly ChartPlacementMatch[];mode:CircleRelationshipMode}){
 const [key,setKey]=useState<string|null>(null);
 const available=matches.filter(m=>Object.hasOwn(labels,m.key)&&matches.filter(x=>x.key===m.key).length===1);
 const active=available.find(m=>m.key===key)??available[0];
 const story=active?circleRelationshipStory([active],mode):null;
 if(!story||!active)return null;
 const info=labels[active.key],Icon=info.Icon;
 return <section className="scr-lens" aria-label="Explore your connection" data-testid="circle-relationship-lens">
  <header className="scr-lens-header"><p className="sca-eyebrow">Connection observatory</p><h3>Two perspectives. One conversation.</h3><p>Explore a supported theme individually. These are symbolic prompts, not knowledge of what either person thinks.</p></header>
  <div className="scr-lens-tabs" role="group" aria-label="Connection themes">{available.map(m=>{const item=labels[m.key];return <button type="button" key={m.key} aria-pressed={active.key===m.key} onClick={()=>setKey(m.key)}><item.Icon size={18} aria-hidden="true"/>{item.name}</button>})}</div>
  <div className="scr-pair sco-pair-stage" role="group" aria-label="Selected shared placement">
   <OmniverseField palette="connection" pulseKey={active.key+":"+mode}/>
   <CirclePairArt/>
   <svg key={active.key+":"+mode} className="sco-fusion-art" viewBox="0 0 420 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><g fill="none" stroke={signColors[active.yours.sign]??"#a8b6d0"} className="sco-fusion-left"><circle cx="100" cy="90" r="62" strokeOpacity=".6"/><ellipse cx="100" cy="90" rx="69" ry="31" transform="rotate(-25 100 90)" strokeOpacity=".75"/></g><g fill="none" stroke={signColors[active.theirs.sign]??"#a8b6d0"} className="sco-fusion-right"><circle cx="320" cy="90" r="62" strokeOpacity=".6"/><ellipse cx="320" cy="90" rx="69" ry="31" transform="rotate(25 320 90)" strokeOpacity=".75"/></g><path className="sco-fusion-bridge" d="M162 90 Q210 54 258 90 Q210 126 162 90Z" fill="none" stroke="#f1d69a" strokeWidth="1.5"/></svg>
   <div className="scr-pair-values" role="status" aria-live="polite" aria-atomic="true" aria-label={`${info.name} comparison: your ${active.yours.sign}, their ${active.theirs.sign}`}><div><span>You</span><strong>{active.yours.sign}</strong></div><span className="scr-theme-glyph"><Icon size={22} aria-hidden="true"/></span><div><span>Them</span><strong>{active.theirs.sign}</strong></div></div>
   <p className="sca-footnote">{story.basis[0].label} · shared sign comparison, not an aspect diagram.</p>
  </div>
  <div className="scr-aureon"><AureonAvatar state="comparing" compact/><div aria-live="polite"><p className="sca-eyebrow">Aureon / {info.name}</p><p>{story.connection}</p></div></div>
  <div className="scr-lens-grid"><article><h4>Where to pay attention</h4><p>{story.friction}</p></article><article><h4>One thing to try</h4><p>{story.action}</p></article></div>
  <details className="mt-3 rounded-xl border border-[var(--sc-line)] p-3" data-testid="circle-lens-counterexample">
   <summary className="min-h-11 cursor-pointer font-semibold">When this reading may not fit</summary>
   <p className="mt-2 text-sm leading-6">{active.yours.sign===active.theirs.sign ? "If your actual needs and responses differ, shared symbolism is not a reason to expect agreement." : "If your different approaches already work well together, do not turn the symbolic contrast into a problem."} Use real interactions to keep, revise, or discard this interpretation.</p>
   <p className="mt-2 text-xs leading-5 text-[var(--sc-stone)]">Basis: {story.basis[0].label} · your {active.yours.sign} and their {active.theirs.sign}. No assumptions about private feelings or future outcomes.</p>
  </details>
  <p className="scr-lens-note"><ShieldCheck size={16} aria-hidden="true"/> Only your admitted comparison inputs. No compatibility percentage or inferred relationship status.</p>
 </section>;
}
