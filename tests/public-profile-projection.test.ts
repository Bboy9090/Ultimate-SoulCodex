import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { buildPublicProfileProjection } from "../server/lib/public-profile-projection";
import { buildStoredBirthEvidenceInput } from "../server/lib/profile-birth-evidence-integrity";
import type { Profile } from "@shared/schema";

const verified = (sign: string) => ({
  sign,
  verificationStatus: "verified",
  provenance: {
    source: "test-fixture",
    engine: "independent-engine",
    calculatedAt: "2026-09-27T12:00:00.000Z",
  },
});

const binding = buildStoredBirthEvidenceInput({ birthDate: "1990-09-17", birthTime: "11:11", timezone: "America/New_York", latitude: "40.8448", longitude: "-73.8648" });
const profile = {
  id: "private-profile-id",
  userId: "private-user-id",
  sessionId: "private-session-id",
  name: "Private Legal Name",
  birthDate: new Date("1990-09-17T00:00:00.000Z"),
  birthTime: "11:11",
  birthLocation: "Bronx, New York",
  timezone: "America/New_York",
  latitude: "40.8448",
  longitude: "-73.8648",
  isPremium: true,
  astrologyData: {
    birthEvidenceInput: binding,
    sun: verified("Virgo"),
    moon: verified("Virgo"),
    rising: verified("Scorpio"),
    rawEvidence: { secret: "must never escape" },
  },
  numerologyData: { lifePath: 9, expression: 7, soulUrge: 4 },
  personalityData: { mbti: { type: "INTJ", responses: ["private"] } },
  archetypeData: { title: "The Builder", privatePrompt: "hidden" },
  humanDesignData: { type: "Reflector", birthEvidenceInput: binding, rawActivations: ["private"] },
  vedicAstrologyData: null,
  geneKeysData: null,
  iChingData: null,
  chineseAstrologyData: null,
  kabbalahData: null,
  mayanAstrologyData: null,
  chakraData: null,
  sacredGeometryData: null,
  runesData: null,
  sabianSymbolsData: null,
  ayurvedaData: null,
  biorhythmsData: null,
  asteroidsData: null,
  arabicPartsData: null,
  fixedStarsData: null,
  purposeStatement: "private",
  biography: "private",
  dailyGuidance: "private",
  createdAt: new Date(),
  updatedAt: new Date(),
} satisfies Profile;

test("public projection emits only explicitly selected safe fields", () => {
  const projection = buildPublicProfileProjection(profile, {
    fields: ["displayName", "sunSign", "lifePath", "archetypeTitle"],
    displayName: "Bobby",
  }, "plus");

  assert.deepEqual(projection, {
    version: 1,
    fields: {
      displayName: "Bobby",
      sunSign: "Virgo",
      lifePath: 9,
      archetypeTitle: "The Builder",
    },
  });
});

test("public projection structurally excludes private profile material", () => {
  const projection = buildPublicProfileProjection(profile, {
    fields: ["displayName", "sunSign", "moonSign", "risingSign", "lifePath", "archetypeTitle"],
    displayName: "Bobby",
  });
  const serialized = JSON.stringify(projection);

  for (const forbidden of [
    "private-profile-id",
    "private-user-id",
    "private-session-id",
    "Private Legal Name",
    "1990-09-17",
    "11:11",
    "Bronx",
    "America/New_York",
    "40.8448",
    "-73.8648",
    "responses",
    "rawEvidence",
    "rawActivations",
    "privatePrompt",
    "biography",
    "dailyGuidance",
  ]) {
    assert.equal(serialized.includes(forbidden), false, `projection leaked forbidden value: ${forbidden}`);
  }
});

test("public sharing excludes private generation receipts even with every allowed field selected", () => {
  // Deliberate private metadata fixture. Public sharing must project fields,
  // not spread any nested depth/synthesis payload.
  for (const [version, policy] of [[1, "foundation-local-numerology-v1"], [2, "foundation-local-verified-chart-v2"]] as const) {
    const receipt = { version, policy, salt: "aa".repeat(16), digest: "bb".repeat(32), includeNameNumerology: true };
    const contaminated = {
      ...profile,
      depthInterpretation: { generationReceipt: receipt, summary: "PRIVATE NARRATIVE FIXTURE" },
      synthesis: { generationReceipt: receipt },
      astrologyData: { ...profile.astrologyData, generationReceipt: receipt },
    };
    for (const tier of ["free", "plus"] as const) {
      const result = buildPublicProfileProjection(contaminated, {
        fields: ["displayName", "sunSign", "moonSign", "risingSign", "lifePath", "archetypeTitle", "comparisonChart"],
        displayName: "Share Fixture",
      }, tier);
      const baseline = buildPublicProfileProjection(profile, {
        fields: ["displayName", "sunSign", "moonSign", "risingSign", "lifePath", "archetypeTitle", "comparisonChart"],
        displayName: "Share Fixture",
      }, tier);
      assert.deepEqual(result, baseline);
      const text = JSON.stringify(result);
      for (const privateValue of ["generationReceipt", "includeNameNumerology", receipt.policy, receipt.salt, receipt.digest, "PRIVATE NARRATIVE FIXTURE"]) {
        assert.equal(text.includes(privateValue), false);
      }
    }
  }
});

