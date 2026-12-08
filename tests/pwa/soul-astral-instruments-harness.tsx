import {ConnectionCrystalScene} from "../../client/src/components/ConnectionCrystalScene";
import type {ChartPlacementMatch} from "../../client/src/lib/friendChartCompatibility";
import BodygraphConstellation from "../../client/src/components/BodygraphConstellation";
import {buildHumanDesignGraph,HD_BODIES} from "../../client/src/lib/humanDesignGraph";
import {HD_CHANNELS,HD_CENTERS} from "../../packages/astrology/human-design-display-data";
import FourPillarsObservatory from "../../client/src/components/FourPillarsObservatory";
import {calculateBaziCandidate,calculateBaziSolarClockCandidate} from "../../packages/astrology/bazi-calendar-candidate";
// Test-only presentation fixture. No real profiles or production entry.
import React from "react";
import OmniverseTraditions from "../../client/src/components/OmniverseTraditions";
import {calcPersonalMonth} from "@soulcodex/core";
import NumerologyConstellation from "../../client/src/components/NumerologyConstellation";
import {createRoot} from "react-dom/client";
import {AstralSeal,EvidenceConstellation,CalendarCycleInstrument,SoulSignature} from "../../client/src/components/SoulAtlasInstruments";
import {SoulJourneyNavigator,CircleConstellationMap} from "../../client/src/components/SoulJourneyNavigator";
import type {ClaritySignal} from "../../client/src/lib/clarityReadingModel";
const signals:ClaritySignal[]=[{id:"sun",label:"Sun sign",value:"Virgo",confidence:"verified",source:"Fixture astronomy",calculationCertainty:"verified",evidenceStatus:"verified-source",interpretationConfidence:"not-applicable"},{id:"life",label:"Life Path",value:"9",confidence:"deterministic",source:"Fixture arithmetic",calculationCertainty:"deterministic",evidenceStatus:"calculated",interpretationConfidence:"not-applicable"}];
const months=Array.from({length:12},(_,i)=>({month:i+1,value:(i+4)%9+1,label:"Fixture phase "+(i+1)}));
function DenseMap(){const [selected,setSelected]=React.useState<string|null>(null);return <CircleConstellationMap members={Array.from({length:11},(_,i)=>({memberRef:"fixture-"+i,label:"Member "+(i+1)}))} selected={selected} onSelect={setSelected}/>;}
function SignatureFixture(){const [mode,setMode]=React.useState("base");const life={...signals[1],id:"life-path"};const sun=signals[0];const values=mode==="base"?[sun,life]:mode==="different"?[{...sun,value:"Aries"},life]:mode==="duplicate"?[sun,{...sun,value:"Aries"},life]:[{...sun,confidence:"tentative" as const}, {...life,value:"99"}];return <><button onClick={()=>setMode("different")}>Fixture change sign</button><button onClick={()=>setMode("duplicate")}>Fixture duplicate sign</button><button onClick={()=>setMode("invalid")}>Fixture invalid inputs</button><SoulSignature signals={values}/></>;}
// Explicit public reference cases only. No saved profile or production route.
function FourPillarsFixture(){
 const [example,setExample]=React.useState("baseline");
 const [clock,setClock]=React.useState<"civil"|"apparent-solar">("civil");
 const [dayBoundary,setDayBoundary]=React.useState<"midnight"|"zi-hour">("midnight");
 const cases=[
  {id:"baseline",label:"2000 · reference noon",birthInstantUtc:"2000-01-07T12:00:00Z",timezone:"UTC",latitude:0,longitude:0},
  {id:"term",label:"2024 · Li Chun boundary",birthInstantUtc:"2024-02-04T08:27:00Z",timezone:"Asia/Hong_Kong",latitude:22.3,longitude:114.2},
  {id:"late",label:"2000 · late Zi hour",birthInstantUtc:"2000-01-07T23:20:00Z",timezone:"UTC",latitude:0,longitude:0},
  {id:"dst",label:"2024 · New York clock change",birthInstantUtc:"2024-03-10T07:00:00Z",timezone:"America/New_York",latitude:40.7,longitude:-74},
 ] as const;
 const active=cases.find(c=>c.id===example)??cases[0];
 const input={birthInstantUtc:active.birthInstantUtc,timezone:active.timezone,dayBoundary};
 const result=clock==="civil"?calculateBaziCandidate(input):calculateBaziSolarClockCandidate({...input,latitude:active.latitude,longitude:active.longitude});
 return <section data-testid="four-pillars-workbench" className="sca-instrument"><h2>Developer reference workbench</h2><p>Public reference instants only; no birth profile is loaded.</p>
 <div className="sca-selector" role="group" aria-label="Four Pillars reference case">{cases.map(c=><button key={c.id} type="button" aria-pressed={example===c.id} onClick={()=>setExample(c.id)}>{c.label}</button>)}</div>
 <div className="sca-selector" role="group" aria-label="Four Pillars clock">{(["civil","apparent-solar"] as const).map(c=><button key={c} type="button" aria-pressed={clock===c} onClick={()=>setClock(c)}>{c}</button>)}</div>
 <div className="sca-selector" role="group" aria-label="Four Pillars rollover">{(["midnight","zi-hour"] as const).map(c=><button key={c} type="button" aria-pressed={dayBoundary===c} onClick={()=>setDayBoundary(c)}>{c}</button>)}</div>
 <FourPillarsObservatory result={result}/></section>;
}
// Synthetic structural graph fixture: deliberately not a birth chart or trust receipt.
function BodygraphFixture(){
 const [invalid,setInvalid]=React.useState(false);
 const activeGates=[1,8];
 const activations=Object.fromEntries(["conscious","unconscious"].map((side,i)=>[side,Object.fromEntries(HD_BODIES.map(body=>[body,{gate:activeGates[i],line:2}]))]));
 const channels=HD_CHANNELS.map(c=>({...c,defined:c.gates.every(g=>activeGates.includes(g))}));
 const defined=new Set(channels.filter(c=>c.defined).flatMap(c=>c.connects));
 const centers=Object.fromEntries(Object.keys(HD_CENTERS).map(name=>[name,{defined:defined.has(name)}]));
 const model=buildHumanDesignGraph({activations,activatedGates:invalid?[1,9]:activeGates,channels,centers});
 return <section className="sca-instrument" data-testid="hd-fixture"><h2>Structural BodyGraph fixture — not a birth chart</h2><button type="button" onClick={()=>setInvalid(v=>!v)}>{invalid?"Restore coherent fixture":"Introduce inconsistent gate inventory"}</button><BodygraphConstellation model={model}/></section>;
}
// Public synthetic sign-comparison fixtures, not personal profiles or consent receipts.
function CrystalPairFixture(){
 const [scope,setScope]=React.useState<"two"|"one"|"none">("two");
 const [theme,setTheme]=React.useState("moon");
 const moon:ChartPlacementMatch={key:"moon",yours:{key:"moon",sign:"Virgo"},theirs:{key:"moon",sign:"Libra"},score:0,signal:"different sign pattern",sameHouse:null};
 const mercury:ChartPlacementMatch={key:"mercury",yours:{key:"mercury",sign:"Gemini"},theirs:{key:"mercury",sign:"Virgo"},score:0,signal:"different sign pattern",sameHouse:null};
 const matches=scope==="two"?[moon,mercury]:scope==="one"?[moon]:[];
 return <section className="sca-instrument" data-testid="crystal-pair-fixture"><h2>Synthetic crystal comparison fixture</h2><button type="button" onClick={()=>{setScope("one");setTheme("moon")}}>Fixture narrow comparison</button><button type="button" onClick={()=>setScope("none")}>Fixture remove comparison</button><button type="button" onClick={()=>{setScope("two");setTheme("moon")}}>Fixture restore comparison</button><button type="button" onClick={()=>setTheme("mercury")}>Fixture select Mercury</button><ConnectionCrystalScene matches={matches} activeTheme={theme}/></section>;
}
const root=document.getElementById("candidate-root");if(!root)throw Error("Missing root");createRoot(root).render(<main><header className="sca-stage" style={{padding:"24px",minHeight:180}}><AstralSeal kind="identity"/><h1>Soul Codex fixture</h1></header><SoulJourneyNavigator chapters={[{id:"visible-pattern",title:"Pattern fixture",eyebrow:"I"},{id:"gift",title:"Gift fixture",eyebrow:"II"}]} renderChapter={id=><article><h3>{id==="gift"?"Gift content fixture":"Pattern content fixture"}</h3></article>}/><SignatureFixture/><EvidenceConstellation signals={signals}/><CalendarCycleInstrument year={2026} personalYear={4} currentMonth={11} months={months}/><DenseMap/><NumerologyConstellation values={{lifePath:9,birthday:8,expression:11,soulUrge:3,personality:8,maturity:2,personalYear:9}} birthDate="1990-09-17" calendarYear={2026} allowName={false}/><CalendarCycleInstrument year={2027} personalYear={11} currentMonth={11} months={Array.from({length:12},(_,i)=>({month:i+1,value:calcPersonalMonth(11,i+1),label:"Master fixture "+(i+1)}))}/><CalendarCycleInstrument year={2028} personalYear={22} currentMonth={11} months={Array.from({length:12},(_,i)=>({month:i+1,value:calcPersonalMonth(22,i+1),label:"Master fixture "+(i+1)}))}/><OmniverseTraditions/><FourPillarsFixture/><BodygraphFixture/><CrystalPairFixture/></main>);
