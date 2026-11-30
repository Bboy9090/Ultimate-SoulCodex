import assert from "node:assert/strict";
import test from "node:test";
import {
  generateFoundationOfflineCodexProfile,
  synthesizeVerifiedFoundationProfile,
  type VerifiedAstrologyForSynthesis,
} from "../client/src/lib/foundationOfflineCodex";

const local = generateFoundationOfflineCodexProfile(
  {
    name: "Policy Boundary",
    birthDate: "1990-09-17",
    birthTime: "11:11",
    birthLocation: "Bronx, New York",
    timezone: "America/New_York",
    latitude: "40.8448",
    longitude: "-73.8648",
  },
  {
    id: "policy-boundary",
    generatedAt: "2026-09-20T20:00:00.000Z",
    currentYear: 2026,
  },
);

test("different birth dates retain different Life Paths in rendered profile prose", () => {
  const readings = ["2000-01-01", "2000-01-02", "2000-01-03", "2000-01-04", "2000-01-05", "2000-01-06", "2000-01-07", "2000-01-08", "2000-01-09"].map((birthDate) =>
    generateFoundationOfflineCodexProfile({
      name: "Birthday Control",
      birthDate,
      birthLocation: "Bronx, New York",
      timezone: "America/New_York",
    }, { generatedAt: "2026-10-07T12:00:00.000Z", currentYear: 2026 }),
  );
  assert.equal(new Set(readings.map((reading) => reading.numerologyData.lifePath)).size, 9);
  assert.equal(readings.filter((reading) => reading.numerologyData.lifePath === 9).length, 1);
  assert.equal(new Set(readings.map((reading) => reading.depthInterpretation.claritySummary)).size, 9);
  for (const reading of readings) {
    assert.match(reading.biography, new RegExp(`Life Path ${reading.numerologyData.lifePath}\\b`));
  }
});

const hdTrust = {
  engine: "soulcodex-hd-geocentric-v1",
  source: "Soul Codex deterministic Human Design core engine",
  calculatedAt: "2026-09-20T20:00:00.000Z",
  inputTimestampUtc: "1990-09-17T15:11:00.000Z",
  verificationReceiptId: "35474994858:human-design-repair-audit",
  independentSource: "free-human-design@1.0.1 differential verifier",
  verifiedAt: "2026-09-19T23:03:08.000Z",
};

const verifiedPlanets = {
  sun: { verificationStatus: "verified", sign: "Virgo" },
  moon: { verificationStatus: "verified", sign: "Virgo" },
  mercury: { verificationStatus: "verified", sign: "Libra" },
  venus: { verificationStatus: "verified", sign: "Leo" },
  mars: { verificationStatus: "verified", sign: "Gemini" },
  jupiter: { verificationStatus: "verified", sign: "Cancer" },
  saturn: { verificationStatus: "verified", sign: "Capricorn" },
  uranus: { verificationStatus: "verified", sign: "Capricorn" },
  neptune: { verificationStatus: "verified", sign: "Capricorn" },
  pluto: { verificationStatus: "verified", sign: "Scorpio" },
} satisfies NonNullable<VerifiedAstrologyForSynthesis["planets"]>;

function chart(variant: "first" | "second"): VerifiedAstrologyForSynthesis {
  const first = variant === "first";
  return {
    sun: verifiedPlanets.sun,
    moon: verifiedPlanets.moon,
    rising: { verificationStatus: "verified", sign: "Scorpio" },
    planets: verifiedPlanets,
    planetaryHouses: Object.fromEntries(
      Object.keys(verifiedPlanets).map((key, index) => [
        key,
        first ? (index % 12) + 1 : ((index + 6) % 12) + 1,
      ]),
    ) as VerifiedAstrologyForSynthesis["planetaryHouses"],
    midheaven: {
      verificationStatus: "verified",
      sign: first ? "Leo" : "Aquarius",
    },
    northNode: {
      verificationStatus: "verified",
      sign: first ? "Aries" : "Libra",
      house: first ? 1 : 7,
      mode: "mean",
    },
    southNode: {
      verificationStatus: "verified",
      sign: first ? "Libra" : "Aries",
      house: first ? 7 : 1,
      mode: "mean",
    },
    chiron: {
      verificationStatus: "verified",
      sign: first ? "Cancer" : "Capricorn",
      house: first ? 4 : 10,
      qualificationMethod: "live-jpl-qualified-against-swiss",
    },
    aspects: [
      { planet1: "sun", planet2: "moon", aspect: "conjunction", orb: 1.25 },
      { planet1: "venus", planet2: "mars", aspect: "sextile", orb: 2.1 },
    ],
  };
}

