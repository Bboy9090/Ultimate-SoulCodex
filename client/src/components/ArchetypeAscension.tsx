import { useState } from "react";
import { useActiveProfile } from "../hooks/useActiveProfile";
import { getSynthesisPlacement } from "../lib/placementVerification";
import { assess, animalFor, choices, items, paths, signs, stages, type Answer, type Answers, type Sign } from "@shared/archetype-ascension";

const actionClass = "sc-button-primary min-h-11 px-4 py-2";
export default function ArchetypeAscension() {
  const { profile } = useActiveProfile();
  const placement = getSynthesisPlacement(profile?.astrologyData?.placements?.sun ?? profile?.astrologyData?.sun);
  const profileSign = signs.find(s => s.toLowerCase() === placement?.sign.toLowerCase());
  // A change of active identity clears transient self-report data rather than transferring it.
  return <AscensionAssessment key={JSON.stringify([profile?.id, profileSign])} profileSign={profileSign} />;
}
function AscensionAssessment({profileSign}: {profileSign?: Sign}) {
  const [selected, setSelected] = useState<Sign | "">(profileSign ?? "");
  const [answers, setAnswers] = useState<Answers>({});
  const [step, setStep] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const result = submitted ? assess(answers) : null;
  const form = result ? animalFor(selected,result) : null;
  const current = items[step];
  const complete = items.every(q => Object.hasOwn(answers,q.id));
  const reset = () => { setAnswers({}); setStep(0); setSubmitted(false); };
  return (
    <section className="sc-panel sc-panel-gold mt-7 p-5 sm:p-8" aria-labelledby="ascension-title" data-testid="archetype-ascension">
      <h2 id="ascension-title" className="font-serif text-2xl text-[var(--sc-ivory)]">Archetype Ascension</h2>
      <p className="mt-3 text-sm leading-6 text-[var(--sc-stone)]">
        Your zodiac supplies a symbolic animal family. Your actual recent choices determine which expression, if any, this reflection suggests.
        This original Soul Codex assessment is not a psychological diagnosis, validated maturity measure, or prediction.
      </p>
      <p className="mt-2 text-sm leading-6 text-[var(--sc-stone)]">Think about the last 30 days, not your ideal self. If you had no safe opportunity or cannot judge, say so.
        Your answers stay in this open page; leaving or clearing it discards them.</p>
      <label htmlFor="ascension-sign" className="mt-5 block font-semibold">Symbolic zodiac family (optional)</label>
      <select id="ascension-sign" value={selected} onChange={e=>setSelected(e.target.value as Sign|"")} className="mt-2 min-h-12 w-full rounded-xl border border-white/20 bg-[var(--sc-ink)] px-3 text-[var(--sc-ivory)]">
        <option value="">Unknown / no animal label</option>
        {signs.map(s=><option key={s} value={s}>{s}</option>)}
      </select>
      <p className="mt-2 text-xs text-[var(--sc-stone)]">{profileSign && selected===profileSign ? "Matches the saved profile's evidence-admitted Sun placement." : "Self-selected symbolism only; no birth placement is inferred."}</p>
      {selected && <div className="mt-4 grid gap-2 sm:grid-cols-3" aria-label="Symbolic animal path">
        {paths[selected].map((f,i)=><div key={f[0]} className="rounded-xl border border-white/10 p-3">
          <p className="text-xs text-[var(--sc-gold)]">{stages[i]}</p><p className="font-serif text-lg">{f[0]}</p><p className="text-xs text-[var(--sc-stone)]">{f[1]}</p>
        </div>)}
      </div>}
      {!submitted ? <div className="mt-6">
        <p className="text-sm text-[var(--sc-stone)]" aria-live="polite">Question {step+1} of {items.length} · {Object.keys(answers).length} answered</p>
        <progress className="mt-2 w-full" max={items.length} value={Object.keys(answers).length} aria-label="Assessment completion" />
        <fieldset key={current.id} className="mt-5 min-w-0">
          <legend className="font-semibold leading-7">{current.context}: {current.prompt}</legend>
          <div className="mt-3 grid gap-2">
            {choices.map(([value,label])=><label key={String(value)} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-white/10 p-3 focus-within:ring-2 focus-within:ring-[var(--sc-gold)]">
              <input type="radio" name={current.id} checked={Object.hasOwn(answers,current.id)&&answers[current.id]===value} onChange={()=>setAnswers(prev=>({...prev,[current.id]:value as Answer}))} />
              <span className="text-sm">{label}</span>
            </label>)}
          </div>
        </fieldset>
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" className="sc-button-secondary min-h-11 px-4 disabled:opacity-50" disabled={step===0} onClick={()=>setStep(s=>s-1)}>Back</button>
          {step<items.length-1 ? <button type="button" className={actionClass+" disabled:opacity-50"} disabled={!Object.hasOwn(answers,current.id)} onClick={()=>setStep(s=>s+1)}>Next</button>
          : <button type="button" className={actionClass+" disabled:opacity-50"} disabled={!complete} onClick={()=>setSubmitted(true)}>Reveal current expression</button>}
        </div>
      </div> : result && <div className="mt-6 rounded-2xl border border-white/15 p-4 sm:p-6" data-testid="ascension-result">
        <p className="text-xs text-[var(--sc-gold)]">Self-reported reflection · last 30 days</p>
        <h3 className="mt-2 font-serif text-2xl font-semibold" role="status">{form ? form[0] : result.status==="stage" ? result.stage+" — animal not selected" : result.status==="mixed" ? "Mixed expression — no single stage" : "Not enough evidence"}</h3>
        {form && <><p className="mt-2 text-lg">{form[1]} · {result.stage}</p><p className="mt-3"><strong>Symbolic gift:</strong> {form[2]}</p><p className="mt-2"><strong>One practice:</strong> {form[3]}</p></>}
        <p className="mt-3 text-sm leading-6">{result.reason} {result.answered} of {items.length} items had usable responses.</p>
        <p className="mt-2 text-sm text-[var(--sc-stone)]">Protective coping is not a failure. Different circumstances can call for different responses. A new check-in can produce a different expression.</p>
        <details className="mt-5">
          <summary className="cursor-pointer font-semibold">Assessment evidence and scoring rule</summary>
          <p className="mt-3 text-sm">Seven equally weighted dimensions, each measured in three life contexts. Frequency is scored 0–3, with negatively worded items reversed. Unobserved opportunities are excluded. At least 18 answers, two per dimension and five per context are required. A dimension spread of 1.5 or context spread of 1.25 withholds a single stage. Embodiment requires an average of at least 2.5 and every dimension and context at least 2; Survival requires an average of at most 1 and every dimension and context at most 1.5. Other sufficiently consistent responses map to Awakening. These are provisional editorial rules, not calibrated cutoffs.</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {[...result.dimensions,...result.contexts].map(g=><li key={g.label} className="rounded-lg bg-white/[0.04] p-3 text-sm">{g.label}: {g.mean===null?"Unobserved":g.mean.toFixed(2)+" / 3"} ({g.answered} responses)</li>)}
          </ul>
          <p className="mt-3 text-xs text-[var(--sc-stone)]">Rule version: {result.version}. Scores summarize self-reported frequency, not spiritual worth or probability of correctness.</p>
        </details>
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" className={actionClass} onClick={()=>{setSubmitted(false);setStep(0);}}>Review answers</button>
          <button type="button" className="sc-button-secondary min-h-11 px-4" onClick={reset}>Clear and retake</button>
        </div>
      </div>}
    </section>
  );
}
