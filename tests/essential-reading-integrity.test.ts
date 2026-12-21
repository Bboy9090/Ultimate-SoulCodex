import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { buildClarityReadingModel, type ClaritySignal, type ClarityReadingModel } from "../client/src/lib/clarityReadingModel";
import DiamondResultsOverview from "../client/src/components/DiamondResultsOverview";
import SynthesisReflectionInspector, { reflectionReceipts } from "../client/src/components/SynthesisReflectionInspector";

const free = { fullNameNumerology: false, humanDesignCore: false, interpretationDepth: false };
const plus = { fullNameNumerology: true, humanDesignCore: true, interpretationDepth: true };
const placement = (sign: string) => ({ sign, verificationStatus:"verified", evidence:{ source:"test fixture", engine:"fixture", calculatedAt:"2026-11-25T10:00:00Z" }});
const rangeEvidence = {
  resolutionMinutes: 1, testedValues: 1440,
  rangeStartLocal:"1990-09-17T00:00", rangeEndLocal:"1990-09-17T23:59", timezone:"America/New_York"
};
const stable = (value: string, additional = {}) => ({value,evidenceState:"stable_across_range",rangeEvidence,...additional});
const rangeProfile = (components: object) => ({humanDesignData:{status:"range_analyzed",components}});
const hd = (model: ClarityReadingModel) => model.signals.filter(row => row.id.startsWith("hd-")).map(row => [row.id,row.value]);
const overview = (model: ClarityReadingModel) => renderToStaticMarkup(React.createElement(DiamondResultsOverview,{
  profileName:"Fixture",offline:true,model,seal:React.createElement("span"),onOpenChapters(){},onOpenSystems(){},onOpenEvidence(){}
}));

test("unequal name-derived numbers do not manufacture contradiction; a specifically competing pair gets a disconfirmable comparison", () => {
  // Pythagorean fixture arithmetic: A(1)+N(5)+N(5)+A(1)=12→3; vowels=2.
  const anna=buildClarityReadingModel({fullBirthName:"Anna"},plus);
  assert.equal(anna.signals.find(s=>s.id==="expression")?.value,"3");
  assert.equal(anna.signals.find(s=>s.id==="soul-urge")?.value,"2");
  assert.equal(anna.coreContradiction,undefined);
  // Adam = 1+4+1+4=10→1, vowels=2; autonomy vs. reciprocal care.
  const adam=buildClarityReadingModel({fullBirthName:"Adam"},plus);
  assert.equal(adam.signals.find(s=>s.id==="expression")?.value,"1");
  assert.equal(adam.signals.find(s=>s.id==="soul-urge")?.value,"2");
  assert.match(adam.coreContradiction!,/If both already fit a recent choice, there is no tension to resolve/);
  assert.equal(buildClarityReadingModel({fullBirthName:"Adam"},free).coreContradiction,undefined);
  assert.equal(buildClarityReadingModel({fullBirthName:"Alex"},plus).coreContradiction,undefined);
});

test("range-stable HD rejects impossible or incoherent components while preserving genuine partial results", () => {
  const valid=buildClarityReadingModel(rangeProfile({type:stable("Reflector"),strategy:stable("Wait a lunar cycle"),authority:stable("Lunar Authority"),profile:stable("2/5")}),plus);
  assert.deepEqual(hd(valid),[["hd-type","Reflector"],["hd-strategy","Wait a lunar cycle"],["hd-authority","Lunar Authority"],["hd-profile","2/5"]]);
  assert.match(valid.groundedAction,/different days and environments/);
  const impossible=buildClarityReadingModel(rangeProfile({type:stable("Made-up Type"),strategy:stable("Act today"),authority:stable("Fake Authority"),profile:stable("1/1")}),plus);
  assert.deepEqual(hd(impossible),[]);
  assert.doesNotMatch(overview(impossible),/Made-up Type|Fake Authority|1\/1/);
  const incompatible=buildClarityReadingModel(rangeProfile({type:stable("Reflector"),authority:stable("Sacral Authority"),profile:stable("2/5")}),plus);
  assert.deepEqual(hd(incompatible),[["hd-profile","2/5"]]);
  assert.doesNotMatch(incompatible.groundedAction,/capacity to follow through/);
  const partial=buildClarityReadingModel(rangeProfile({type:stable("Generator",{rangeEvidence:{...rangeEvidence,testedValues:1439}}),authority:stable("Sacral Authority")}),plus);
  assert.deepEqual(hd(partial),[["hd-authority","Sacral Authority"]]);
  assert.match(partial.groundedAction,/capacity to follow through/);
  const conditional=buildClarityReadingModel(rangeProfile({authority:stable("Sacral Authority",{evidenceState:"conditional"})}),plus);
  assert.deepEqual(hd(conditional),[]);
  assert.deepEqual(hd(buildClarityReadingModel(rangeProfile({authority:stable("Sacral Authority")}),free)),[]);
});

