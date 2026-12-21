import {useState} from "react";
import OmniverseField from "./OmniverseField";
import {ElementalMaterial} from "./ElementalMaterial";
import HexagramObservatory from "./HexagramObservatory";
import {NAKSHATRA_NAMES,TRIGRAMS,lunarYearCandidate,sexagenaryCivilDay,siderealGeometryCandidate} from "../../../shared/omniverse-system-candidates";

const realms=[{id:"vedic",label:"Vedic sky",glyph:"☉"},{id:"chinese",label:"Chinese calendar",glyph:"五"},{id:"iching",label:"I Ching",glyph:"☯"},{id:"gene",label:"Gene Keys",glyph:"◇"}] as const;
type Realm=typeof realms[number]["id"];
const dates=["2018-02-15","2018-02-16","2026-02-16","2026-02-17"] as const;
// Fixed independent Swiss Ephemeris conversion references, not personal data.
const skyReferences=[
 {date:"1980-01-01 12:00 UTC",body:"Sun",longitude:280.22443199,offset:23.575561930356056},
 {date:"2000-01-01 12:00 UTC",body:"Moon",longitude:223.32377544,offset:23.853222486029065},
 {date:"2026-12-08 12:00 UTC",body:"Sun",longitude:256.40194893,offset:24.23589803126216},
] as const;
const elements=["Wood","Fire","Earth","Metal","Water"] as const;
const colors=["#76c7a5","#ef9b8a","#e9ca8f","#dce5f4","#91b8f0"];
/** Educational explorer only. No profile input, fingerprint mutation, entitlement change or personal claim. */
export default function OmniverseTraditions(){
 const [realm,setRealm]=useState<Realm>("vedic");
 const [mansion,setMansion]=useState(0);
 const [date,setDate]=useState<typeof dates[number]>(dates[3]);
 const [trigram,setTrigram]=useState(0);
 const [civilDate,setCivilDate]=useState("2019-01-27");
 const civil=sexagenaryCivilDay(civilDate);
 const [reference,setReference]=useState(0);
 const lunar=lunarYearCandidate(date);
 const active=TRIGRAMS[trigram];
 const sky=skyReferences[reference];
 const sidereal=siderealGeometryCandidate(sky.longitude,sky.offset);
 return <section className="sca-instrument sco-traditions" aria-label="Explore symbolic traditions" data-testid="omniverse-traditions">
  <header className="sca-instrument-top"><div><p className="sca-eyebrow">Omniverse · learning observatory</p><h2 className="sco-title">Explore the traditions</h2></div><span>Educational · not your birth chart</span></header>
  <div role="group" aria-label="Choose a tradition" className="sca-selector">{realms.map(r=><button key={r.id} type="button" aria-pressed={realm===r.id} onClick={()=>setRealm(r.id)}><span aria-hidden="true">{r.glyph}</span>{r.label}</button>)}</div>
  {realm==="vedic"?<>
   <div className="sca-instrument-grid">
    <div className="sca-wheel-box sco-stage"><OmniverseField palette="evidence" pulseKey={String(mansion)}/>
     <svg viewBox="0 0 320 320" className="sca-wheel" role="img" aria-label="Twenty-seven equal lunar mansion sectors, educational geometry">
      {[65,94,126,145].map(r=><circle key={r} cx="160" cy="160" r={r} fill="none" stroke="#b2a3d4" opacity=".5"/>)}
      {NAKSHATRA_NAMES.map((name,i)=>{const a=i*Math.PI*2/27-Math.PI/2,b=(i+.5)*Math.PI*2/27-Math.PI/2;return <g key={name}><line x1={160+94*Math.cos(a)} y1={160+94*Math.sin(a)} x2={160+145*Math.cos(a)} y2={160+145*Math.sin(a)} stroke={i===mansion?"#ffe2a4":"#7c8ba8"} strokeWidth={i===mansion?2:.8}/><circle cx={160+118*Math.cos(b)} cy={160+118*Math.sin(b)} r={i===mansion?7:2} fill={i===mansion?"#ffe2a4":"#9ca9c7"}/></g>})}
      <circle cx="160" cy="160" r="60" fill="#172139" stroke="#d2b779"/>
      <text x="160" y="153" textAnchor="middle" fontSize="32" fill="#f2d499">{mansion+1}</text><text x="160" y="175" textAnchor="middle" fontSize="11" fill="#e4e5ef">LUNAR MANSION</text>
     </svg>
    </div>
    <div className="sca-inspector" aria-live="polite"><p className="sca-eyebrow">Selected reference sector</p><h3>{NAKSHATRA_NAMES[mansion]}</h3><p>Sector {mansion+1} of 27. Each spans 13°20′ and contains four padas of 3°20′.</p><p>{(mansion*360/27).toFixed(4)}° to {((mansion+1)*360/27).toFixed(4)}° (sidereal longitude; upper boundary excluded).</p><p>Personal placements require epoch-specific ayanamsha, independently verified planetary positions and a qualified birth-time policy. No natal result is assigned here.</p></div>
   </div>
   <div className="sca-selector sco-tradition-select" role="group" aria-label="Choose lunar mansion">{NAKSHATRA_NAMES.map((name,i)=><button key={name} type="button" aria-pressed={mansion===i} onClick={()=>setMansion(i)}><span>{i+1}</span>{name}</button>)}</div>
   <div className="sca-inspector" data-testid="vedic-reference-conversion"><p className="sca-eyebrow">Epoch-specific reference conversion</p><h3>{sky.body} · {sky.date}</h3><div className="sca-selector" role="group" aria-label="Choose reference epoch">{skyReferences.map((r,i)=><button key={r.date} type="button" aria-pressed={reference===i} onClick={()=>setReference(i)}>{r.date.slice(0,10)} · {r.body}</button>)}</div><p>Tropical {sky.longitude.toFixed(6)}° − Lahiri offset {sky.offset.toFixed(6)}°</p>{sidereal&&<p aria-live="polite">Sidereal {sidereal.longitude.toFixed(6)}° · {sidereal.sign} · {sidereal.nakshatra}, pada {sidereal.pada}</p>}<p>Supplied reference values from Swiss Ephemeris Moshier; conversion arithmetic only. Not a calculation for your birth moment.</p></div>
  </>:realm==="chinese"?<>
   <div className="sca-instrument-grid">
    <div className="sca-wheel-box sco-stage"><OmniverseField palette="cycle" pulseKey={date}/>
     <svg viewBox="0 0 320 320" className="sca-wheel" role="img" aria-label="Five equal phase positions, not personal element proportions">
      <circle cx="160" cy="160" r="118" fill="none" stroke="#9eacbe" opacity=".5"/>
      {elements.map((e,i)=>{const a=i*Math.PI*2/5-Math.PI/2,x=160+105*Math.cos(a),y=160+105*Math.sin(a);return <g key={e}><line x1="160" y1="160" x2={x} y2={y} stroke={colors[i]} strokeOpacity=".55"/><circle cx={x} cy={y} r="25" fill="#182335" stroke={colors[i]} strokeWidth={lunar?.element===e?3:1}/><text x={x} y={y+4} fontSize="11" textAnchor="middle" fill={colors[i]}>{e}</text></g>})}
      <circle cx="160" cy="160" r="64" fill="#1b2940" stroke="#dbbf87"/>{lunar&&<ElementalMaterial element={lunar.element} x={160} y={149} size={100}/>}<rect x="117" y="183" width="86" height="31" rx="8" fill="#152237" stroke="#dbbf87" strokeOpacity=".6"/><text x="160" y="196" fontSize="13" textAnchor="middle" fill="#f2d499">{lunar?.animal??"—"}</text><text x="160" y="207" fontSize="10" textAnchor="middle" fill="#e4e5ef">{lunar?.element??"Unresolved"}</text>
     </svg>
    </div>
    <div className="sca-inspector" aria-live="polite"><p className="sca-eyebrow">Calendar example · calculated candidate</p><h3>{lunar?lunar.element+" "+lunar.animal:"Unavailable"}</h3>{lunar&&<p>{lunar.stem}-{lunar.branch} · {lunar.polarity} · lunar year {lunar.lunarYear}</p>}<p>Selected example: {date}. The lunar-calendar year changes at Lunar New Year. BaZi commonly uses a solar-term year boundary; its month, day and hour pillars are not calculated here.</p><p>Engine: browser Intl Chinese calendar; not a qualified personal result. Surface artwork represents the selected year element, not a measured balance.</p></div>
   </div>
   <div className="sca-selector" role="group" aria-label="Choose calendar example">{dates.map(d=><button key={d} type="button" aria-pressed={date===d} onClick={()=>setDate(d)}>{d}</button>)}</div>
   <div className="sca-inspector" data-testid="sexagenary-day-explorer"><p className="sca-eyebrow">Civil-day reference · candidate</p><h3>Explore the 60-day cycle</h3><label htmlFor="sco-civil-date">Gregorian calendar date (1901–2100)</label><input id="sco-civil-date" type="date" min="1901-01-01" max="2100-12-31" value={civilDate} onChange={e=>setCivilDate(e.target.value)}/><div aria-live="polite">{civil?<p>{civil.stem}-{civil.branch} · {civil.element} · {civil.polarity} · cycle position {civil.cycleNumber}/60 · JDN {civil.jdn}</p>:<p>Enter a valid date in the supported range.</p>}</div><p>Midnight civil-date convention. Not a complete BaZi chart; no solar-time, hour pillar or 23:00 rollover assumed.</p></div>
  </>:realm==="iching"?<>
   <div className="sca-instrument-grid">
    <div className="sca-wheel-box sco-stage"><OmniverseField palette="identity" pulseKey={active.id}/>
     <svg viewBox="0 0 320 320" className="sca-wheel" role="img" aria-label={active.name+" — "+active.symbol+", three traditional lines"}>
      {[80,113,142].map(r=><circle key={r} cx="160" cy="160" r={r} fill="none" stroke="#b6a3d1" opacity=".5"/>)}
      {active.lines.map((line,i)=><g key={i} stroke="#f0d29a" strokeWidth="12" strokeLinecap="round">{line?<line x1="107" y1={202-i*42} x2="213" y2={202-i*42}/>:<><line x1="107" y1={202-i*42} x2="144" y2={202-i*42}/><line x1="176" y1={202-i*42} x2="213" y2={202-i*42}/></>}</g>)}
     </svg>
    </div>
    <div className="sca-inspector" aria-live="polite"><p className="sca-eyebrow">Traditional trigram</p><h3>{active.name} · {active.symbol}</h3><p>Three solid or divided lines, read from bottom to top. Two trigrams can form a six-line hexagram.</p><p>Explore the reference symbols directly. No birth hexagram, changing line, divination result or forecast is inferred from your profile.</p></div>
   </div>
   <div className="sca-selector" role="group" aria-label="Choose trigram">{TRIGRAMS.map((t,i)=><button key={t.id} type="button" aria-pressed={trigram===i} onClick={()=>setTrigram(i)}>{t.name} · {t.symbol}</button>)}</div>
   <HexagramObservatory/>
  </>:<div className="sca-inspector"><p className="sca-eyebrow">Qualification required</p><h3>Gene Keys</h3><p>Personal sequences remain unavailable. The legacy source does not provide a complete qualified mapping or established commercial content rights. Soul Codex will not substitute unrelated keys or generic text for a missing result.</p></div>}
  <p className="sca-footnote">Reference learning only. These explorations do not change your profile, evidence status, Soul Signature or relationship reading.</p>
 </section>;
}
