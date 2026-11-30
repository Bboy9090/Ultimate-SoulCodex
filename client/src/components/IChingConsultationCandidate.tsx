import { useState, type FormEvent } from "react";
import { interpretCastCandidate, type hexagramByNumber } from "../../../packages/astrology/iching-consultation-candidate";

type Hexagram = ReturnType<typeof hexagramByNumber>;
type Consultation = ReturnType<typeof interpretCastCandidate>;
const blank = () => Array<string>(6).fill("");
const values = [
  ["6", "6 — changing yin"],
  ["7", "7 — steady yang"],
  ["8", "8 — steady yin"],
  ["9", "9 — changing yang"],
];

function Figure({ figure, label }: { figure: Hexagram; label: string }) {
  return <section aria-label={label} className="sc-panel p-4" style={{ minWidth: 0, overflowWrap: "anywhere" }}>
    <h2>{label}: Hexagram {figure.number} <span lang="zh-Hant">{figure.chinese}</span></h2>
    <div aria-label="Six lines, top to bottom" style={{ display: "grid", gap: 5, maxWidth: 180, marginBlock: 12 }}>
      {[5,4,3,2,1,0].map(i => <div key={i} aria-label={`Line ${i+1}: ${figure.mask & (1<<i) ? "yang" : "yin"}`} style={{display:"flex",gap:16}}>
        {figure.mask & (1<<i) ? <span style={{ height: 8, background:"currentColor", flex:1 }} /> : <><span style={{height:8,background:"currentColor",flex:1}}/><span style={{height:8,background:"currentColor",flex:1}}/></>}
      </div>)}
    </div>
    <p>Upper: {figure.upper} · Lower: {figure.lower}</p>
    <p><strong>Original Soul Codex reflection:</strong> {figure.reflection}</p>
  </section>;
}

/** Isolated candidate. Do not mount in production routes before separate approval. */
export default function IChingConsultationCandidate() {
  const [lines,setLines] = useState<string[]>(blank);
  const [result,setResult] = useState<Consultation|null>(null);
  const [error,setError] = useState("");
  const complete=lines.every(value=>values.some(([key])=>key===value));
  function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    setResult(null);
    if(!complete){setError("Enter all six line values.");return;}
    try{setResult(interpretCastCandidate(lines.map(Number)));setError("");}
    catch{setError("The consultation could not be calculated. Check all six values.");}
  }
  function reset(){setLines(blank());setResult(null);setError("");}
  return <main aria-labelledby="iching-candidate-title" style={{maxWidth:680,margin:"0 auto",padding:16,boxSizing:"border-box",fontFamily:"system-ui,sans-serif",lineHeight:1.5}}>
    <h1 id="iching-candidate-title">I Ching — reflection consultation</h1>
    <p>Development candidate, not a birth-chart system. Enter six values from a consultation you have already performed, starting with the bottom line. No cast is generated automatically.</p>
    <p>These are original reflection questions based on the traditional figure structure, not classical translations, forecasts or instructions for important decisions.</p>
    <form onSubmit={submit}>
      <fieldset style={{minWidth:0,padding:12}}><legend>Six lines, bottom first</legend>
        {lines.map((line,i)=><label key={i} style={{display:"grid",gap:4,marginBlock:8}}>Line {i+1}{i===0?" (bottom)":i===5?" (top)":""}
          <select value={line} onChange={e=>{const next=[...lines];next[i]=e.target.value;setLines(next);setResult(null);setError("");}} style={{width:"100%",minHeight:44,fontSize:"inherit"}}>
            <option value="">Choose a line</option>{values.map(([value,label])=><option key={value} value={value}>{label}</option>)}
          </select>
        </label>)}
      </fieldset>
      <div style={{display:"flex",flexWrap:"wrap",gap:12,marginBlock:12}}>
        <button type="submit" disabled={!complete} style={{minHeight:44}}>Read this consultation</button>
        <button type="button" onClick={reset} style={{minHeight:44}}>Clear consultation</button>
      </div>
    </form>
    {error&&<p role="alert">{error}</p>}
    {result&&<div aria-live="polite" data-testid="iching-candidate-result">
      <Figure figure={result.base} label="Starting figure"/>
      <p>{result.changingLines.length?`Changing lines: ${result.changingLines.join(", ")}`:"No changing lines."}</p>
      {result.relating?<Figure figure={result.relating} label="Relating figure"/>:<p>No separate relating figure.</p>}
    </div>}
    <p>This consultation stays in the current view and is not saved or used in your identity reading.</p>
  </main>;
}