test("Rising-only and date-only next steps are differentiated without asserting missing placements", () => {
  const aries=buildClarityReadingModel({verifiedAstrologyData:{rising:placement("Aries")}},free);
  const virgo=buildClarityReadingModel({verifiedAstrologyData:{rising:placement("Virgo")}},free);
  assert.match(aries.groundedAction,/pause long enough to ask who else is affected/);
  assert.match(virgo.groundedAction,/define a useful stopping point/);
  assert.notEqual(aries.groundedAction,virgo.groundedAction);
  assert.match(overview(aries),/data-testid="diamond-core-rising" data-evidence="verified-source"/);
  assert.match(overview(aries),/data-testid="diamond-core-sun" data-evidence="unresolved"/);
  assert.doesNotMatch(buildClarityReadingModel({verifiedAstrologyData:{rising:{sign:"Virgo"}}},free).groundedAction,/useful stopping point/);
  const nine=buildClarityReadingModel({birthDate:"1990-09-17"},free);
  assert.match(nine.groundedAction,/Life Path 9 reflection, choose one useful contribution/);
  const one=buildClarityReadingModel({birthDate:"1990-09-18"},free);
  assert.match(one.groundedAction,/Life Path 1 reflection, choose one independent next step/);
  assert.doesNotMatch(overview(nine),/data-testid="diamond-theme-highlights"/);
});

test("actual overview prioritizes placements and next move; only qualified cross-system receipts reach optional disclosure", () => {
  const model=buildClarityReadingModel({birthDate:"1990-09-22",verifiedAstrologyData:{sun:placement("Gemini"),moon:placement("Taurus"),rising:placement("Gemini")}},free);
  const markup=overview(model);
  assert.match(markup,/<details class="scd-planet-brief" data-testid="diamond-theme-highlights">/);
  assert.ok(markup.indexOf('data-testid="diamond-core-results"') < markup.indexOf("Your next move"));
  assert.ok(markup.indexOf("Your next move") < markup.indexOf('data-testid="diamond-theme-highlights"'));
  assert.match(markup,/diamond-theme-support/);
  assert.match(markup,/diamond-theme-contrast/);
  assert.match(markup,/Life Path: 5/);
  assert.doesNotMatch(markup,/Cross-system tension|Street Translation/);
  const paid=buildClarityReadingModel({fullBirthName:"Adam",depthInterpretation:{coreContradiction:"Unlinked editorial reflection",groundedAction:"Premium action"}},plus);
  assert.equal(paid.coreContradiction,"Unlinked editorial reflection","saved depth remains available to its entitled chapter");
  assert.equal(paid.groundedAction,"Premium action");
  assert.doesNotMatch(overview(paid),/Unlinked editorial reflection|diamond-theme-highlights/);
  assert.doesNotMatch(overview(buildClarityReadingModel({fullBirthName:"Adam",depthInterpretation:{groundedAction:"Premium action"}},free)),/Premium action|diamond-theme-highlights/);
});

test("receipt inspector rejects same-system sources, unsupported values, and falsified confidence kinds", () => {
  const model = buildClarityReadingModel({birthDate:"1990-09-17",verifiedAstrologyData:{sun:placement("Virgo"),moon:placement("Virgo")}},free);
  const sun=model.signals.find(s=>s.id==="sun")!, moon=model.signals.find(s=>s.id==="moon")!, life=model.signals.find(s=>s.id==="life-path")!;
  const connection=model.diamondConnections![0];
  assert.equal(reflectionReceipts([connection],[sun,life]).length,1);
  assert.match(renderToStaticMarkup(React.createElement(SynthesisReflectionInspector,{connections:[connection],signals:[sun,life]})),/Sources behind your reflection/);
  assert.deepEqual(reflectionReceipts([{...connection,signalIds:["sun","moon"]}],[sun,moon]),[]);
  for (const pair of [
    [{...sun,value:"Not a sign"},life],
    [sun,{...life,value:"999"}],
    [sun,{...life,value:"09"}],
    [{...sun,source:" "},life],
    [{...sun,confidence:"deterministic",calculationCertainty:"deterministic",evidenceStatus:"calculated"},life],
    [sun,{...life,id:"unknown-system"}],
    [sun,{...life,confidence:"verified",calculationCertainty:"verified",evidenceStatus:"verified-source"}],
  ] as ClaritySignal[][]) {
    assert.deepEqual(reflectionReceipts([connection],pair),[],JSON.stringify(pair));
    assert.equal(renderToStaticMarkup(React.createElement(SynthesisReflectionInspector,{connections:[connection],signals:pair})),"");
  }
});
