import React,{useState} from "react";
import {CirclePairArt} from "./SoulCircleVisualCandidate";
import {Moon,MessageCircle,Heart,Sparkles,ShieldCheck} from "lucide-react";
import AureonAvatar from "./AureonAvatar";
import {circleRelationshipStory,type ChartPlacementMatch,type CircleRelationshipMode} from "../lib/friendChartCompatibility";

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
  <div className="scr-pair" role="group" aria-label="Selected shared placement">
   <CirclePairArt/>
   <div className="scr-pair-values"><div><span>You</span><strong>{active.yours.sign}</strong></div><span className="scr-theme-glyph"><Icon size={22} aria-hidden="true"/></span><div><span>Them</span><strong>{active.theirs.sign}</strong></div></div>
   <p className="sca-footnote">{story.basis[0].label} · shared sign comparison, not an aspect diagram.</p>
  </div>
  <div className="scr-aureon"><AureonAvatar state="comparing" compact/><div aria-live="polite"><p className="sca-eyebrow">Aureon / {info.name}</p><p>{story.connection}</p></div></div>
  <div className="scr-lens-grid"><article><h4>Where to pay attention</h4><p>{story.friction}</p></article><article><h4>One thing to try</h4><p>{story.action}</p></article></div>
  <p className="scr-lens-note"><ShieldCheck size={16} aria-hidden="true"/> Only your admitted comparison inputs. No compatibility percentage or inferred relationship status.</p>
 </section>;
}
