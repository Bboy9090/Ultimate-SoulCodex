// Test-only presentation fixture. No real profiles or production entry.
import React from "react";
import {createRoot} from "react-dom/client";
import {AstralSeal,EvidenceConstellation,CalendarCycleInstrument} from "../../client/src/components/SoulAtlasInstruments";
import {SoulJourneyNavigator} from "../../client/src/components/SoulJourneyNavigator";
import type {ClaritySignal} from "../../client/src/lib/clarityReadingModel";
const signals:ClaritySignal[]=[{id:"sun",label:"Sun sign",value:"Virgo",confidence:"verified",source:"Fixture astronomy",calculationCertainty:"verified",evidenceStatus:"verified-source",interpretationConfidence:"not-applicable"},{id:"life",label:"Life Path",value:"9",confidence:"deterministic",source:"Fixture arithmetic",calculationCertainty:"deterministic",evidenceStatus:"calculated",interpretationConfidence:"not-applicable"}];
const months=Array.from({length:12},(_,i)=>({month:i+1,value:(i+4)%9+1,label:"Fixture phase "+(i+1)}));
const root=document.getElementById("candidate-root");if(!root)throw Error("Missing root");createRoot(root).render(<main><header className="sca-stage" style={{padding:"24px",minHeight:180}}><AstralSeal kind="identity"/><h1>Soul Codex fixture</h1></header><SoulJourneyNavigator chapters={[{id:"visible-pattern",title:"Pattern fixture",eyebrow:"I"},{id:"gift",title:"Gift fixture",eyebrow:"II"}]} renderChapter={id=><article><h3>{id==="gift"?"Gift content fixture":"Pattern content fixture"}</h3></article>}/><EvidenceConstellation signals={signals}/><CalendarCycleInstrument year={2026} personalYear={4} currentMonth={11} months={months}/></main>);
