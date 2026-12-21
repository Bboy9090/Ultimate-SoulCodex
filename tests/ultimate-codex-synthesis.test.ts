import assert from "node:assert/strict";
import test from "node:test";
import { calcExpression, calcMaturity, calcPersonality, calcSoulUrge } from "../packages/core/compute/numerology.ts";
import { buildUltimateCodexSynthesis } from "../client/src/lib/ultimateCodexSynthesis.ts";

const placementEvidence = {
  source: "independent ephemeris comparison",
  engine: "ultimate-codex-test-reference@1",
  calculatedAt: "2026-09-26T18:00:00.000Z",
};

const hdTrust = {
  engine: "soulcodex-hd-geocentric-v1",
  source: "Soul Codex deterministic Human Design core engine",
  calculatedAt: "2026-09-26T18:00:00.000Z",
  inputTimestampUtc: "1990-09-17T15:11:00.000Z",
  verificationReceiptId: "35474994858:human-design-repair-audit",
  independentSource: "free-human-design@1.0.1 differential verifier",
  verifiedAt: "2026-09-19T23:03:08.000Z",
};

function profile(moonSign = "Virgo") {
  const signs: Record<string, string> = {
    sun: "Virgo", moon: moonSign, mercury: "Virgo", venus: "Libra", mars: "Scorpio",
    jupiter: "Capricorn", saturn: "Aquarius", uranus: "Capricorn", neptune: "Capricorn", pluto: "Scorpio",
  };
  const signStart: Record<string, number> = {
    Aries:0,Taurus:30,Gemini:60,Cancer:90,Leo:120,Virgo:150,Libra:180,Scorpio:210,Sagittarius:240,Capricorn:270,Aquarius:300,Pisces:330,
  };
  const planets: Record<string, any> = {};
  const planetaryHouses: Record<string, number> = {};
  Object.keys(signs).forEach((key, index) => {
    const sign = signs[key];
    planets[key] = { verificationStatus: "verified", sign, evidence: placementEvidence, internalCandidate: { longitude: key === "sun" ? 151 : key === "mars" ? 239 : key === "pluto" ? 224 : signStart[sign] + 3 + index } };
    // Synthetic geometry fixture: cusp one is 222°, and every house is computed from that origin.
    planetaryHouses[key] = Math.floor(((planets[key].internalCandidate.longitude - 222 + 360) % 360) / 30) + 1;
  });

  const zodiac = ["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"];
  return {
    birthDate: "1990-09-17",
    fullBirthName: "Bobby Example",
    verifiedAstrologyData: {
      planets,
      planetaryHouses,
      houseSystem: "equal",
      rising: { verificationStatus: "verified", sign: "Scorpio", evidence: placementEvidence, internalCandidate: { longitude: 222 } },
      midheaven: { verificationStatus: "verified", sign: "Leo", longitude: 130, degree: 10, policyId: "ASTRO-EQUAL-HOUSE-v1", evidenceArtifactId: "equal-house-test-artifact" },
      northNode: { verificationStatus: "verified", sign: "Taurus", longitude: 48, degree: 18, house: 7, mode: "mean", policyId: "ASTRO-MEAN-NODE-v1", evidenceArtifactId: "mean-node-test-artifact" },
      southNode: { verificationStatus: "verified", sign: "Scorpio", longitude: 228, degree: 18, house: 1, mode: "mean", policyId: "ASTRO-MEAN-NODE-v1", evidenceArtifactId: "mean-node-test-artifact" },
      chiron: { verificationStatus: "verified", sign: "Cancer", longitude: 105, degree: 15, house: 9, policyId: "ASTRO-CHIRON-v1", evidenceArtifactId: "chiron-test-artifact", qualificationMethod: "live-jpl-qualified-against-swiss" },
      houses: Array.from({ length: 12 }, (_, index) => ({
        verificationStatus: "verified",
        policyId: "ASTRO-EQUAL-HOUSE-v1",
        evidenceArtifactId: "equal-house-test-artifact",
        house: index + 1,
        sign: zodiac[(index+7)%12],
        degree: 12,
        longitude: (222 + index * 30) % 360,
      })),
      aspects: [
        { planet1: "sun", planet2: "mars", aspect: "square", orb: 2, policyId: "ASTRO-ASPECT-MAJOR-v1" },
        { planet1: "mercury", planet2: "jupiter", aspect: "trine", orb: 3, policyId: "ASTRO-ASPECT-MAJOR-v1" },
      ],
    },
    numerologyData: { lifePath: 4, birthday: 1, expression: 9, soulUrge: 9, personality: 9, maturity: 9, personalYear: 9, evidenceStates: { personalYear: "verified" } },
    humanDesignData: {
      status: "verified",
      ...hdTrust,
      type: "Reflector",
      strategy: "To Wait a Lunar Cycle",
      authority: "Lunar Authority",
      profile: "2/5",
      definition: "No Definition",
      centers: { defined: [], undefined: ["Head","Ajna","Throat","G","Heart","Spleen","Solar Plexus","Sacral","Root"] },
      channels: [],
      activatedGates: [18, 28, 41],
      activations: {
        conscious: {
          sun: { gate: 18, line: 2 },
          moon: { gate: 28, line: 4 },
        },
        unconscious: {
          sun: { gate: 41, line: 5 },
        },
      },
    },
  };
}

