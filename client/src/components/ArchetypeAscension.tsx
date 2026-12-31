import { useRef, useState } from "react";
import { useActiveProfile } from "../hooks/useActiveProfile";
import { getSynthesisPlacement, reconciledPlacementRecord } from "../lib/placementVerification";
import { assess, animalFor, animalForStage, choices, items, paths, signs, stages, type Answer, type Answers, type Sign } from "@shared/archetype-ascension";

import { MAX_HISTORY, MAX_HISTORY_BYTES, snapshot, parseHistory, serializeHistory, nextCheckIn, type CheckIn } from "@shared/archetype-ascension-history";

const actionClass = "sc-button-primary min-h-11 px-4 py-2";

// Browser-owned local file read; no URL, network, persistence or generated data.
// This is distinct from Blob.text(), which failed in the hosted offline WebKit test.
function readHistoryFileText(file:File):Promise<string>{
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>typeof reader.result==="string"?resolve(reader.result):reject(Error("History file is not readable as text."));
    reader.onerror=()=>reject(reader.error??Error("History file read failed."));
    reader.onabort=()=>reject(Error("History file read cancelled."));
    reader.readAsText(file,"UTF-8");
  });
}
export default function ArchetypeAscension() {
  const { profile, isHydrated } = useActiveProfile();
  // Use the same governed placement reconciliation as the current Diamond synthesis.
  const placement = getSynthesisPlacement(reconciledPlacementRecord(profile?.astrologyData ?? {}, "sun"));
  const profileSign = signs.find(s => s.toLowerCase() === placement?.sign.toLowerCase());
  // Do not mount interactive answers against a transient, pre-hydration profile.
  if (!isHydrated) return <p className="mt-7 text-sm" role="status">Opening private reflection…</p>;
  // A change of active identity clears transient self-report data rather than transferring it.
  return <AscensionAssessment key={JSON.stringify([profile?.id, profileSign])} profileSign={profileSign} />;
}
function AscensionAssessment({profileSign}: {profileSign?: Sign}) {
  const [selected, setSelected] = useState<Sign | "">(profileSign ?? "");
  const [answers, setAnswers] = useState<Answers>({});
  const [step, setStep] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [history, setHistory] = useState<CheckIn[]>([]);
  const [saved, setSaved] = useState(false);
  const [historyMessage, setHistoryMessage] = useState("");
  const [importConsent, setImportConsent] = useState(false);
  const importing = useRef(false);
  const [importPending,setImportPending] = useState(false);
  const [pasteMode,setPasteMode] = useState(false);
  const pasteInput=useRef<HTMLTextAreaElement>(null);
  const result = submitted ? assess(answers) : null;
  const form = result ? animalFor(selected,result) : null;
  const current = items[step];
  const complete = items.every(q => Object.hasOwn(answers,q.id));
  const reset = () => { setAnswers({}); setStep(0); setSubmitted(false); setSaved(false); };
  const save = () => {
    if(!result || saved || importing.current || history.length>=MAX_HISTORY) return;
    try {
      const entry=snapshot(result,selected,new Date());
      const updated=[...history,entry];
      serializeHistory(updated,new Date());
      setHistory(updated); setSaved(true);
      setHistoryMessage("Check-in added to this open page. Export to keep it after leaving.");
    } catch(e) { setHistoryMessage(e instanceof Error?e.message:"Unable to save check-in."); }
  };
  const exportFile = () => {
    try {
      const blob=new Blob([serializeHistory(history,new Date())],{type:"application/json"});
      const url=URL.createObjectURL(blob);
      const link=document.createElement("a");
      link.href=url; link.download="soul-codex-private-ascension-history.json"; link.click();
      window.setTimeout(()=>URL.revokeObjectURL(url),1000);
      setHistoryMessage("Export requested. Keep the unencrypted file private.");
    } catch(e) { setHistoryMessage(e instanceof Error?e.message:"Export failed."); }
  };
  const importFile=async(file:File|undefined,input:HTMLInputElement)=>{
    if(!file||!importConsent||history.length||importing.current) return;
    importing.current=true; setImportPending(true);
    try {
      if(file.size>MAX_HISTORY_BYTES) throw Error("History file too large.");
      // Keep the selected, native file input enabled and unchanged while its
      // asynchronous local read is in flight. WebKit previously reported an
      // I/O error when consent was consumed (and the input disabled) mid-read.
      const text=await readHistoryFileText(file);
      const entries=parseHistory(text,new Date());
      setHistory(entries);
      setHistoryMessage("Imported self-reported history. This app cannot authenticate edited files.");
    } catch(e) { setHistoryMessage(e instanceof Error?e.message:"Import failed."); }
    finally {
      // One selected file consumes one consent, for both valid and invalid data.
      // No second read or input reset is allowed while the first read is pending.
      input.value="";
      setImportConsent(false); importing.current=false; setImportPending(false);
    }
  };
  const importPaste=()=>{
    const input=pasteInput.current;
    if(!input||!importConsent||history.length||importing.current) return;
    importing.current=true; setImportPending(true);
    try {
      if(input.value.length>MAX_HISTORY_BYTES) throw Error("History file too large.");
      setHistory(parseHistory(input.value,new Date()));
      setHistoryMessage("Imported self-reported history. This app cannot authenticate edited files.");
    } catch(e) { setHistoryMessage(e instanceof Error?e.message:"Import failed."); }
    finally { input.value=""; setImportConsent(false); importing.current=false; setImportPending(false); }
  };
  return (
    <section className="sc-panel sc-panel-gold mt-7 p-5 sm:p-8" aria-labelledby="ascension-title" data-testid="archetype-ascension">
      <h2 id="ascension-title" className="font-serif text-2xl text-[var(--sc-ivory)]">Archetype Ascension</h2>
      <p className="mt-3 text-sm leading-6 text-[var(--sc-stone)]">
        Your zodiac supplies a symbolic animal family. Your reported recent choices determine which expression, if any, this reflection suggests.
        This original Soul Codex assessment is not a psychological diagnosis, validated maturity measure, or prediction.
      </p>
      <p className="mt-2 text-sm leading-6 text-[var(--sc-stone)]">Think about the last 30 days, not your ideal self. If you had no safe opportunity or cannot judge, say so.
        Your raw answers stay in this open page; leaving or clearing it discards them. Saving a check-in is optional and stores only a minimal result in page memory until you choose to export.</p>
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
        <h3 className="mt-2 font-serif text-2xl font-semibold" aria-live="polite">{form ? form[0] : result.status==="stage" ? result.stage+" — animal not selected" : result.status==="mixed" ? "Mixed expression — no single stage" : "Not enough evidence"}</h3>
        {form && <><p className="mt-2 text-lg">{form[1]} · {result.stage}</p><p className="mt-3"><strong>Symbolic gift:</strong> {form[2]}</p><p className="mt-2"><strong>One practice:</strong> {form[3]}</p></>}
        <p className="mt-3 text-sm leading-6">{result.reason} {result.answered} of {items.length} items had usable responses.</p>
        <p className="mt-2 text-sm text-[var(--sc-stone)]">Protective coping is not a failure. Different circumstances can call for different responses. A new check-in can produce a different expression.</p>
        <h4 className="mt-5 font-semibold">Expressions by life area</h4>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {result.contexts.map(c=><div key={c.label} className="rounded-lg border border-white/10 p-3">
            <p className="font-semibold text-sm">{c.label === "Responsibilities" ? "Professional / responsibilities" : c.label}</p>
            <p className="text-sm">{c.stage ? [animalForStage(selected,c.stage)?.[0],c.stage].filter(Boolean).join(" · ") : "Mixed or insufficient responses — no stage"}</p>
            <p className="text-xs text-[var(--sc-stone)]">{c.answered} of 7 observed opportunities</p>
          </div>)}
        </div>
        <details className="mt-5">
          <summary className="cursor-pointer font-semibold">Assessment evidence and scoring rule</summary>
          <p className="mt-3 text-sm">Seven equally weighted dimensions, each measured in four life contexts. Frequency is scored 0–3, with negatively worded items reversed. Unobserved opportunities are excluded. At least 24 answers, three per dimension and six per context are required. A context requires six usable items; a difference of two or more between its scores withholds that context stage. Context Embodiment requires a mean of at least 2.5 and all items at least 2; context Survival requires a mean and all items at most 1. Other sufficiently consistent context scores map to Awakening. Any withheld context also withholds the overall stage. A dimension spread of 1.5 or context spread of 1.25 withholds a single stage. Embodiment requires an average of at least 2.5 and every dimension and context at least 2; Survival requires an average of at most 1 and every dimension and context at most 1.5. Other sufficiently consistent responses map to Awakening. These are provisional editorial rules, not calibrated cutoffs.</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {[...result.dimensions,...result.contexts].map(g=><li key={g.label} className="rounded-lg bg-white/[0.04] p-3 text-sm">{g.label}: {g.mean===null?"Unobserved":g.mean.toFixed(2)+" / 3"} ({g.answered} responses)</li>)}
          </ul>
          <p className="mt-3 text-xs text-[var(--sc-stone)]">Rule version: {result.version}. Scores summarize self-reported frequency, not spiritual worth or probability of correctness.</p>
        </details>
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" className={actionClass+" disabled:opacity-50"} disabled={saved||importPending||history.length>=MAX_HISTORY} onClick={save}>{saved?"Check-in added":"Add this check-in to private timeline"}</button>
          <button type="button" className={actionClass} onClick={()=>{setSubmitted(false);setStep(0);}}>Review answers</button>
          <button type="button" className="sc-button-secondary min-h-11 px-4" onClick={reset}>Clear and retake</button>
        </div>
      </div>}
      <section className="mt-7 rounded-2xl border border-white/15 p-4" aria-labelledby="ascension-history-title">
        <h3 id="ascension-history-title" className="font-serif text-xl">Private evolution timeline</h3>
        <p className="mt-2 text-sm text-[var(--sc-stone)]">Nothing is saved automatically or sent to Soul Codex. An optional JSON export contains date, symbolic family, rule version and stage summaries, not raw answers or profile identifiers. Files are unencrypted; keep them private. Import your own file to restore it; file contents are not authenticated. Clear removes this page’s timeline only; delete downloaded copies yourself.</p>
        {history.length ? <>
          <ol className="mt-4 grid gap-3">
            {history.map((entry,i)=><li key={entry.assessedAt} className="rounded-lg border border-white/10 p-3">
              <p className="text-sm font-semibold"><time dateTime={entry.assessedAt}>{new Date(entry.assessedAt).toLocaleDateString()}</time> · {entry.stage ?? (entry.status==="mixed"?"Mixed expression":"Insufficient evidence")}</p>
              <p className="text-sm">{animalForStage(entry.sign,entry.stage)?.[0] ?? "No overall animal"}</p>
              <ul className="mt-2 text-xs text-[var(--sc-stone)]">{entry.contexts.map(c=><li key={c.label}>{c.label}: {c.stage??"Withheld"}</li>)}</ul>
              {i>0&&<p className="mt-2 text-xs">Previous recorded pattern: {history[i-1].stage??history[i-1].status}. Changes are self-reported, not proof of improvement or regression.</p>}
            </li>)}
          </ol>
          <p className="mt-3 text-sm">Suggested next voluntary check-in: {new Date(nextCheckIn(history[history.length-1])).toLocaleDateString()} (30 days after the last recorded check-in).</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={actionClass} onClick={exportFile}>Export private timeline</button>
            <button type="button" className="sc-button-secondary min-h-11 px-4" onClick={()=>{setHistory([]);setSaved(false);setImportConsent(false);setHistoryMessage("Timeline cleared from this page.");}}>Clear timeline</button>
          </div>
        </> : <div className="mt-4">
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={importConsent} disabled={importPending} onChange={e=>setImportConsent(e.target.checked)}/> I confirm this private history file is mine and want to load it into this page.</label>
          <button type="button" className="sc-button-secondary mt-3 min-h-11 px-4" disabled={importPending} onClick={()=>{setPasteMode(v=>!v);setImportConsent(false);setHistoryMessage("");}}>{pasteMode?"Use a file instead":"Paste JSON instead"}</button>
          {pasteMode ? <div className="mt-2">
            <p className="text-xs text-[var(--sc-stone)]">Open your own exported file and paste its full JSON here. This app does not read your clipboard automatically.</p>
            <label className="mt-2 block text-sm" htmlFor="ascension-history-paste">Paste private timeline JSON</label>
            <textarea id="ascension-history-paste" ref={pasteInput} rows={4} disabled={!importConsent||importPending} className="mt-2 block w-full max-w-full rounded-lg border border-white/20 bg-[var(--sc-ink)] p-2 text-sm" spellCheck={false}/>
            <button type="button" className={actionClass+" mt-2 disabled:opacity-50"} disabled={!importConsent||importPending} onClick={importPaste}>Import pasted history</button>
          </div> : <>
            <label className="mt-2 block text-sm" htmlFor="ascension-history-file">Import timeline JSON</label>
            <input id="ascension-history-file" type="file" accept=".json,application/json" disabled={!importConsent} aria-disabled={!importConsent||importPending} tabIndex={importPending?-1:0} className="mt-2 block w-full max-w-full text-sm" onClick={e=>{if(importing.current)e.preventDefault();}} onKeyDown={e=>{if(importing.current&&(e.key==="Enter"||e.key===" "))e.preventDefault();}} onChange={e=>{if(importing.current)return;const input=e.currentTarget;void importFile(input.files?.[0],input);}}/>
          </>}
        </div>}
        <p className="mt-2 text-sm" role="status">{historyMessage}</p>
      </section>
    </section>
  );
}
