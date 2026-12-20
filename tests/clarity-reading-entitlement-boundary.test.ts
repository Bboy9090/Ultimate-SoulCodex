import assert from "node:assert/strict";
import test from "node:test";
import { buildClarityReadingModel } from "../client/src/lib/clarityReadingModel.ts";

const cachedPlusProfile = {
  birthDate: "1990-09-17",
  fullBirthName: "Bobby Example",
  astrologyData: {},
  verifiedAstrologyData: {},
  numerologyData: { lifePath: 9, expression: 4, soulUrge: 5 },
  humanDesignData: {},
  personalityData: {},
  archetypeData: {
    title: "Premium Architect",
    description: "Premium archetype description.",
    strengths: ["Premium strength"],
    shadows: ["Premium shadow"],
  },
  biography: "Premium biography with paid interpretation.",
  dailyGuidance: "Premium paid action.",
  depthInterpretation: {
    title: "Premium depth title",
    summary: "Premium depth summary.",
    visiblePattern: "Premium visible pattern.",
    gift: "Premium gift.",
    cost: "Premium cost.",
    relationshipImpact: "Premium relationship impact.",
    groundedAction: "Premium grounded action.",
  },
};

test("root and nested planet envelopes produce matching Free identity and evidence", () => {
  const evidence = { source: "test reference ephemeris", engine: "test@1", calculatedAt: "2026-11-28T12:00:00Z" };
  const sun = { sign: "Virgo", verificationStatus: "verified", evidence };
  const moon = { sign: "Cancer", verificationStatus: "verified", evidence };
  const access = { fullNameNumerology: false, humanDesignCore: false, interpretationDepth: false };
  const root = buildClarityReadingModel({ verifiedAstrologyData: { sun, moon } }, access);
  const nested = buildClarityReadingModel({ verifiedAstrologyData: { planets: { sun, moon } } }, access);
  assert.equal(nested.title, root.title);
  assert.equal(nested.summary, root.summary);
  assert.deepEqual(nested.signals, root.signals);
  assert.deepEqual(nested.planetaryReadings, root.planetaryReadings);
  const untrusted = buildClarityReadingModel({ verifiedAstrologyData: { planets: { sun: { sign: "Virgo" } } } }, access);
  assert.equal(untrusted.signals.some(signal => signal.id === "sun"), false);
  assert.doesNotMatch(untrusted.title, /Virgo/);
});

test("Free clarity model ignores cached Plus prose and paid name numerology", () => {
  const model = buildClarityReadingModel(cachedPlusProfile, {
    fullNameNumerology: false,
    humanDesignCore: false,
    interpretationDepth: false,
  });

  const serialized = JSON.stringify(model);
  assert.doesNotMatch(serialized, /Premium/i);
  assert.equal(model.title, "Life Path 9");
  assert.match(model.summary, /Free clarity/i);
  assert.match(model.summary, /Life Path 9/);
  assert.doesNotMatch(model.summary, /paid interpretation/i);
  assert.equal(model.signals.some((signal) => signal.id === "expression"), false);
  assert.equal(model.signals.some((signal) => signal.id === "soul-urge"), false);
  assert.match(model.groundedAction, /Life Path 9/);
  assert.match(model.visiblePattern, /Life Path 9/);
  assert.match(model.gift, /contribution|completion|perspective/i);
  assert.match(model.cost, /overextending/i);
  assert.doesNotMatch(serialized, /over-explain, delay, perform, withdraw/);
});

test("Plus clarity model preserves cached deeper interpretation sources", () => {
  const model = buildClarityReadingModel(cachedPlusProfile, {
    fullNameNumerology: true,
    humanDesignCore: true,
    interpretationDepth: true,
  });

  assert.equal(model.title, "Premium depth title");
  assert.equal(model.summary, "Premium depth summary.");
  assert.match(model.visiblePattern, /Premium visible pattern/);
  assert.equal(model.groundedAction, "Premium grounded action.");
  assert.equal(model.signals.some((signal) => signal.id === "expression"), true);
  assert.equal(model.signals.some((signal) => signal.id === "soul-urge"), true);
});