test("Ultimate Codex detects verified stellium-style clusters and contradictions", () => {
  const result = buildUltimateCodexSynthesis(profile());
  assert.equal(result.placements.length, 10);
  assert.equal(result.houseCusps.length, 12);
  assert.equal(result.supportingPoints.length, 5);
  assert.equal(result.coverage, "complete");
  assert.ok(result.evidenceSignature.some((value) => value.startsWith("point:northNode:Taurus")));
  assert.ok(result.evidenceSignature.includes("num:birthday:8"));
  assert.ok(result.evidenceSignature.includes(`num:maturity:${calcMaturity("1990-09-17", "Bobby Example")}`));
  assert.ok(result.evidenceSignature.includes(`num:expression:${calcExpression("Bobby Example")}`));
  assert.ok(result.evidenceSignature.includes(`num:soul:${calcSoulUrge("Bobby Example")}`));
  assert.ok(result.evidenceSignature.includes(`num:personality:${calcPersonality("Bobby Example")}`));
  assert.ok(!result.evidenceSignature.some((value) => value.startsWith("num:personalYear:")));
  assert.ok(result.stelliums.some((cluster) => cluster.kind === "sign" && cluster.key === "Virgo"));
  assert.ok(result.stelliums.some((cluster) => cluster.kind === "house" && cluster.key === "10"));
  assert.ok(result.tensions.some((value) => /square/i.test(value)));
  assert.ok(result.tensions.some((value) => new RegExp(`Expression ${calcExpression("Bobby Example")}`, "i").test(value)));
  assert.match(result.codexNumber, /^\d{12}$/);
  assert.match(result.codexId, /^GCX-/);
  assert.ok(result.derivedArchetype);
  assert.match(result.derivedArchetype!, /Virgo Sun/);
  assert.match(result.derivedArchetype!, /Virgo Moon/);
  assert.match(result.derivedArchetype!, /Scorpio Rising/);
  assert.match(result.derivedArchetype!, /Reflector 2\/5/);
  assert.doesNotMatch(result.derivedArchetype!, /Refiner|Mirror|Integrator|GCX-|[A-F0-9]{4}$/);
  const sunIndex = result.identitySignature.indexOf("Virgo Sun");
  const moonIndex = result.identitySignature.indexOf("Virgo Moon");
  const risingIndex = result.identitySignature.indexOf("Scorpio Rising");
  const hdIndex = result.identitySignature.indexOf("Reflector 2/5");
  const numIndex = result.identitySignature.indexOf("Life Path 9");
  assert.ok(sunIndex >= 0 && moonIndex > sunIndex && risingIndex > moonIndex && hdIndex > risingIndex && numIndex > hdIndex);
  assert.match(result.identitySignature, /Virgo stellium/);
  assert.match(result.identitySignature, /Capricorn stellium/);
  assert.doesNotMatch(result.identitySignature, /Refiner|Mirror|Integrator|Earth emphasis/);
  assert.ok(result.systemSummary.some((row) => row.system === "Numerology" && /deterministic stable core/.test(row.status)));
  assert.ok(result.systemSummary.some((row) => row.system === "Astrocartography" && /unavailable \/ excluded/.test(row.status)));
  assert.ok(result.systemSummary.some((row) => row.system === "Palmistry" && /unavailable \/ excluded/.test(row.status)));
  assert.ok(result.systemSummary.some((row) => row.system === "Personality assessments" && /not assessed \/ excluded/.test(row.status)));
  assert.ok(result.crossSystemInsights.some((item) => item.kind === "reinforcement"));
  assert.ok(result.crossSystemInsights.some((item) => item.kind === "different-jobs"));
  assert.ok(result.crossSystemInsights.some((item) => item.kind === "experiment"));
  assert.ok(result.crossSystemInsights.every((item) => item.systems.length >= 1));
  assert.ok(result.crossSystemInsights.every((item) => item.systems.every((system) => ["Astrology", "Numerology", "Human Design"].includes(system))));
});