test("verified house, angle, Node, and Chiron contracts alter supporting synthesis", () => {
  const first = synthesizeVerifiedFoundationProfile(
    local,
    chart("first"),
    "2026-09-20T20:00:00.000Z",
  );
  const second = synthesizeVerifiedFoundationProfile(
    local,
    chart("second"),
    "2026-09-20T20:00:00.000Z",
  );

  assert.notDeepEqual(first, second);

  const primaryOutput = JSON.stringify({
    biography: first.biography,
    dailyGuidance: first.dailyGuidance,
    archetypeData: first.archetypeData,
    layers: Object.fromEntries(
      Object.entries(first.depthInterpretation)
        .filter(([key]) => key !== "missingData" && key !== "evidence"),
    ),
    evidence: first.depthInterpretation.evidence,
  });
  assert.match(primaryOutput, /House [1-9]|House 1[0-2]/);
  assert.match(primaryOutput, /Midheaven|North Node|South Node|Chiron/);
  assert.equal(
    first.depthInterpretation.evidence.some((entry) =>
      /midheaven|node|chiron|house/i.test(`${entry.id} ${entry.field}`),
    ),
    true,
  );
  assert.doesNotMatch(
    first.depthInterpretation.missingData.join(" "),
    /Houses, Midheaven, and planetary-house interpretation remain withheld/i,
  );
});

test("verified Human Design core fills supported reading layers", () => {
  const result = synthesizeVerifiedFoundationProfile(
    local,
    chart("first"),
    "2026-09-20T20:00:00.000Z",
    {
      status: "verified",
      type: "Reflector",
      strategy: "Wait a lunar cycle",
      authority: "Lunar Authority",
      profile: "2/5",
      definition: "Single Definition",
      centers: { defined: ["Head", "Ajna"], undefined: ["Root"] },
      channels: ["64-47"],
      activatedGates: [64, 47],
      ...hdTrust,
    },
  );

  assert.equal(
    result.depthInterpretation.evidence.some(
      (entry) => entry.id === "verified.human-design.core",
    ),
    true,
  );
  assert.doesNotMatch(
    result.depthInterpretation.missingData.join(" "),
    /Human Design core can only be included/i,
  );
  assert.match(
    JSON.stringify(result.depthInterpretation),
    /Reflector|Lunar Authority|Wait a lunar cycle|Single Definition|64-47/,
  );
});

test("status-only Human Design never changes primary synthesis", () => {
  const baseline = synthesizeVerifiedFoundationProfile(
    local,
    chart("first"),
    "2026-09-20T20:00:00.000Z",
  );
  const spoofed = synthesizeVerifiedFoundationProfile(
    local,
    chart("first"),
    "2026-09-20T20:00:00.000Z",
    {
      status: "verified",
      type: "Reflector",
      strategy: "Wait a lunar cycle",
      authority: "Lunar Authority",
      profile: "2/5",
    },
  );

  assert.deepEqual(spoofed, baseline);
});

test("unverified Human Design never changes primary synthesis", () => {
  const baseline = synthesizeVerifiedFoundationProfile(
    local,
    chart("first"),
    "2026-09-20T20:00:00.000Z",
  );
  const candidate = synthesizeVerifiedFoundationProfile(
    local,
    chart("first"),
    "2026-09-20T20:00:00.000Z",
    {
      status: "calculated_unverified",
      type: "Manifestor",
      strategy: "Inform",
      authority: "Ego Authority",
      profile: "1/3",
    },
  );

  assert.deepEqual(candidate, baseline);
});