test("verified planet must not erase an entitled authored depth summary", () => {
  const sun = { sign: "Virgo", verificationStatus: "verified", evidence: { source: "test reference", engine: "test@1", calculatedAt: "2026-11-28T12:00:00Z" } };
  const withChart = { ...cachedPlusProfile, verifiedAstrologyData: { planets: { sun } } };

  const plus = buildClarityReadingModel(withChart, {
    fullNameNumerology: true, humanDesignCore: true, interpretationDepth: true,
  });
  assert.equal(plus.summary, "Premium depth summary.", "planetary evidence must not erase the paid chapter introduction");
  assert.ok(plus.planetaryReadings?.some(reading => reading.key === "sun"), "qualified planet remains available as a distinct interactive layer");

  const free = buildClarityReadingModel(withChart, {
    fullNameNumerology: false, humanDesignCore: false, interpretationDepth: false,
  });
  assert.doesNotMatch(JSON.stringify(free), /Premium depth summary|Premium paid action/);
  assert.match(free.summary, /Your reading follows Sun in Virgo/);
  assert.ok(free.planetaryReadings?.some(reading => reading.key === "sun"));

  const withoutAuthoredSummary = buildClarityReadingModel({
    verifiedAstrologyData: { planets: { sun } },
  }, { fullNameNumerology: true, humanDesignCore: true, interpretationDepth: true });
  assert.match(withoutAuthoredSummary.summary, /Your reading follows Sun in Virgo/);
});

test("saved interpretation provenance never invents freshness or leaks through Free", () => {
  const entitled = { fullNameNumerology: true, humanDesignCore: true, interpretationDepth: true };
  const freeAccess = { fullNameNumerology: false, humanDesignCore: false, interpretationDepth: false };
  const legacy = buildClarityReadingModel(cachedPlusProfile, entitled);
  assert.deepEqual(legacy.summaryProvenance, { status: "not-established", linkedReferences: 0 },
    "legacy stored prose has no directly linked source receipts");
  assert.equal(buildClarityReadingModel(cachedPlusProfile, freeAccess).summaryProvenance, undefined,
    "Free cannot receive premium source metadata or text");

  const structured = {
    ...cachedPlusProfile,
    depthInterpretation: {
      claritySummary: {
        summary: "An evidence-referenced symbolic reflection.",
        claimKind: "derived",
        evidenceIds: ["source-sun", "source-moon"],
      },
      evidence: [{ id: "source-sun", system: "astrology" }, { id: "source-moon", system: "astrology" }],
    },
  };
  const linked = buildClarityReadingModel(structured, entitled);
  assert.equal(linked.summary, "An evidence-referenced symbolic reflection.");
  assert.deepEqual(linked.summaryProvenance, { status: "references-linked", linkedReferences: 2 });
  assert.equal(buildClarityReadingModel(structured, freeAccess).summaryProvenance, undefined);

  const missing = buildClarityReadingModel({
    ...structured,
    depthInterpretation: { ...structured.depthInterpretation, evidence: [{ id: "source-sun" }] },
  }, entitled);
  assert.deepEqual(missing.summaryProvenance, { status: "not-established", linkedReferences: 0 },
    "a partially missing source trail must not pass");
  const duplicated = buildClarityReadingModel({
    ...structured,
    depthInterpretation: {
      ...structured.depthInterpretation,
      evidence: [...structured.depthInterpretation.evidence, { id: "source-sun", system: "astrology" }],
    },
  }, entitled);
  assert.deepEqual(duplicated.summaryProvenance, { status: "not-established", linkedReferences: 0 },
    "a duplicated receipt ID is ambiguous, even when all cited IDs are present");
  const unavailable = buildClarityReadingModel({
    ...structured,
    depthInterpretation: { ...structured.depthInterpretation,
      claritySummary: { ...structured.depthInterpretation.claritySummary, claimKind: "unavailable" } },
  }, entitled);
  assert.deepEqual(unavailable.summaryProvenance, { status: "not-established", linkedReferences: 0 });

  const legacyOverride = buildClarityReadingModel({
    ...structured, depthInterpretation: { ...structured.depthInterpretation, summary: "Older uncited text." },
  }, entitled);
  assert.deepEqual(legacyOverride.summaryProvenance, { status: "not-established", linkedReferences: 0 },
    "do not assign a structured layer's receipts to a different legacy summary");
});