test("Ultimate Codex human-facing identity uses familiar labels instead of invented archetype names", () => {
  const result = buildUltimateCodexSynthesis(profile());
  assert.equal(
    result.derivedArchetype,
    "Virgo Sun · Virgo Moon · Scorpio Rising · Reflector 2/5",
  );
  assert.match(result.identitySignature, /^Virgo Sun · Virgo Moon · Scorpio Rising · Reflector 2\/5 · Life Path 9/);
  assert.doesNotMatch(result.identitySignature, /Pioneer|Anchor|Messenger|Keeper|Radiant|Refiner|Mediator|Alchemist|Seeker|Architect|Reformer|Dreamer|Mirror|Integrator/);
});

test("Ultimate Codex fingerprint changes when governed chart evidence changes", () => {
  const a = buildUltimateCodexSynthesis(profile("Virgo"));
  const b = buildUltimateCodexSynthesis(profile("Libra"));
  assert.notEqual(a.fingerprint, b.fingerprint);
  assert.notEqual(a.codexNumber, b.codexNumber);
});

test("Ultimate Codex excludes label-only verified evidence from the stable fingerprint", () => {
  const unsafe = profile();
  unsafe.verifiedAstrologyData.planets.sun = {
    verificationStatus: "verified",
    sign: "Virgo",
    internalCandidate: { longitude: 174 },
  };
  unsafe.humanDesignData = {
    status: "verified",
    type: "Reflector",
    strategy: "To Wait a Lunar Cycle",
    authority: "Lunar Authority",
    profile: "2/5",
  } as any;

  const result = buildUltimateCodexSynthesis(unsafe);
  assert.equal(result.evidenceSignature.some((value) => value.startsWith("astro:") && value.includes(":sun:")), false);
  assert.equal(result.evidenceSignature.some((value) => value.includes(":type:Reflector")), false);
  assert.ok(result.unresolved.some((value) => /Human Design/i.test(value)));
});

test("Ultimate Codex admits stable range placements but excludes conditional branches", () => {
  const rangeEvidence = {
    resolutionMinutes: 1,
    rangeStartLocal: "1990-09-17T00:00",
    rangeEndLocal: "1990-09-17T23:59",
    timezone: "America/New_York",
    testedValues: 1440,
  };
  const result = buildUltimateCodexSynthesis({
    birthDate: "1990-09-17",
    astrologyData: {
      planets: {
        sun: {
          sign: "Virgo",
          verificationStatus: "calculated",
          evidenceState: "stable_across_range",
          rangeEvidence,
        },
        moon: {
          sign: null,
          verificationStatus: "unresolved",
          evidenceState: "conditional",
          rangeEvidence,
          conditionalValues: [
            { value: "Aries", startLocalTime: "00:00", endLocalTime: "20:13" },
            { value: "Taurus", startLocalTime: "20:14", endLocalTime: "23:59" },
          ],
        },
      },
    },
    numerologyData: {},
  });

  assert.ok(result.evidenceSignature.includes("astro:stable_across_range:sun:Virgo:?:H?"));
  assert.equal(result.evidenceSignature.some((value) => value.includes(":moon:")), false);
  assert.equal(result.placements.some((placement) => placement.key === "sun" && placement.evidenceState === "stable_across_range"), true);
  assert.equal(result.placements.some((placement) => placement.key === "moon"), false);
});