test("unverified astrology never enters a public projection", () => {
  const unsafe = {
    ...profile,
    astrologyData: {
      birthEvidenceInput: binding,
      sun: { sign: "Aries", verificationStatus: "unverified" },
      moon: { sign: "Taurus", verificationStatus: "verified", provenance: { source: "", engine: "", calculatedAt: "" } },
      rising: verified("Scorpio"),
    },
  } satisfies Profile;

  assert.deepEqual(
    buildPublicProfileProjection(unsafe, { fields: ["sunSign", "moonSign", "risingSign"] }),
    { version: 1, fields: { risingSign: "Scorpio" } },
  );
});

function comparisonProfileFixture() {
  const zodiac=["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"];
  return {
    ...profile,
    astrologyData: {
      ...profile.astrologyData,
      houseSystem: "equal",
      rising: { ...verified("Scorpio"), longitude: 222 },
      houses: Array.from({length:12},(_,index)=>({
        house:index+1, sign:zodiac[(index+7)%12], longitude:(222+index*30)%360, degree:12,
        verificationStatus:"verified", policyId:"ASTRO-EQUAL-HOUSE-v1", evidenceArtifactId:"comparison-geometry-test",
      })),
      planets: {
        sun: {...verified("Virgo"),longitude:155},
        moon: {...verified("Virgo"),longitude:155},
        mars: {...verified("Scorpio"),longitude:228},
        venus: { sign: "Libra", verificationStatus: "calculated" },
      },
      planetaryHouses: { sun: 10, moon: 10, mars: 1, venus: 11 },
      northNode: {
        sign: "Taurus", longitude:48, house: 7, verificationStatus: "verified", mode: "mean",
        policyId: "ASTRO-MEAN-NODE-v1", evidenceArtifactId: "node-receipt",
      },
      southNode: {
        sign: "Scorpio", longitude:228, house: 1, verificationStatus: "verified", mode: "mean",
        policyId: "ASTRO-MEAN-NODE-v1", evidenceArtifactId: "node-receipt",
      },
      chiron: {
        sign: "Cancer", longitude:105, house: 9, verificationStatus: "verified",
        policyId: "ASTRO-CHIRON-v1", evidenceArtifactId: "chiron-receipt",
        qualificationMethod: "live-jpl-qualified-against-swiss",
      },
    },
  } satisfies Profile;

}

test("comparison chart shares only verified sign-and-house rows selected by the owner", () => {
  const comparisonProfile=comparisonProfileFixture();
  const projection = buildPublicProfileProjection(comparisonProfile, { fields: ["comparisonChart"] });
  assert.deepEqual(projection.fields.comparisonChart, [
    { key: "sun", sign: "Virgo", house: 10 },
    { key: "moon", sign: "Virgo", house: 10 },
    { key: "mars", sign: "Scorpio", house: 1 },
    { key: "northNode", sign: "Taurus", house: 7 },
    { key: "southNode", sign: "Scorpio", house: 1 },
    { key: "chiron", sign: "Cancer", house: 9 },
  ]);
  const serialized = JSON.stringify(projection);
  assert.doesNotMatch(serialized, /birthDate|birthTime|longitude|degree|evidenceArtifactId|rawEvidence/);
  assert.doesNotMatch(serialized, /venus/i);
});

