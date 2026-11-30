import React from "react";
import {buildGroupReadingCandidate,type GroupReadingScope} from "../lib/soulCircleGroupSynthesisCandidate";

// Unmounted candidate: host must supply only a fresh authenticated snapshot.
// Deliberately no saved state, exports, group broadcasts or offline fallback.
export function SoulCircleGroupReadingCandidate({accountScope,scope,snapshot}:{accountScope:string|null;scope:GroupReadingScope; snapshot:unknown}){
  if(!accountScope)return null;
  const reading=buildGroupReadingCandidate(snapshot,scope);
  if(!reading)return <p role="status">Group reading unavailable. Refresh your group.</p>;
  return <section aria-label="Private circle reflection" className="space-y-4 min-w-0">
    <h2 className="text-xl font-semibold">How your circle may connect</h2>
    <p>Private symbolic reflection based on information currently shared with you. It does not establish mutual sharing, predict behavior, or describe every member of the circle.</p>
    {reading.status==="insufficient"?<p role="status">Not enough shared information to compare two people on the same theme.</p>:<>
      <p>{reading.contributors} people contribute to the themes below. Different themes may use different people.</p>
      {reading.themes.map(t=><article key={t.dimension} className="space-y-2 break-words">
        <h3 className="font-semibold">{t.label}</h3>
        <p>{t.reflection}</p>
        <p><strong>Ask:</strong> {t.question}</p>
        <p><strong>Try:</strong> {t.practice}</p>
        <details><summary className="min-h-11">Shared information ({t.contributors} people)</summary>
          <ul>{t.evidence.map(e=><li key={e.value}>{e.value}: {e.count}</li>)}</ul>
          <p>Symbolic pattern: {t.pattern}. Not a measured compatibility score or an astronomical aspect.</p>
        </details>
      </article>)}
    </>}
  </section>;
}