test("Ultimate Codex ignores stored name numerology when full birth name is missing", () => {
  const result = buildUltimateCodexSynthesis({
    birthDate: "1990-09-17",
    numerologyData: {
      lifePath: 44,
      expression: 33,
      soulUrge: 22,
      personality: 11,
      maturity: 33,
    },
  });
  assert.ok(result.evidenceSignature.includes("num:lp:9"));
  assert.ok(result.evidenceSignature.includes("num:birthday:8"));
  assert.equal(result.evidenceSignature.some((value) => value.startsWith("num:expression:")), false);
  assert.equal(result.evidenceSignature.some((value) => value.startsWith("num:soul:")), false);
});

test("Ultimate Codex fails closed instead of manufacturing unsupported systems", () => {
  const result = buildUltimateCodexSynthesis({
    astrologyData: {},
    numerologyData: { lifePath: 9 },
    humanDesignData: { status: "calculated_unverified", type: "Reflector" },
  });
  assert.equal(result.coverage, "insufficient");
  assert.equal(result.derivedArchetype, null);
  assert.equal(result.fingerprint, null);
  assert.equal(result.codexNumber, null);
  assert.equal(result.codexId, null);
  assert.ok(result.unresolved.some((value) => /Human Design/i.test(value)));
});


test("verified Human Design gate-line activations alter the stable Codex fingerprint", () => {
  const first = profile();
  const second = profile();
  second.humanDesignData.activations.conscious.sun.line = 3;
  const a = buildUltimateCodexSynthesis(first);
  const b = buildUltimateCodexSynthesis(second);
  assert.ok(a.evidenceSignature.includes("hd:activation:conscious:sun:18.2"));
  assert.ok(b.evidenceSignature.includes("hd:activation:conscious:sun:18.3"));
  assert.notEqual(a.fingerprint, b.fingerprint);
  assert.notEqual(a.codexNumber, b.codexNumber);
});

test("unqualified Human Design Definition cannot alter Ultimate Codex stable identity", () => {
  const first = profile();
  const second = profile();
  second.humanDesignData.definition = "UNQUALIFIED-DEFINITION-SENTINEL";

  const a = buildUltimateCodexSynthesis(first);
  const b = buildUltimateCodexSynthesis(second);

  assert.equal(a.fingerprint, b.fingerprint);
  assert.equal(a.codexNumber, b.codexNumber);
  assert.equal(a.codexId, b.codexId);
  assert.deepEqual(a.evidenceSignature, b.evidenceSignature);
  assert.equal(a.evidenceSignature.some((value) => value.includes(":definition:")), false);
  assert.equal(b.evidenceSignature.some((value) => value.includes("UNQUALIFIED-DEFINITION-SENTINEL")), false);

  const aHd = a.systemSummary.find((row) => row.system === "Human Design");
  const bHd = b.systemSummary.find((row) => row.system === "Human Design");
  assert.deepEqual(aHd, bHd);
  assert.equal(String(aHd?.detail).includes("No Definition"), false);
  assert.equal(String(bHd?.detail).includes("UNQUALIFIED-DEFINITION-SENTINEL"), false);
});

test("documented numerology aliases produce the same stable Codex identity", () => {
  const canonical = profile();
  const aliased = profile();
  aliased.numerologyData = {
    lifePathNumber: aliased.numerologyData.lifePath,
    birthDay: aliased.numerologyData.birthday,
    expressionNumber: aliased.numerologyData.expression,
    soulUrgeNumber: aliased.numerologyData.soulUrge,
    personalityNumber: aliased.numerologyData.personality,
    maturityNumber: aliased.numerologyData.maturity,
    personalYearNumber: aliased.numerologyData.personalYear,
  };
  const a = buildUltimateCodexSynthesis(canonical);
  const b = buildUltimateCodexSynthesis(aliased);
  assert.equal(a.coverage, "complete");
  assert.equal(b.coverage, "complete");
  assert.equal(a.fingerprint, b.fingerprint);
  assert.equal(a.codexNumber, b.codexNumber);
});