test("generation timestamps detect later profile edits without claiming freshness", () => {
  const entitled = { fullNameNumerology: true, humanDesignCore: true, interpretationDepth: true };
  const free = { fullNameNumerology: false, humanDesignCore: false, interpretationDepth: false };
  const depthInterpretation = {
    generatedAt: "2026-07-24T12:00:00.000Z",
    claritySummary: { summary: "Saved symbolic reflection.", claimKind: "derived", evidenceIds: ["source-1"] },
    evidence: [{ id: "source-1", system: "numerology" }],
  };
  const later = buildClarityReadingModel({ updatedAt: "2026-08-01T09:00:00.000Z", depthInterpretation }, entitled);
  assert.deepEqual(later.summaryProvenance, {
    status: "references-linked", linkedReferences: 1,
    generatedAt: "2026-07-24T12:00:00.000Z", profileUpdateRelation: "updated-after-generation",
  });
  const same = buildClarityReadingModel({ updatedAt: "2026-07-24T12:00:00Z", depthInterpretation }, entitled);
  assert.equal(same.summaryProvenance?.profileUpdateRelation, "no-later-update-recorded");
  const missingUpdate = buildClarityReadingModel({ depthInterpretation }, entitled);
  assert.equal(missingUpdate.summaryProvenance?.profileUpdateRelation, undefined);
  assert.equal(missingUpdate.summaryProvenance?.generatedAt, "2026-07-24T12:00:00.000Z");
  const invalidGenerated = buildClarityReadingModel({
    updatedAt: "2026-08-01T09:00:00Z",
    depthInterpretation: { ...depthInterpretation, generatedAt: "2026-07-24" },
  }, entitled);
  assert.equal(invalidGenerated.summaryProvenance?.generatedAt, undefined, "date-only text is not a comparable instant");
  assert.equal(invalidGenerated.summaryProvenance?.profileUpdateRelation, undefined);
  for (const invalid of ["2026-02-30T12:00:00Z", "2026-04-31T12:00:00Z", "2026-12-31T24:00:00Z", "2026-12-01T23:60:00Z"]) {
    const rejected = buildClarityReadingModel({
      updatedAt: "2026-12-01T12:00:00Z",
      depthInterpretation: { ...depthInterpretation, generatedAt: invalid },
    }, entitled);
    assert.equal(rejected.summaryProvenance?.generatedAt, undefined, invalid);
    assert.equal(rejected.summaryProvenance?.profileUpdateRelation, undefined, invalid);
  }
  const leapYear = buildClarityReadingModel({
    updatedAt: "2028-03-01T12:00:00Z",
    depthInterpretation: { ...depthInterpretation, generatedAt: "2028-02-29T12:00:00+00:00" },
  }, entitled);
  assert.equal(leapYear.summaryProvenance?.generatedAt, "2028-02-29T12:00:00.000Z");
  assert.equal(leapYear.summaryProvenance?.profileUpdateRelation, "updated-after-generation");
  const untrustedTimestamp = buildClarityReadingModel({
    updatedAt: "yesterday",
    depthInterpretation,
  }, entitled);
  assert.equal(untrustedTimestamp.summaryProvenance?.profileUpdateRelation, undefined);
  assert.equal(buildClarityReadingModel({
    updatedAt: "2026-08-01T09:00:00Z", depthInterpretation,
  }, free).summaryProvenance, undefined, "Free must not expose paid narrative metadata");
});

test("distinct Life Paths yield different Free reflections without manufacturing birth-chart evidence", () => {
  const nine = buildClarityReadingModel({ birthDate: "1990-09-17" }, { fullNameNumerology: false, humanDesignCore: false, interpretationDepth: false });
  const one = buildClarityReadingModel({ birthDate: "1990-09-18" }, { fullNameNumerology: false, humanDesignCore: false, interpretationDepth: false });
  assert.notEqual(nine.visiblePattern, one.visiblePattern);
  assert.notEqual(nine.groundedAction, one.groundedAction);
  assert.equal(nine.signals.some(signal => signal.id === "rising"), false);
  assert.match(nine.protectiveFunction, /No protective function is established/);
});