test("public comparison rejects contradictory geometry without widening the disclosed fields",()=>{
  const selection={fields:["comparisonChart"] as const};
  const corrupted=comparisonProfileFixture();
  corrupted.astrologyData.planetaryHouses.sun=9;
  corrupted.astrologyData.chiron.house=8;
  const rows=buildPublicProfileProjection(corrupted,{fields:[...selection.fields]}).fields.comparisonChart;
  assert.ok(rows);
  assert.equal(rows.some(row=>row.key==="sun"||row.key==="chiron"),false);
  assert.equal(rows.some(row=>row.key==="moon"&&row.house===10),true);
  const noCusps=comparisonProfileFixture();
  noCusps.astrologyData.houses.pop();
  assert.deepEqual(buildPublicProfileProjection(noCusps,{fields:["comparisonChart"]}).fields,{});
  const aliases=comparisonProfileFixture();
  aliases.astrologyData.sun=verified("Leo");
  const result=buildPublicProfileProjection(aliases,{fields:["sunSign","comparisonChart"]});
  assert.equal(result.fields.sunSign,undefined);
  assert.equal(result.fields.comparisonChart?.some(row=>row.key==="sun"),false);
  assert.doesNotMatch(JSON.stringify(result),/longitude|degree|evidenceArtifactId|birthEvidenceInput/);
});


test("Free public projection can publish the core archetype title without deeper interpretation", () => {
  const projection = buildPublicProfileProjection(profile, {
    fields: ["displayName", "lifePath", "archetypeTitle"],
    displayName: "Bobby",
  }, "free");

  assert.deepEqual(projection, {
    version: 1,
    fields: {
      displayName: "Bobby",
      lifePath: 9,
      archetypeTitle: "The Builder",
    },
  });
});


test("share modal exposes the core archetype title without an interpretation-depth gate", () => {
  const shareModal = readFileSync(new URL("../client/src/components/ShareModal.tsx", import.meta.url), "utf8");
  assert.match(shareModal, /id: "archetypeTitle"/);
  assert.doesNotMatch(shareModal, /canShareArchetypeTitle|interpretation_depth/);
});


test("public share never publishes a legacy unbound Aries Rising or derived chart", () => {
  const old = { ...profile, astrologyData: { rising: verified("Aries"), sun: verified("Virgo") }, archetypeData: { title: "Old Aries Archetype" } } satisfies Profile;
  const result = buildPublicProfileProjection(old, { fields: ["risingSign", "sunSign", "archetypeTitle", "lifePath"] });
  assert.equal(result.fields.risingSign, undefined);
  assert.equal(result.fields.sunSign, undefined);
  assert.equal(result.fields.archetypeTitle, "Chart verification required");
  assert.equal(result.fields.lifePath, 9);
});

test("public share rejects a chart bound to a different birth time", () => {
  const changed = { ...profile, birthTime: "12:11" } satisfies Profile;
  const result = buildPublicProfileProjection(changed, { fields: ["risingSign", "sunSign", "comparisonChart"] });
  assert.deepEqual(result.fields, {});
});


test("public and Circle Life Path recomputes current birth date, never trusts stored numeric cache",()=>{
  const stale={...profile,numerologyData:{lifePath:99}};
  assert.equal(buildPublicProfileProjection(stale,{fields:["lifePath"]}).fields.lifePath,9);
  const changed={...stale,birthDate:new Date("1990-09-18T00:00:00.000Z")};
  assert.equal(buildPublicProfileProjection(changed,{fields:["lifePath"]}).fields.lifePath,1);
  for(const birthDate of [null,undefined,new Date(NaN),"1990-02-30","1990-09-17junk"]){
    assert.equal(buildPublicProfileProjection({...stale,birthDate} as Profile,{fields:["lifePath"]}).fields.lifePath,undefined);
  }
});
test("public sign rejects invalid vocabulary even when a stored placement claims verification",()=>{
  const invalid={...profile,astrologyData:{...profile.astrologyData,sun:verified("NotASign")}};
  assert.equal(buildPublicProfileProjection(invalid,{fields:["sunSign"]}).fields.sunSign,undefined);
});

test("consented sharing refuses conditional or range-stable legacy verified aliases", () => {
  const rangeEvidence = { resolutionMinutes: 1, rangeStartLocal: "1990-09-17T00:00", rangeEndLocal: "1990-09-17T23:59", timezone: "America/New_York", testedValues: 1440 };
  const snapshot = { ...profile, astrologyData: { ...profile.astrologyData,
    sun: { ...verified("Virgo"), evidenceState: "conditional" },
    moon: { ...verified("Virgo"), evidenceState: "stable_across_range", rangeEvidence },
    rising: { ...verified("Scorpio"), evidenceState: "unavailable" },
  } };
  const projection = buildPublicProfileProjection(snapshot, { fields: ["sunSign", "moonSign", "risingSign", "lifePath"] }, "plus");
  assert.deepEqual(projection.fields, { lifePath: 9 });
});