test("verified supporting points alter the Codex fingerprint", () => {
  const first = profile();
  const second = profile();
  second.verifiedAstrologyData.northNode.sign = "Gemini";
  second.verifiedAstrologyData.northNode.longitude = 78;
  second.verifiedAstrologyData.northNode.degree = 18;
  second.verifiedAstrologyData.northNode.house = 8;
  second.verifiedAstrologyData.southNode.sign = "Sagittarius";
  second.verifiedAstrologyData.southNode.longitude = 258;
  second.verifiedAstrologyData.southNode.degree = 18;
  second.verifiedAstrologyData.southNode.house = 2;
  const a = buildUltimateCodexSynthesis(first);
  const b = buildUltimateCodexSynthesis(second);
  assert.notEqual(a.fingerprint, b.fingerprint);
  assert.notEqual(a.codexNumber, b.codexNumber);
});


test("cross-system synthesis does not over-attribute single-system evidence", () => {
  const result = buildUltimateCodexSynthesis(profile());
  assert.ok(
    result.crossSystemInsights.some((item) =>
      item.kind === "different-jobs" &&
      item.systems.includes("Astrology") &&
      item.systems.includes("Human Design")
    ),
  );
  assert.ok(
    result.crossSystemInsights.some((item) =>
      item.kind === "experiment" &&
      /lived evidence|real decision|concrete example/i.test(item.text)
    ),
  );
  assert.equal(
    result.crossSystemInsights.some((item) =>
      item.kind === "tension" &&
      /square|opposition/i.test(item.text)
    ),
    false,
    "single-system natal hard aspects must remain in the natal tension ledger rather than being mislabeled as cross-system evidence",
  );
});

test("missing numeric chart fields cannot become zero-degree geometry or zero-orb aspects", () => {
  const input = profile();
  input.verifiedAstrologyData.planets.sun = {sign:"Virgo",verificationStatus:"verified",evidence:placementEvidence,degree:null,longitude:" "};
  input.verifiedAstrologyData.planets.jupiter.internalCandidate.longitude=275;
  input.verifiedAstrologyData.aspects = [
    {planet1:"sun",planet2:"mars",aspect:"square",orb:null as any,policyId:"ASTRO-ASPECT-MAJOR-v1"},
    {planet1:"moon",planet2:"venus",aspect:"trine",orb:"" as any,policyId:"ASTRO-ASPECT-MAJOR-v1"},
    {planet1:"mercury",planet2:"jupiter",aspect:"trine",orb:0,policyId:"ASTRO-ASPECT-MAJOR-v1"},
  ];
  const result = buildUltimateCodexSynthesis(input);
  const sun = result.placements.find(row=>row.key==="sun");
  assert.equal(sun?.longitude,null);
  assert.equal(sun?.degree,null);
  assert.equal(result.aspects.length,1);
  assert.equal(result.aspects[0].orb,0);
});