test("shared Diamond brief groups admitted Sun and Moon and excludes unverified placements and paid prose", () => {
  const evidence = { source: "test reference", engine: "test@1", calculatedAt: "2026-11-28T12:00:00Z" };
  const placement = { sign: "Virgo", verificationStatus: "verified", evidence };
  const access = { fullNameNumerology: false, humanDesignCore: false, interpretationDepth: false };
  const model = buildClarityReadingModel({ ...cachedPlusProfile, verifiedAstrologyData: {
    planets: { sun: placement, moon: placement }, rising: { sign: "Aries" },
  } }, access);
  assert.match(model.diamondBrief!, /identity and emotional life share/);
  assert.doesNotMatch(model.diamondBrief!, /Life Path 9|Virgo/);
  assert.deepEqual(model.diamondConnections?.[0]?.signalIds, ["sun", "life-path"]);
  assert.doesNotMatch(model.diamondBrief!, /Aries|Premium/);
  assert.equal(model.diamondBrief!.split("discernment, practical service, and careful refinement").length - 1, 1);
  const other = buildClarityReadingModel({ birthDate: "1990-09-18" }, access);
  assert.notEqual(other.diamondBrief, model.diamondBrief);
  assert.match(buildClarityReadingModel({}, access).diamondBrief!, /not enough admitted/);
});

test("concentrations count only admitted distinct planets and unknown houses stay absent", () => {
  const evidence = { source: "test reference", engine: "test@1", calculatedAt: "2026-11-28T12:00:00Z" };
  const placement = { sign: "Virgo", verificationStatus: "verified", evidence };
  const model = buildClarityReadingModel({ verifiedAstrologyData: { planets: { sun: placement, moon: placement, mercury: { sign: "Virgo" } } } });
  assert.equal(model.concentrations?.length, 1);
  assert.match(model.concentrations![0].explanation, /sun, moon/);
  assert.doesNotMatch(model.concentrations![0].explanation, /mercury/);
  assert.ok(model.connectionPrompt);
  assert.ok(model.streetTranslation);
});


test("cross-system bridges require admitted astrology and deterministic date evidence", () => {
  const evidence = { source: "test reference", engine: "test@1", calculatedAt: "2026-11-28T12:00:00Z" };
  const sun = { sign: "Virgo", verificationStatus: "verified", evidence };
  const access = { fullNameNumerology: false, humanDesignCore: false, interpretationDepth: false };
  const combined = buildClarityReadingModel({ birthDate: "1990-09-17", verifiedAstrologyData: { sun } }, access);
  assert.doesNotMatch(combined.diamondBrief!, /Virgo|Life Path 9/);
  assert.deepEqual(combined.diamondConnections?.[0]?.signalIds, ["sun", "life-path"]);
  assert.match(combined.diamondBrief!, /making help useful rather than limitless/);
  assert.match(combined.groundedAction, /ask whether it is wanted/);
  for (const input of [
    { birthDate: "1990-09-17", verifiedAstrologyData: { sun: { sign: "Virgo" } } },
    { verifiedAstrologyData: { sun }, numerologyData: { lifePath: 9 } },
    { birthDate: "1990-09-18", verifiedAstrologyData: { sun } },
  ]) {
    const model = buildClarityReadingModel(input, access);
    assert.doesNotMatch(model.diamondBrief!, /making help useful rather than limitless/);
  }
  const competing = buildClarityReadingModel({ birthDate: "1990-09-22", verifiedAstrologyData: { sun: { ...sun, sign: "Taurus" } } }, access);
  assert.match(competing.diamondBrief!, /Stability and freedom suggest competing priorities/);
  assert.match(competing.groundedAction, /reversible change/);
  assert.equal(competing.diamondConnections?.[0]?.kind, "competing priorities");
});

