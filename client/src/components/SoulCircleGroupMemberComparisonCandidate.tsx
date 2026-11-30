import React,{useState} from "react";
import {Moon,MessageCircle,Heart,Sparkles,Hash,ShieldCheck} from "lucide-react";
import {CirclePairArt} from "./SoulCircleVisualCandidate";
import type {buildGroupMemberComparison} from "../lib/soulCircleGroupMemberComparisonCandidate";
type Reading=NonNullable<ReturnType<typeof buildGroupMemberComparison>>;
const icons:Record<string,typeof Moon>={moon:Moon,mercury:MessageCircle,venus:Heart,jupiter:Sparkles,lifePath:Hash};
export function SoulCircleGroupMemberComparisonCandidate({reading}:{reading:Reading}){
 const [selected,setSelected]=useState<string|null>(null);
 const active=reading.themes.find(t=>t.key===selected)??reading.themes[0];
 if(!active)return <p role="status">No matching verified or calculated inputs for this connection yet.</p>;
 const Icon=icons[active.key]??Sparkles;
 return <section className="scr-lens" aria-label="You and this circle member" data-testid="group-member-comparison">
  <header className="scr-lens-header"><p className="sca-eyebrow">Private connection observatory</p><h3>You &amp; this member</h3><p>Explore one shared theme from {reading.inputSource==="account"?"your account-owned profile":"your local profile"} and the information this member chose to share with you.</p></header>
  <div className="scr-lens-tabs" role="group" aria-label="Member comparison themes">{reading.themes.map(t=><button key={t.key} type="button" aria-pressed={active.key===t.key} onClick={()=>setSelected(t.key)}>{t.label}</button>)}</div>
  <div className="scr-pair" role="group" aria-label="Compared values"><CirclePairArt/><div className="scr-pair-values"><div><span>You</span><strong>{active.yours}</strong></div><span className="scr-theme-glyph"><Icon size={22} aria-hidden="true"/></span><div><span>Them</span><strong>{active.theirs}</strong></div></div><p className="sca-footnote">{active.label} · symbolic comparison</p></div>
  <div className="scr-editorial" aria-live="polite"><article className="scr-editorial-lead"><p className="sca-eyebrow">01 / The connection</p><h4>How you may connect</h4><p>{active.connection}</p></article><article><p className="sca-eyebrow">02 / The tension</p><h4>Where to pay attention</h4><p>{active.friction}</p></article><article className="scr-editorial-action"><p className="sca-eyebrow">03 / The practice</p><h4>One thing to try</h4><p>{active.action}</p></article></div>
  {reading.hasMore&&<p>Free shows one supported comparison theme. Plus opens the other supported themes.</p>}
  <p className="scr-lens-note"><ShieldCheck size={16} aria-hidden="true"/> {reading.inputSource==="account"?"Comparison uses the account-owned projection; raw birth data is not returned here.":"Comparison uses the supplied local profile."} This is not reciprocal consent, a compatibility score, a psychological assessment or a prediction.</p>
 </section>;
}