test("malformed legacy numerology never masquerades as Life Path 9", () => {
  const legacy = {
    ...local,
    numerologyData: {
      ...local.numerologyData,
      lifePath: 0,
      expression: 0,
      soulUrge: 0,
    },
    archetypeData: {
      ...local.archetypeData,
      description: "Legacy contaminated archetype.",
      strengths: ["humanitarian perspective"],
      shadows: ["overextending for the larger mission"],
      themes: ["Life Path 9", "completion and legacy"],
      guidance: "Finish one cycle before volunteering for another.",
    },
  };

  const result = synthesizeVerifiedFoundationProfile(
    legacy,
    chart("first"),
    "2026-09-20T20:00:00.000Z",
  );

  const primaryOutput = JSON.stringify({
    biography: result.biography,
    dailyGuidance: result.dailyGuidance,
    archetypeData: result.archetypeData,
    depthInterpretation: result.depthInterpretation,
  });

  assert.doesNotMatch(
    primaryOutput,
    /Life Path 9|completion and legacy|humanitarian perspective|overextending for the larger mission|Finish one cycle before volunteering for another/i,
  );
  assert.equal(
    result.depthInterpretation.evidence.some((entry) =>
      entry.id.startsWith("verified.numerology."),
    ),
    false,
  );
  assert.match(
    result.archetypeData.description,
    /excluded from interpretive synthesis/i,
  );
});

test("unsupported verified signs fail closed instead of inheriting Virgo language", () => {
  const invalid = chart("first");
  invalid.moon = { verificationStatus: "verified", sign: "Ophiuchus" };

  const result = synthesizeVerifiedFoundationProfile(
    local,
    invalid,
    "2026-09-20T20:00:00.000Z",
  );

  assert.deepEqual(result, {
    biography: local.biography,
    dailyGuidance: local.dailyGuidance,
    depthInterpretation: local.depthInterpretation,
    archetypeData: local.archetypeData,
  });
});

test("Midheaven narrative requires the same governed receipt as system coverage", () => {
  for (const midheaven of [
    { verificationStatus: "verified", sign: "Leo" },
    { verificationStatus: "verified", sign: "Leo", policyId: "wrong-policy", evidenceArtifactId: "receipt" },
    { verificationStatus: "verified", sign: "Leo", policyId: "ASTRO-EQUAL-HOUSE-v1", evidenceArtifactId: " " },
  ]) {
    const supplied = { ...chart("first"), midheaven };
    const result = synthesizeVerifiedFoundationProfile(local, supplied);
    assert.equal(result.depthInterpretation.evidence.some(row => row.field === "midheaven" || row.field === "chartGeometrySignature"), false);
    assert.doesNotMatch(result.biography, /Midheaven Leo|Leo Midheaven|Leo MC/);
    assert.equal(supplied.midheaven.sign, "Leo", "narrative projection preserves source input");
  }
  const valid = { ...chart("first"), midheaven: { verificationStatus: "verified", sign: "Leo", policyId: "ASTRO-EQUAL-HOUSE-v1", evidenceArtifactId: "test-mc-receipt" } };
  const result = synthesizeVerifiedFoundationProfile(local, valid);
  assert.ok(result.depthInterpretation.evidence.some(row => row.field === "midheaven"));
  assert.match(result.biography, /Midheaven Leo/);
});


import { buildClarityReadingModel } from "../client/src/lib/clarityReadingModel";
import { buildUltimateCodexSynthesis } from "../client/src/lib/ultimateCodexSynthesis";
import { registryEntry } from "../shared/system-registry";

test("stored legacy expansion content and self-asserted qualification do not alter either reading surface", () => {
  const base = { birthDate: "2000-01-01" };
  const injected = { ...base,
    chineseAstrologyData: { qualified: true, dayMaster: "EXCLUDED_BAZI" },
    vedicAstrologyData: { qualified: true, sunSign: "EXCLUDED_VEDIC" },
    geneKeysData: { qualified: true, licensed: true, purpose: "EXCLUDED_GENE_KEYS", currentLevel: "EXCLUDED_SPIRITUAL_RANK" },
    iChingData: { qualified: true, birthHexagram: "EXCLUDED_HEXAGRAM" },
  };
  for (const access of [
    { fullNameNumerology: false, humanDesignCore: false, interpretationDepth: false, humanDesignDetails: false },
    { fullNameNumerology: true, humanDesignCore: true, interpretationDepth: true, humanDesignDetails: true },
  ]) {
    assert.deepEqual(buildClarityReadingModel(injected, access), buildClarityReadingModel(base, access));
    assert.deepEqual(buildUltimateCodexSynthesis(injected, access), buildUltimateCodexSynthesis(base, access));
  }
  for (const id of ["chinese-astrology", "vedic-astrology", "gene-keys", "i-ching", "astrocartography"]) {
    assert.equal(registryEntry(id)?.state, "unavailable");
    assert.equal(registryEntry(id)?.mayInfluenceUltimateCodex, false);
  }
});
