import React,{useState} from "react";
import {buildGroupReadingCandidate,type GroupReadingScope} from "../lib/soulCircleGroupSynthesisCandidate";
import {CircleThemeIcon,CirclePractice,CirclePrivateNote} from "./SoulCircleVisualCandidate";

export function SoulCircleGroupReadingCandidate({accountScope,scope,snapshot}:{accountScope:string|null;scope:GroupReadingScope; snapshot:unknown}){
  const [focus,setFocus]=useState<string>("all");
  if(!accountScope)return null;
  const reading=buildGroupReadingCandidate(snapshot,scope);
  if(!reading)return <p role="status">Group reading unavailable. Refresh your group.</p>;
  const selected=reading.themes.some(t=>t.dimension===focus)?focus:"all";
  return <section aria-label="Private circle reflection" className="scx-stack scx-reveal">
    <header className="scx-panel scx-member-heading"><p className="scx-kicker">The collective</p><h2>How your circle may connect</h2><p>Explore the common ground, contrasting perspectives and ways to grow.</p></header>
    <CirclePrivateNote>Private symbolic reflection based on information currently shared with you. It does not establish mutual sharing, predict behavior, or describe every member of the circle.</CirclePrivateNote>
    {reading.status==="insufficient"?<p role="status">Not enough shared information to compare two people on the same theme.</p>:<>
      <div className="scx-stats"><div><strong>{reading.contributors}</strong><span>People contributing</span></div><div><strong>{reading.themes.length}</strong><span>Shared themes</span></div></div>
      <p className="scx-muted">Different themes may use different people.</p>
      <div className="scx-filter" role="group" aria-label="Focus relationship theme">
        <button type="button" aria-pressed={selected==="all"} onClick={()=>setFocus("all")}>All themes</button>
        {reading.themes.map(t=><button type="button" key={t.dimension} aria-pressed={selected===t.dimension} onClick={()=>setFocus(t.dimension)}>{t.label}</button>)}
      </div>
      {reading.themes.filter(t=>selected==="all"||t.dimension===selected).map(t=><article key={t.dimension} className="scx-panel scx-reveal">
        <div className="scx-theme-title"><CircleThemeIcon dimension={t.dimension}/><h3>{t.label}</h3><span className="scx-count">{t.contributors} people</span></div>
        <p>{t.reflection}</p><p><strong>Ask:</strong> {t.question}</p>
        <CirclePractice>{t.practice}</CirclePractice>
        <details className="scx-evidence"><summary>Shared information ({t.contributors} people)</summary>
          <ul className="scx-evidence-list">{t.evidence.map(e=><li key={e.value}><span>{e.value}</span><meter min={0} max={t.contributors} value={e.count} aria-label={e.value+" contributors"}/><strong>{e.count}</strong></li>)}</ul>
          <p>Symbolic pattern: {t.pattern}. Not a measured compatibility score or an astronomical aspect.</p>
        </details>
      </article>)}
    </>}
  </section>;
}
