import assert from "node:assert/strict";
import test from "node:test";
import { buildClarityReadingModel } from "../client/src/lib/clarityReadingModel.ts";
import { getSynthesisPlacement, getVerifiedPlacement } from "../shared/placementVerification.ts";

const SIGNS = [
  "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
  "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces",
] as const;

const placementEvidence = {
  source: "independent ephemeris comparison",
  engine: "clarity-test-reference@1",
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

function verifiedChart() {
  const houses = Array.from({ length: 12 }, (_, index) => ({
    house: index + 1,
    sign: SIGNS[(index+7)%12],
    longitude: (215+index*30)%360,
    degree: 5,
    verificationStatus: "verified",
    policyId: "ASTRO-EQUAL-HOUSE-v1",
    evidenceArtifactId: "equal-house-test-artifact",
  }));
  return {
    verification: { policyId: "ASTRO-LONGITUDE-v1 + ASTRO-EQUAL-HOUSE-v1" },
    houseSystem: "equal",
    houses,
    sun: { sign: "Virgo", verificationStatus: "verified", evidence: placementEvidence, longitude: 170 },
    moon: { sign: "Cancer", verificationStatus: "verified", evidence: placementEvidence },
    rising: { sign: "Scorpio", verificationStatus: "verified", evidence: placementEvidence, longitude: 215 },
    planets: {
      sun: { sign: "Virgo", verificationStatus: "verified", evidence: placementEvidence, longitude: 170 },
    },
    planetaryHouses: { sun: 11 },
    midheaven: {
      sign: "Leo",
      longitude: 130,
      evidenceArtifactId: "equal-house-test-artifact",
      verificationStatus: "verified",
      policyId: "ASTRO-EQUAL-HOUSE-v1",
    },
    northNode: {
      sign: "Aquarius",
      longitude: 304,
      house: 3,
      mode: "mean",
      policyId: "ASTRO-MEAN-NODE-v1",
      evidenceArtifactId: "astro-mean-node-v1-test-artifact",
      verificationStatus: "verified",
    },
    southNode: {
      sign: "Leo",
      longitude: 124,
      house: 9,
      mode: "mean",
      policyId: "ASTRO-MEAN-NODE-v1",
      evidenceArtifactId: "astro-mean-node-v1-test-artifact",
      verificationStatus: "verified",
    },
    chiron: {
      sign: "Cancer",
      longitude: 105,
      house: 9,
      policyId: "ASTRO-CHIRON-v1",
      qualificationMethod: "live-jpl-qualified-against-swiss",
      evidenceArtifactId: "chiron-test-artifact",
      verificationStatus: "verified",
    },
  };
}

test("a separate overlay cannot promote status-only or malformed astrology", () => {
  const model = buildClarityReadingModel({
    verifiedAstrologyData: {
      sun: { sign: "Virgo" },
      moon: { sign: "NotASign", verificationStatus: "verified" },
      rising: { sign: "Scorpio", verificationStatus: "candidate" },
      houseSystem: "equal",
      houses: Array.from({ length: 12 }, (_, index) => ({
        house: index + 1,
        sign: "Virgo",
        verificationStatus: "verified",
      })),
    },
  });

  assert.equal(model.signals.some((signal) => signal.confidence === "verified"), false);
  assert.equal(model.signals.some((signal) => signal.id === "houses"), false);
});

test("complete policy-bearing evidence reaches the clarity inspector", () => {
  const model = buildClarityReadingModel({
    verifiedAstrologyData: verifiedChart(),
    humanDesignData: {
      status: "verified",
      type: "Reflector",
      strategy: "Wait a lunar cycle",
      authority: "Lunar Authority",
      profile: "2/5",
      ...hdTrust,
    },
  });

  for (const id of [
    "sun", "moon", "rising", "houses", "midheaven", "placement-sun",
    "north-node", "south-node", "chiron", "hd-type", "hd-authority",
  ]) {
    assert.equal(model.signals.some((signal) => signal.id === id), true, id);
  }
});

test("complete fields without the Human Design trust receipt are never labeled verified", () => {
  const model = buildClarityReadingModel({
    humanDesignData: {
      status: "verified",
      type: "Reflector",
      strategy: "Wait a lunar cycle",
      authority: "Lunar Authority",
      profile: "2/5",
    },
  });
  assert.equal(model.signals.some((signal) => signal.id.startsWith("hd-")), false);
});

test("an incomplete Human Design object is never labeled verified", () => {
  const model = buildClarityReadingModel({
    humanDesignData: { status: "verified", type: "Reflector" },
  });
  assert.equal(model.signals.some((signal) => signal.id.startsWith("hd-")), false);
});


test("primary clarity prose stays direct while technical framing remains in evidence metadata", () => {
  const model = buildClarityReadingModel({
    numerologyData: {
      expression: 6,
      soulUrge: 5,
      lifePath: 9,
    },
    archetypeData: {
      title: "The Builder",
      description: "You notice what can be improved and want the result to matter.",
      strengths: ["discernment"],
      shadows: ["over-responsibility"],
    },
  });

  const primary = [
    model.summary,
    model.visiblePattern,
    model.protectiveFunction,
    model.gift,
    model.cost,
    model.relationshipImpact,
    model.coreContradiction ?? "",
  ].join(" ");

  assert.doesNotMatch(primary, /deterministic name-number theme/i);
  assert.doesNotMatch(primary, /as symbolic interpretation/i);
  assert.doesNotMatch(primary, /the name-number layer adds/i);
  assert.match(primary, /Notice|Watch|useful question|chosen skill/i);
  assert.match(model.limitations.join(" "), /symbolic|deterministic|verified/i);
});


test("Free reading access excludes live Plus numerology and Human Design core from synthesis inputs", () => {
  const model = buildClarityReadingModel({
    birthDate: "1990-09-17",
    fullBirthName: "Robert Example",
    verifiedAstrologyData: verifiedChart(),
    humanDesignData: {
      status: "verified",
      type: "Reflector",
      strategy: "Wait a lunar cycle",
      authority: "Lunar Authority",
      profile: "2/5",
      ...hdTrust,
    },
  }, {
    fullNameNumerology: false,
    humanDesignCore: false,
  });

  assert.equal(model.signals.some((signal) => ["expression", "soul-urge"].includes(signal.id)), false);
  assert.equal(model.signals.some((signal) => signal.id.startsWith("hd-")), false);
  assert.doesNotMatch([model.visiblePattern, model.gift, model.cost, model.relationshipImpact, model.coreContradiction ?? ""].join(" "), /Expression \d|Soul Urge \d/);
});

test("qualified Human Design reading surface is limited to the currently sold core fields", () => {
  const model = buildClarityReadingModel({
    humanDesignData: {
      status: "verified",
      type: "Reflector",
      strategy: "Wait a lunar cycle",
      authority: "Lunar Authority",
      profile: "2/5",
      definition: "No Definition",
      centers: { defined: [], undefined: ["Head"] },
      channels: ["1-8"],
      activatedGates: [1, 8],
      ...hdTrust,
    },
  }, {
    fullNameNumerology: false,
    humanDesignCore: true,
  });

  for (const id of ["hd-type", "hd-strategy", "hd-authority", "hd-profile"]) {
    assert.equal(model.signals.some((signal) => signal.id === id), true, id);
  }
  for (const id of ["hd-definition", "hd-centers", "hd-channels", "hd-gates", "hd-incarnation-cross"]) {
    assert.equal(model.signals.some((signal) => signal.id === id), false, id);
  }
});

import { buildDepthChapters } from "../client/src/lib/depthEngine";

test("missing or symbolic-only protection does not produce a chapter or influence later feedback", () => {
  for (const protectiveFunction of [
    undefined,
    "Unreceipted private motive",
    { claimKind: "observed", summary: "Unreceipted private motive" },
    { claimKind: "inferred", evidenceIds: ["astro"], summary: "Unreceipted private motive" },
    { claimKind: "unavailable", evidenceIds: ["behavior"], summary: "Unreceipted private motive" },
  ]) {
    const model = buildClarityReadingModel({ birthDate: "1990-09-17", depthInterpretation: {
      protectiveFunction, evidence: [{ id: "astro", system: "astrology" }, { id: "behavior", system: "user-stated" }],
    } });
    assert.equal(model.protectiveFunctionAvailable, false);
    const chapters = buildDepthChapters(model);
    assert.equal(chapters.length, 4);
    assert.equal(chapters.some(row => row.id === "protective-function"), false);
    assert.deepEqual(buildDepthChapters(model, { "protective-function": "not-really" }), chapters);
    assert.doesNotMatch(JSON.stringify(chapters), /Unreceipted private motive|No protective function is established/);
  }
});

test("behavior-linked protection retains its chapter without leaking into Free", () => {
  const profile = { birthDate: "1990-09-17", depthInterpretation: {
    protectiveFunction: { claimKind: "inferred", evidenceIds: ["behavior"], summary: "Pausing may help preserve time to decide." },
    evidence: [{ id: "behavior", system: "user-stated" }],
  } };
  const model = buildClarityReadingModel(profile);
  assert.equal(model.protectiveFunctionAvailable, true);
  assert.equal(buildDepthChapters(model).find(row => row.id === "protective-function")?.observation, "Pausing may help preserve time to decide.");
  const free = buildClarityReadingModel(profile, { fullNameNumerology: false, humanDesignCore: false, interpretationDepth: false });
  assert.equal(free.protectiveFunctionAvailable, false);
  assert.doesNotMatch(JSON.stringify(buildDepthChapters(free)), /Pausing may help preserve time to decide/);
});


test("admitted Human Design authority and profile change the shared brief without leaking unqualified fields", () => {
  const hd = { status: "verified", type: "Reflector", strategy: "Wait a lunar cycle", authority: "Lunar Authority", profile: "2/5", ...hdTrust };
  const model = buildClarityReadingModel({ humanDesignData: hd });
  assert.match(model.diamondBrief!, /different days and environments/);
  assert.doesNotMatch(model.diamondBrief!, /2\/5|Reflector|Lunar Authority/);
  assert.equal(model.signals.find(row => row.id === "hd-profile")?.value, "2/5");
  assert.match(model.diamondBrief!, /private practice.*clarifying expectations/);
  const other = buildClarityReadingModel({ humanDesignData: { ...hd, profile: "1/3" } });
  assert.notEqual(other.diamondBrief, model.diamondBrief);
  assert.match(other.diamondBrief!, /investigation.*reversible experiments/);
  const generator = buildClarityReadingModel({ humanDesignData: { ...hd, type: "Generator", strategy: "Respond", authority: "Sacral Authority", profile: "4/6" } });
  assert.match(generator.diamondBrief!, /capacity to follow through/);
  assert.doesNotMatch(generator.diamondBrief!, /different days and environments/);
  for (const rejected of [{ ...hd, verificationReceiptId: undefined }, { ...hd, authority: "Sacral Authority" }]) {
    const result = buildClarityReadingModel({ humanDesignData: rejected });
    assert.doesNotMatch(result.diamondBrief!, /2\/5|different days and environments|Reflector/);
  }
  const restricted = buildClarityReadingModel({ humanDesignData: hd }, { fullNameNumerology: false, humanDesignCore: false, interpretationDepth: false });
  assert.doesNotMatch(restricted.diamondBrief!, /2\/5|different days and environments|Reflector/);
});


test("decision bridges combine admitted authority with actual chart or date context", () => {
  const hd = { status: "verified", type: "Reflector", strategy: "Wait a lunar cycle", authority: "Lunar Authority", profile: "2/5", ...hdTrust };
  const sun = { sign: "Virgo", verificationStatus: "verified", evidence: placementEvidence, longitude: 170 };
  const access = { fullNameNumerology: false, humanDesignCore: true, interpretationDepth: false };
  const profile = { birthDate: "1990-09-17", verifiedAstrologyData: { sun }, humanDesignData: hd };
  const model = buildClarityReadingModel(profile, access);
  assert.match(model.diamondBrief!, /Useful help does not require an immediate promise/);
  assert.deepEqual(model.diamondConnections?.find(row => row.kind === "decision reflection")?.signalIds, ["sun","life-path","hd-authority"]);
  assert.doesNotMatch(model.diamondBrief!, /Virgo|Life Path 9|Lunar Authority/);
  assert.match(model.groundedAction, /review your available time in two different settings/);
  const numberOnly = buildClarityReadingModel({ birthDate: profile.birthDate, humanDesignData: hd }, access);
  assert.match(numberOnly.diamondBrief!, /Useful help does not require an immediate promise/);
  assert.deepEqual(numberOnly.diamondConnections?.find(row => row.kind === "decision reflection")?.signalIds, ["life-path","hd-authority"]);
  assert.doesNotMatch(numberOnly.diamondBrief!, /Virgo|Life Path 9|Lunar Authority/);
  const chartOnly = buildClarityReadingModel({ verifiedAstrologyData: { sun }, humanDesignData: hd }, access);
  assert.match(chartOnly.diamondBrief!, /Useful help does not require an immediate promise/);
  assert.deepEqual(chartOnly.diamondConnections?.find(row => row.kind === "decision reflection")?.signalIds, ["sun","hd-authority"]);
  assert.doesNotMatch(chartOnly.diamondBrief!, /Virgo|Life Path 9|Lunar Authority/);
  for (const result of [
    buildClarityReadingModel({ humanDesignData: hd }, access),
    buildClarityReadingModel({ ...profile, humanDesignData: { ...hd, verificationReceiptId: undefined } }, access),
    buildClarityReadingModel(profile, { ...access, humanDesignCore: false }),
    buildClarityReadingModel({ humanDesignData: hd, verifiedAstrologyData: { sun: { sign: "Virgo" } }, numerologyData: { lifePath: 9 } }, access),
  ]) {
    assert.doesNotMatch(result.diamondBrief!, /Useful help does not require an immediate promise/);
    assert.doesNotMatch(result.groundedAction, /two different settings/);
    assert.equal(result.diamondConnections?.some(row => row.kind === "decision reflection"), false);
  }
});

test("unsupported full birth name cannot erase valid Life Path", () => {
  const access = {fullNameNumerology:true,humanDesignCore:false,interpretationDepth:true};
  const model = buildClarityReadingModel({birthDate:"1990-09-17",fullBirthName:"李"},access);
  assert.equal(String(model.signals.find(s=>s.id==="life-path")?.value),"9");
  assert.equal(model.signals.some(s=>s.id==="expression"||s.id==="soul-urge"),false);
});
test("invalid date does not erase valid independent name calculations", () => {
  const access = {fullNameNumerology:true,humanDesignCore:false,interpretationDepth:true};
  const model = buildClarityReadingModel({birthDate:"1990-02-30",fullBirthName:"Ada"},access);
  assert.equal(model.signals.some(s=>s.id==="life-path"),false);
  assert.equal(String(model.signals.find(s=>s.id==="expression")?.value),"6");
  assert.equal(String(model.signals.find(s=>s.id==="soul-urge")?.value),"2");
});

test("explicit uncertainty overrides stale verified aliases in the primary reading", () => {
  const rangeEvidence = {
    resolutionMinutes: 1, rangeStartLocal: "1990-09-17T00:00", rangeEndLocal: "1990-09-17T23:59",
    timezone: "America/New_York", testedValues: 1440,
  };
  const base = { sign: "Virgo", verificationStatus: "verified", evidence: placementEvidence, degree: 24 };
  const modelFor = (sun: object) => buildClarityReadingModel({ birthDate: "1990-09-17", verifiedAstrologyData: { sun, planets: { sun } } });
  for (const explicit of [
    { evidenceState: "conditional" },
    { evidenceState: "unavailable" },
    { evidenceState: "stable_across_range" },
    { evidenceState: "stable_across_range", rangeEvidence: { ...rangeEvidence, testedValues: 1439 } },
    { evidenceState: "unknown-to-this-client" },
  ]) {
    const model = modelFor({ ...base, ...explicit });
    assert.equal(model.signals.some(row => row.id === "sun"), false, JSON.stringify(explicit));
    assert.equal(model.planetaryReadings?.some(row => row.key === "sun"), false);
    assert.equal(model.diamondConnections?.some(row => row.signalIds.includes("sun")), false);
  }
  const stableRecord = { ...base, evidenceState: "stable_across_range" as const, rangeEvidence };
  assert.equal(getVerifiedPlacement(stableRecord), null);
  assert.equal(getSynthesisPlacement(stableRecord)?.verificationStatus, "calculated");
  assert.equal(getSynthesisPlacement(stableRecord)?.degree, undefined);
  const stable = modelFor(stableRecord);
  assert.equal(stable.signals.find(row => row.id === "sun")?.evidenceStatus, "stable-across-range");
  assert.equal(stable.planetaryReadings?.find(row => row.key === "sun")?.house, null);
  assert.equal(stable.planetaryReadings?.find(row => row.key === "sun")?.evidence, "Stable across full birth-time range · symbolic interpretation");
  assert.equal(modelFor(base).signals.find(row => row.id === "sun")?.evidenceStatus, "verified-source");
  assert.equal(modelFor({ ...base, evidenceState: "verified" }).signals.find(row => row.id === "sun")?.evidenceStatus, "verified-source");
});