test("numerology dependencies are independent and missing vowel results stay absent",()=>{
  const result=buildUltimateCodexSynthesis({birthDate:"1990-09-17",fullBirthName:"Lynn"});
  assert.ok(result.evidenceSignature.includes("num:lp:9"));
  assert.ok(result.evidenceSignature.some(value=>value.startsWith("num:expression:")));
  assert.ok(result.evidenceSignature.some(value=>value.startsWith("num:personality:")));
  assert.ok(!result.evidenceSignature.some(value=>value.startsWith("num:soul:")));
  const nameOnly=buildUltimateCodexSynthesis({birthDate:"1990-02-30",fullBirthName:"Ada"});
  assert.ok(nameOnly.evidenceSignature.includes("num:expression:6"));
  assert.ok(nameOnly.evidenceSignature.includes("num:soul:2"));
  assert.ok(!nameOnly.evidenceSignature.some(value=>value.startsWith("num:lp:")||value.startsWith("num:maturity:")));
});
test("equal element and modality counts do not create a false dominant label",()=>{
  const p=(sign:string)=>({sign,verificationStatus:"verified",evidence:placementEvidence});
  const result=buildUltimateCodexSynthesis({verifiedAstrologyData:{planets:{sun:p("Aries"),moon:p("Taurus")}}});
  assert.equal(result.dominantElement,null);
  assert.equal(result.dominantModality,null);
});
test("stored questionnaire results cannot alter birth-derived fusion",()=>{
  const base={birthDate:"1990-09-17"};
  assert.deepEqual(buildUltimateCodexSynthesis({...base,personalityData:{evidenceState:"assessed",mbti:{type:"INFP"},enneagram:{type:9}}}),buildUltimateCodexSynthesis(base));
});
test("stored aspect labels must agree with verified geometry; duplicates cannot inflate evidence",()=>{
  const input=profile();
  const valid={planet1:"sun",planet2:"mars",aspect:"square",orb:2,policyId:"ASTRO-ASPECT-MAJOR-v1"};
  input.verifiedAstrologyData.aspects=[
    valid,{...valid,planet1:"mars",planet2:"sun"},
    {...valid,orb:2.1},{...valid,aspect:"trine",orb:0},
    {...valid,planet2:"sun",aspect:"conjunction",orb:0},
    {...valid,planet2:"unknown"},
    {...valid,planet2:"moon",aspect:"conjunction",orb:3,policyId:"unapproved"},
  ];
  const result=buildUltimateCodexSynthesis(input);
  assert.deepEqual(result.aspects,[{planet1:"sun",planet2:"mars",aspect:"square",orb:2}]);
  input.verifiedAstrologyData.planets.mars.verificationStatus="candidate";
  assert.deepEqual(buildUltimateCodexSynthesis(input).aspects,[]);
});

