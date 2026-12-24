import {useState} from "react";
import type {calculateBaziCandidate,calculateBaziSolarClockCandidate} from "../../../packages/astrology/bazi-calendar-candidate";
import {ElementalMaterial} from "./ElementalMaterial";
import OmniverseField from "./OmniverseField";

type Candidate=ReturnType<typeof calculateBaziCandidate>|ReturnType<typeof calculateBaziSolarClockCandidate>;
const KEYS=["year","month","day","hour"] as const;
type PillarKey=typeof KEYS[number];
const ELEMENTS=["Wood","Fire","Earth","Metal","Water"] as const;
const TITLES={year:"Year",month:"Month",day:"Day",hour:"Hour"} as const;
const DESCRIPTIONS={year:"Solar year; changes at Li Chun under this candidate convention.",month:"Solar month; changes at the twelve jie solar terms.",day:"Sexagenary day; uses the explicitly selected rollover.",hour:"Two-hour branch and stem derived from the selected clock and day."} as const;

/** Candidate-only presentation. No fetching, profile persistence or trust upgrade.
 * The calculation caller must supply the actual candidate result. */
export default function FourPillarsObservatory({result}:{result:Candidate}){
 const [selected,setSelected]=useState<PillarKey>("day");
 const active=result[selected];
 const counts=result.visibleElementCounts;
 return <section className="sco-pillars" aria-label="Four Pillars candidate observatory" data-testid="four-pillars-observatory">
  <header><p className="sca-eyebrow">Four Pillars · calculation candidate</p><h2>Elemental architecture</h2><p>Unqualified reference result. Not a personal identity or strength assessment.</p></header>
  <div className="sco-pillars-scene sco-stage">
   <OmniverseField palette="cycle" pulseKey={selected+":"+result.input.birthInstantUtc+":"+result.input.clock+":"+result.input.dayBoundary}/>
   <div className="sco-pillars-grid" role="group" aria-label="Inspect pillar">
    {KEYS.map(key=>{const p=result[key];return <button key={key} type="button" data-testid={"pillar-"+key} aria-pressed={selected===key} onClick={()=>setSelected(key)}>
     <span className="sco-pillar-label">{TITLES[key]}</span>
     {p?<><svg viewBox="0 0 100 100" aria-hidden="true"><ElementalMaterial element={p.stemElement} x={50} y={50} size={90}/><text x="50" y="58" textAnchor="middle" fontSize="28" stroke="#152037" strokeWidth="3" paintOrder="stroke" fill="#fff4dc">{p.characters[0]}</text></svg><strong>{p.characters}</strong><span>{p.stem}–{p.branch}</span><small>{p.polarity} {p.stemElement}</small><small>{p.animal} · {p.branchElement}</small></>:<><span className="sco-pillar-missing">—</span><strong>Unresolved</strong><small>Boundary guard</small></>}
    </button>})}
   </div>
  </div>
  <div className="sco-pillar-inspector" aria-live="polite">
   <p className="sca-eyebrow">{TITLES[selected]} pillar</p>
   <h3>{active?active.characters+" · "+active.stem+"–"+active.branch:"Unresolved"}</h3>
   <p>{DESCRIPTIONS[selected]}</p>
   {active?<p>Heavenly stem: {active.polarity} {active.stemElement}. Earthly branch: {active.animal}, {active.branchElement}.</p>:<p>The candidate withheld this pillar near a calculation boundary. No substitute assigned.</p>}
  </div>
  <div className="sco-pillar-evidence">
   <article><p className="sca-eyebrow">Day Master</p><h3 data-testid="pillar-day-master">{result.dayMaster?result.dayMaster.stem+" · "+result.dayMaster.polarity+" "+result.dayMaster.element:"Unresolved"}</h3></article>
   <article><p className="sca-eyebrow">Visible element inventory</p>
    {counts?<div data-testid="pillar-element-counts">{ELEMENTS.map(e=><div className="sco-element-count" key={e}><span>{e}</span><span className="sco-element-track" aria-hidden="true"><span style={{width:((counts[e]??0)/8*100)+"%"}}/></span><strong>{counts[e]??0}</strong></div>)}<p>Eight visible stem/branch entries; not hidden stems, weighting or elemental strength.</p></div>:<p data-testid="pillar-counts-unresolved">Withheld until all four pillars resolve.</p>}
   </article>
  </div>
  <details className="sco-pillar-inspector"><summary>Calculation conventions and limitations</summary>
   <dl><dt>Policy</dt><dd>{result.policyId}</dd><dt>UTC instant</dt><dd>{result.input.birthInstantUtc}</dd><dt>Time zone</dt><dd>{result.input.timezone}</dd><dt>Clock</dt><dd>{result.input.clock}</dd><dt>Day boundary</dt><dd>{result.input.dayBoundary}</dd><dt>Civil date</dt><dd>{result.civilDate}</dd><dt>Pillar day date</dt><dd>{result.dayDate??"Unresolved"}</dd><dt>Solar longitude</dt><dd>{result.solarLongitude.toFixed(6)}°</dd></dl>
   {"apparentLocalDateTime" in result&&<p>Apparent local time: {result.apparentLocalDateTime} · equation of time {result.equationOfTimeSeconds.toFixed(1)} s.</p>}
   <ul>{result.limitations.map(text=><li key={text}>{text}</li>)}</ul>
  </details>
 </section>;
}
