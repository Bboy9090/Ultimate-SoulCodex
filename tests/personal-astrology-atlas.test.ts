import assert from "node:assert/strict";
import test from "node:test";
import { PERSONAL_ATLAS_HOUSE_CONTRACT, personalAtlasPlacements, personalAtlasOverview, verifiedHouseCusps } from "../client/src/lib/personalAstrologyAtlas";

const placementEvidence = {
  source: "independent ephemeris comparison",
  engine: "atlas-test-reference@1",
  calculatedAt: "2026-09-26T18:00:00.000Z",
};

function chart() {
  const zodiac=["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"];
  const houses = Array.from({ length: 12 }, (_, index) => ({
    house: index + 1,
    sign: zodiac[(index+7)%12],
    longitude: (215+index*30)%360,
    degree: 5,
    verificationStatus: "verified",
    policyId: "ASTRO-EQUAL-HOUSE-v1",
    evidenceArtifactId: "equal-house-atlas-test",
  }));
  const planets = Object.fromEntries(["sun","moon","mercury","venus","mars","jupiter","saturn","uranus","neptune","pluto"].map(key => [key, { sign: "Virgo", verificationStatus: "verified", evidence: placementEvidence, longitude: 170 }]));
  const planetaryHouses = Object.fromEntries(Object.keys(planets).map(key => [key, 11]));
  return {
    houseSystem: "equal",
    houses,
    planets,
    planetaryHouses,
    rising: { sign: "Scorpio", verificationStatus: "verified", evidence: placementEvidence, longitude: 215 },
    midheaven: { sign: "Leo", longitude: 130, verificationStatus: "verified", policyId: "ASTRO-EQUAL-HOUSE-v1", evidenceArtifactId: "equal-house-atlas-test" },
    northNode: { sign: "Aquarius", longitude: 310, house: 4, mode: "mean", verificationStatus: "verified", policyId: "ASTRO-MEAN-NODE-v1", evidenceArtifactId: "mean-node-atlas-test" },
    southNode: { sign: "Leo", longitude: 130, house: 10, mode: "mean", verificationStatus: "verified", policyId: "ASTRO-MEAN-NODE-v1", evidenceArtifactId: "mean-node-atlas-test" },
    chiron: { sign: "Cancer", longitude: 105, house: 9, verificationStatus: "verified", policyId: "ASTRO-CHIRON-v1", evidenceArtifactId: "chiron-atlas-test", qualificationMethod: "live-jpl-qualified-against-swiss" },
  };
}

test("verified Equal-house records populate a personal atlas", () => {
  const placements = personalAtlasPlacements(chart());
  assert.equal(placements.length, 15);
  assert.deepEqual(placements[0], { key: "sun", label: "Sun", sign: "Virgo", house: 11, kind: "planet" });
  assert.deepEqual(placements.find(row => row.key === "rising"), { key: "rising", label: "Ascendant / Rising", sign: "Scorpio", kind: "angle" });
  assert.deepEqual(placements.find(row => row.key === "midheaven"), { key: "midheaven", label: "Midheaven", sign: "Leo", kind: "angle" });
  assert.equal(PERSONAL_ATLAS_HOUSE_CONTRACT, "ASTRO-EQUAL-HOUSE-v1");
  assert.equal(verifiedHouseCusps(chart()).length, 12);
});

test("label-only verified placements never enter the personal atlas", () => {
  const input = chart();
  input.planets.sun = { sign: "Virgo", verificationStatus: "verified" } as any;
  input.rising = { sign: "Scorpio", verificationStatus: "verified" } as any;
  const placements = personalAtlasPlacements(input);
  assert.equal(placements.some(row => row.key === "sun"), false);
  assert.equal(placements.some(row => row.key === "rising"), false);
});

test("partial, legacy, or differently governed charts fail closed", () => {
  assert.deepEqual(personalAtlasPlacements({ ...chart(), houseSystem: "porphyry" }), []);
  const incomplete = chart(); incomplete.houses.pop();
  assert.deepEqual(personalAtlasPlacements(incomplete), []);
  const unverified = chart(); unverified.houses[2].verificationStatus = "candidate";
  assert.deepEqual(personalAtlasPlacements(unverified), []);
});

test("unverified placements and unqualified Chiron never appear", () => {
  const input = chart();
  input.planets.moon.verificationStatus = "candidate";
  input.chiron.qualificationMethod = "calculated-only";
  const placements = personalAtlasPlacements(input);
  assert.equal(placements.some(row => row.key === "moon"), false);
  assert.equal(placements.some(row => row.key === "chiron"), false);
});

test("verified records with unsupported sign labels fail closed", () => {
  const invalidPlanet = chart();
  invalidPlanet.planets.sun.sign = "Not a sign";
  assert.equal(personalAtlasPlacements(invalidPlanet).some(row => row.key === "sun"), false);

  const invalidCusp = chart();
  invalidCusp.houses[3].sign = "Ophiuchus";
  assert.deepEqual(personalAtlasPlacements(invalidCusp), []);
  assert.deepEqual(verifiedHouseCusps(invalidCusp), []);
});

test("overview preserves verified signs when houses are absent without widening sharing", () => {
  const input = chart();
  input.houses.pop();
  const rows = personalAtlasOverview(input);
  assert.equal(rows.length,11);
  assert.equal(rows.find(row=>row.key==="sun")?.sign,"Virgo");
  assert.equal(rows.find(row=>row.key==="sun")?.house,undefined);
  assert.deepEqual(personalAtlasPlacements(input),[]);
  assert.deepEqual(verifiedHouseCusps(input),[]);
});
test("overview withholds conflicting aliases and unsupported labels", () => {
  const input = chart();
  const conflicted = {...input,sun:{sign:"Libra",verificationStatus:"verified",evidence:placementEvidence}};
  assert.equal(personalAtlasOverview(conflicted).some(row=>row.key==="sun"),false);
  const malformed = {planets:{sun:{sign:"Virgo",verificationStatus:"verified"},moon:{sign:"Not a sign",verificationStatus:"verified",evidence:placementEvidence}}};
  assert.deepEqual(personalAtlasOverview(malformed),[]);
});
test("full-range stable sign is available without borrowing a house", () => {
  const input = chart();
  input.planets.sun = {sign:"Virgo",verificationStatus:"calculated",evidenceState:"stable_across_range",rangeEvidence:{resolutionMinutes:1,rangeStartLocal:"1990-09-17T00:00",rangeEndLocal:"1990-09-17T23:59",timezone:"America/New_York",testedValues:1440}} as any;
  const sun=personalAtlasOverview(input).find(row=>row.key==="sun");
  assert.equal(sun?.evidenceState,"stable_across_range");
  assert.equal(sun?.house,undefined);
  assert.equal(personalAtlasPlacements(input).some(row=>row.key==="sun"),false);
});
test("overview retains existing governed full chart and angle results", () => {
  const input=chart();
  assert.deepEqual(personalAtlasOverview(input).map(({evidenceState,...row})=>row),personalAtlasPlacements(input));
});