test("birth-only reading ignores legacy questionnaire fields in both access tiers", () => {
  const base={birthDate:"1990-09-17"};
  const injected={...base,personalityData:{evidenceState:"assessed",enneagram:{type:9},mbti:{type:"INFP"},relationshipStyle:"UNSUPPORTED_ASSESSMENT_TEXT"}};
  for(const interpretationDepth of [false,true]){
    const access={fullNameNumerology:interpretationDepth,humanDesignCore:true,interpretationDepth};
    assert.deepEqual(buildClarityReadingModel(injected,access),buildClarityReadingModel(base,access));
  }
});
test("distinct cross-system matches preserve both reinforcement and contrast with a counterexample", () => {
  const evidence={source:"test reference",engine:"test@1",calculatedAt:"2026-11-28T12:00:00Z"};
  const placement=(sign:string)=>({sign,verificationStatus:"verified",evidence});
  const model=buildClarityReadingModel({birthDate:"1990-09-22",verifiedAstrologyData:{sun:placement("Gemini"),moon:placement("Taurus"),rising:placement("Gemini")}}, {fullNameNumerology:false,humanDesignCore:false,interpretationDepth:false});
  assert.deepEqual(model.diamondConnections?.map(row=>row.kind),["shared theme","competing priorities"]);
  assert.deepEqual(model.diamondConnections?.map(row=>row.signalIds),[["sun","life-path"],["moon","life-path"]]);
  assert.ok(model.diamondConnections?.every(row=>row.action&&row.counterexample));
  assert.match(model.coreContradiction??"",/Stability and freedom/);
  assert.equal(model.diamondBrief?.split("Exploration and expressive freedom").length,2);
});

test("contradictory admitted aliases cannot feed personal identity or interpretation",()=>{
 const evidence={source:"test reference",engine:"test@1",calculatedAt:"2026-11-28T12:00:00Z"};
 const p=(sign:string)=>({sign,verificationStatus:"verified",evidence});
 const access={fullNameNumerology:false,humanDesignCore:false,interpretationDepth:false};
 const result=buildClarityReadingModel({birthDate:"1990-09-17",verifiedAstrologyData:{planets:{sun:p("Virgo"),moon:p("Leo")},sun:p("Aries"),moon:p("Cancer")}},access);
 assert.equal(result.signals.some(s=>["sun","moon"].includes(s.id)),false);
 assert.equal(result.planetaryReadings?.length,0);
 assert.equal(result.diamondConnections?.length,0);
 assert.doesNotMatch(result.title,/Virgo|Aries|Leo|Cancer/);
});
test("three-source name-number reflection requires admitted sign and both calculated numbers",()=>{
 const evidence={source:"test reference",engine:"test@1",calculatedAt:"2026-11-28T12:00:00Z"};
 const p={sign:"Leo",verificationStatus:"verified",evidence};
 const input={fullBirthName:"Avery",verifiedAstrologyData:{sun:p}};
 const access={fullNameNumerology:true,humanDesignCore:false,interpretationDepth:true};
 const result=buildClarityReadingModel(input,access);
 assert.equal(result.signals.find(s=>s.id==="expression")?.value,"8");
 assert.equal(result.signals.find(s=>s.id==="soul-urge")?.value,"6");
 const bridge=result.diamondConnections?.find(c=>c.signalIds.includes("expression"));
 assert.deepEqual(bridge?.signalIds,["sun","expression","soul-urge"]);
 assert.match(bridge?.reflection??"",/Leadership and reciprocity/);
 assert.ok(bridge?.action&&bridge.counterexample);
 for(const m of [
  buildClarityReadingModel(input,{...access,fullNameNumerology:false}),
  buildClarityReadingModel({...input,fullBirthName:undefined,numerologyData:{expression:8,soulUrge:6}},access),
  buildClarityReadingModel({...input,verifiedAstrologyData:{sun:{sign:"Leo"}}},access),
  buildClarityReadingModel({...input,fullBirthName:"Lynn"},access),
 ]){
  assert.equal(m.diamondConnections?.some(c=>c.signalIds.includes("expression")),false);
 }
});