test("conflicting admitted chart aliases are withheld, not selected by precedence",()=>{
 const input=profile();
 (input.verifiedAstrologyData as any).sun={...input.verifiedAstrologyData.planets.sun,sign:"Leo"};
 const result=buildUltimateCodexSynthesis(input);
 assert.equal(result.placements.some(p=>p.key==="sun"),false);
 assert.equal(result.aspects.some(a=>a.planet1==="sun"||a.planet2==="sun"),false);
 assert.doesNotMatch(result.identitySignature,/Sun/);
 const rootOnly=buildUltimateCodexSynthesis({verifiedAstrologyData:{sun:{sign:"Virgo",verificationStatus:"verified",evidence:placementEvidence}}});
 assert.equal(rootOnly.placements.find(p=>p.key==="sun")?.sign,"Virgo");
});
test("malformed longitudes, nondecimal orbs and coercible houses cannot create exact geometry",()=>{
 for(const value of [-1,360,511,"0x97"," ","Infinity",true]){
  const input=profile();
  input.verifiedAstrologyData.planets.sun.longitude=value;
  input.verifiedAstrologyData.planets.sun.degree=null;
  const result=buildUltimateCodexSynthesis(input);
  assert.equal(result.placements.find(p=>p.key==="sun")?.longitude,null,String(value));
  assert.equal(result.placements.find(p=>p.key==="sun")?.degree,null,String(value));
  assert.equal(result.aspects.some(a=>a.planet1==="sun"||a.planet2==="sun"),false,String(value));
 }
 const input=profile();
 (input.verifiedAstrologyData.planetaryHouses as any).sun=true;
 (input.verifiedAstrologyData.aspects[0] as any).orb="0x2";
 const result=buildUltimateCodexSynthesis(input);
 assert.equal(result.placements.find(p=>p.key==="sun")?.house,null);
 assert.equal(result.aspects.some(a=>a.planet1==="sun"||a.planet2==="sun"),false);
});
test("Personal Year is recomputed for explicit calendar year, never from cached verified labels",()=>{
 const input=profile();
 input.numerologyData.personalYear=99;
 const a=buildUltimateCodexSynthesis(input,{},2026),b=buildUltimateCodexSynthesis(input,{},2027);
 assert.match(a.systemSummary.find(r=>r.system==="Numerology")!.detail,/Personal Year 9 \(2026 calendar year/);
 assert.match(b.systemSummary.find(r=>r.system==="Numerology")!.detail,/Personal Year 1 \(2027 calendar year/);
 assert.deepEqual(a.evidenceSignature,b.evidenceSignature);
 assert.equal(a.fingerprint,b.fingerprint);
 assert.doesNotMatch(a.systemSummary.find(r=>r.system==="Numerology")!.detail,/Personal Year 99/);
});

test("technical synthesis rejects invalid cusp sets and conflicting house assignments",()=>{
 for(const corrupt of [
  (c:any)=>{c.houses[11]={...c.houses[0]};},
  (c:any)=>{c.houses[3].longitude+=1;},
  (c:any)=>{c.houses[3].degree+=1;},
  (c:any)=>{c.houses[3].evidenceArtifactId="other-receipt";},
  (c:any)=>{c.houseSystem="whole-sign";},
  (c:any)=>{delete c.houses[4];},
  (c:any)=>{c.rising.internalCandidate.longitude=223;},
 ]){
  const input=profile();corrupt(input.verifiedAstrologyData);
  const result=buildUltimateCodexSynthesis(input);
  assert.equal(result.houseCusps.length,0);
  assert.ok(result.placements.every(p=>p.house===null));
  assert.equal(result.stelliums.some(s=>s.kind==="house"),false);
  assert.notEqual(result.coverage,"complete");
  assert.equal(result.placements.length,10);
 }
 const input=profile();input.verifiedAstrologyData.planetaryHouses.sun=1;
 const result=buildUltimateCodexSynthesis(input);
 assert.equal(result.houseCusps.length,12);
 assert.equal(result.placements.find(p=>p.key==="sun")?.house,null);
 assert.notEqual(result.coverage,"complete");
});

test("supporting point degrees derive from sign-consistent admitted longitude, not stored degree", () => {
  const input = profile();
  const chart = input.verifiedAstrologyData;
  chart.midheaven.degree = 29;
  chart.chiron.degree = 0;
  const points = buildUltimateCodexSynthesis(input).supportingPoints;
  assert.equal(points.find(p => p.key === "midheaven")?.degree, 10);
  assert.equal(points.find(p => p.key === "chiron")?.degree, 15);
  assert.equal(points.find(p => p.key === "rising")?.degree, 12);
});

test("supporting point sign contradictions and malformed angles withhold exact precision", () => {
  for (const longitude of [0, 360, -1, NaN, null, "0x69", ""] as const) {
    const input = profile();
    const chart = input.verifiedAstrologyData;
    (chart.chiron as any).longitude = longitude;
    (chart.rising.internalCandidate as any).longitude = longitude;
    const result = buildUltimateCodexSynthesis(input);
    for (const key of ["rising", "chiron"] as const) {
      const point = result.supportingPoints.find(p => p.key === key);
      assert.ok(point);
      assert.equal(point.longitude, null);
      assert.equal(point.degree, null);
    }
    assert.ok(result.aspects.every(a => a.planet1 !== "chiron" && a.planet2 !== "chiron"));
  }
});

test("governed but contradictory supporting geometry cannot claim complete coverage", () => {
  const input=profile();
  input.verifiedAstrologyData.chiron.house=8;
  const result=buildUltimateCodexSynthesis(input);
  const point=result.supportingPoints.find(p=>p.key==="chiron");
  assert.equal(point?.sign,"Cancer");
  assert.equal(point?.longitude,105);
  assert.equal(point?.house,null);
  assert.notEqual(result.coverage,"complete");
  assert.equal(result.systemSummary.find(row=>row.system==="Nodes / Chiron")?.status,"unresolved");
  assert.ok(result.unresolved.some(message=>message.includes("Chiron")&&message.includes("geometry")));
});
