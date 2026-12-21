import assert from "node:assert/strict";
import test from "node:test";
import { birthEvidenceInput } from "../client/src/lib/profileBirthEvidence.ts";
import { inspectLocalNarrativeBinding, sealVerifiedLocalNarrative, VERIFIED_LOCAL_NARRATIVE_POLICY } from "../client/src/lib/localNarrativeReceipt.ts";
import { buildClarityReadingModel } from "../client/src/lib/clarityReadingModel.ts";
import { loadActiveProfile, saveActiveProfile } from "../client/src/lib/ActiveProfileRepository.ts";
import { generateOfflineCodexProfile } from "../packages/core/offline-codex/index.ts";
import {
  CURRENT_ASTROLOGY_VERIFICATION_VERSION,
  getSynthesisAstrologySign,
  getVerifiedAstrologySign,
  hasVerifiedBigThree,
  hasVerifiedFullNatalChart,
  hasVerifiedHumanDesignTrust,
  hasVerifiedSunAndMoon,
  profileNeedsOnlineVerification,
  reconcileActiveProfile,
  reconcileOfflineProfile,
  type ReconciledOfflineProfile,
} from "../client/src/lib/profileVerificationReconciliation.ts";

const local = generateOfflineCodexProfile(
  {
    name: "Robert Example",
    fullBirthName: "Robert Example",
    birthDate: "1990-09-17",
    birthTime: "11:11",
    birthLocation: "Bronx, New York",
    timezone: "America/New_York",
    latitude: "40.8448",
    longitude: "-73.8648",
  },
  {
    id: "local-robert",
    generatedAt: "2026-08-03T22:48:00.000Z",
    currentYear: 2026,
  },
);

test("new active verification invalidates prose revision but metadata-only reconciliation does not", () => {
  const active = { id: "local-revision", birthDate: "1990-09-17", foundationNarrativeRevision: 1 };
  assert.equal(reconcileActiveProfile(active, { astrologyData: {} }).foundationNarrativeRevision, undefined);
  assert.equal(reconcileActiveProfile(active, { name: "Updated name" }).foundationNarrativeRevision, 1);
});
const placementEvidence = {
  source: "independent ephemeris comparison",
  engine: "soulcodex-test-reference@1",
  calculatedAt: "2026-09-21T01:00:00.000Z",
  inputTimestamp: "1990-09-17T15:11:00.000Z",
};

const humanDesignTrust = {
  engine: "soulcodex-hd-geocentric-v1",
  source: "Soul Codex deterministic Human Design core engine",
  calculatedAt: "2026-09-21T01:00:00.000Z",
  inputTimestampUtc: "1990-09-17T15:11:00.000Z",
  verificationReceiptId: "35474994858:human-design-repair-audit",
  independentSource: "free-human-design@1.0.1 differential verifier",
  verifiedAt: "2026-09-19T23:03:08.000Z",
};


const verifiedPlanets = {
  sun: { verificationStatus: "verified", sign: "Virgo", evidence: placementEvidence },
  moon: { verificationStatus: "verified", sign: "Virgo", evidence: placementEvidence },
  mercury: { verificationStatus: "verified", sign: "Virgo", evidence: placementEvidence },
  venus: { verificationStatus: "verified", sign: "Virgo", evidence: placementEvidence },
  mars: { verificationStatus: "verified", sign: "Gemini", evidence: placementEvidence },
  jupiter: { verificationStatus: "verified", sign: "Leo", evidence: placementEvidence },
  saturn: { verificationStatus: "verified", sign: "Capricorn", evidence: placementEvidence },
  uranus: { verificationStatus: "verified", sign: "Capricorn", evidence: placementEvidence },
  neptune: { verificationStatus: "verified", sign: "Capricorn", evidence: placementEvidence },
  pluto: { verificationStatus: "verified", sign: "Scorpio", evidence: placementEvidence },
};

const zodiacSigns = [
  "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
  "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces",
] as const;


test("Human Design trust requires a complete coherent core, not provenance metadata alone", () => {
  const base = {
    status: "verified",
    type: "Reflector",
    strategy: "To Wait a Lunar Cycle",
    authority: "Lunar Authority",
    profile: "2/5",
    ...humanDesignTrust,
  };

  assert.equal(hasVerifiedHumanDesignTrust(base), true);
  assert.equal(
    hasVerifiedHumanDesignTrust({ ...base, strategy: "To Respond" }),
    false,
  );
  assert.equal(
    hasVerifiedHumanDesignTrust({ ...base, authority: "Sacral Authority" }),
    false,
  );
  assert.equal(
    hasVerifiedHumanDesignTrust({ ...base, profile: "" }),
    false,
  );
  assert.equal(
    hasVerifiedHumanDesignTrust({
      ...base,
      strategy: "Wait a lunar cycle",
    }),
    true,
  );
  assert.equal(
    hasVerifiedHumanDesignTrust({
      ...base,
      verificationReceiptId: "forged-receipt",
    }),
    false,
  );
  assert.equal(
    hasVerifiedHumanDesignTrust({
      ...base,
      independentSource: "unapproved-verifier",
    }),
    false,
  );
});

const verifiedRemote = {
  id: "remote-robert",
  name: "Robert Example",
  humanDesignData: {
    status: "verified",
    type: "Reflector",
    strategy: "Wait a lunar cycle",
    authority: "Lunar Authority",
    profile: "2/5",
    verificationReceiptId: "35474994858:human-design-repair-audit",
    ...humanDesignTrust,
  },
  astrologyData: {
    sun: { verificationStatus: "verified", sign: "Virgo", evidence: placementEvidence },
    moon: { verificationStatus: "verified", sign: "Virgo", evidence: placementEvidence },
    rising: { verificationStatus: "verified", sign: "Scorpio", evidence: placementEvidence },
    planets: verifiedPlanets,
    houseSystem: "equal",
    houses: Array.from({ length: 12 }, (_, index) => ({
      ...(() => {
        const longitude = (227.3 + index * 30) % 360;
        return {
          sign: zodiacSigns[Math.floor(longitude / 30)],
          degree: longitude % 30,
          longitude,
        };
      })(),
      house: index + 1,
      verificationStatus: "verified",
      policyId: "ASTRO-EQUAL-HOUSE-v1",
      evidenceArtifactId: "equal-house-fixture",
    })),
    midheaven: {
      verificationStatus: "verified",
      sign: "Leo",
      longitude: 148,
      degree: 28,
      policyId: "ASTRO-EQUAL-HOUSE-v1",
      evidenceArtifactId: "equal-house-fixture",
    },
    planetaryHouses: {
      sun: 11,
      moon: 10,
      mercury: 10,
      venus: 10,
      mars: 7,
      jupiter: 9,
      saturn: 3,
      uranus: 2,
      neptune: 2,
      pluto: 12,
    },
    aspects: [],
    northNode: {
      verificationStatus: "verified",
      mode: "mean",
      sign: "Aquarius",
      house: 3,
      longitude: 304.71,
      degree: 4.71,
      policyId: "ASTRO-MEAN-NODE-v1",
      evidenceArtifactId: "mean-node-fixture",
    },
    southNode: {
      verificationStatus: "verified",
      mode: "mean",
      sign: "Leo",
      house: 9,
      longitude: 124.71,
      degree: 4.71,
      policyId: "ASTRO-MEAN-NODE-v1",
      evidenceArtifactId: "mean-node-fixture",
    },
    chiron: {
      verificationStatus: "verified",
      sign: "Cancer",
      house: 9,
      longitude: 115.35,
      degree: 25.35,
      policyId: "ASTRO-CHIRON-v1",
      qualificationMethod: "live-jpl-qualified-against-swiss",
      evidenceArtifactId: "chiron-fixture",
    },
    // Legacy aliases cannot bypass the nested verification state.
    sunSign: "Aries",
    moonSign: "Gemini",
    risingSign: "Capricorn",
    verification: {
      verifiedBodies: [
        "Sun", "Moon", "Mercury", "Venus", "Mars",
        "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto", "Ascendant",
      ],
      policyId:
        "ASTRO-LONGITUDE-v1 + ASTRO-PLANET-LONGITUDE-v1 + ASTRO-ASCENDANT-v1 + ASTRO-EQUAL-HOUSE-v1 + ASTRO-ASPECT-MAJOR-v1 + ASTRO-MEAN-NODE-v1 + ASTRO-CHIRON-v1",
    },
  },
  numerologyData: local.numerologyData,
  archetypeData: {
    ...local.archetypeData,
    title: "Evidence-Cleared Guardian",
  },
};

const bigThreeOnlyRemote = {
  ...verifiedRemote,
  astrologyData: {
    sun: verifiedRemote.astrologyData.sun,
    moon: verifiedRemote.astrologyData.moon,
    rising: verifiedRemote.astrologyData.rising,
    sunSign: "Virgo",
    moonSign: "Virgo",
    risingSign: "Scorpio",
    verification: {
      verifiedBodies: ["Sun", "Moon", "Ascendant"],
      policyId: "ASTRO-LONGITUDE-v1 + ASTRO-ASCENDANT-v1",
    },
  },
};

const preAscendantRemote = {
  ...verifiedRemote,
  astrologyData: {
    ...verifiedRemote.astrologyData,
    rising: { verificationStatus: "pending_ephemeris", sign: null },
    verification: {
      verifiedBodies: ["Sun", "Moon"],
      policyId: "ASTRO-LONGITUDE-v1",
    },
  },
};

test("verified remote placements replace legacy active aliases without changing local identity", () => {
  const active = reconcileActiveProfile(
    {
      id: local.id,
      name: local.name,
      birthDate: local.birthDate,
      birthTime: local.birthTime ?? undefined,
      birthLocation: local.birthLocation,
      timezone: local.timezone,
      latitude: local.latitude ?? undefined,
      longitude: local.longitude ?? undefined,
      sunSign: local.astrologyData.sunSign,
      moonSign: local.astrologyData.moonSign,
      risingSign: local.astrologyData.risingSign,
      astrologyData: local.astrologyData,
      archetype: local.archetypeData.title,
    },
    verifiedRemote,
    "2026-08-04T04:30:00.000Z",
  );

  assert.equal(active.id, "local-robert");
  assert.equal(active.remoteId, "remote-robert");
  assert.equal(active.sunSign, "Virgo");
  assert.equal(active.moonSign, "Virgo");
  assert.equal(active.risingSign, "Scorpio");
  assert.equal(active.timezone, "America/New_York");
  assert.equal(active.archetype, "Evidence-Cleared Guardian");
  assert.equal(
    (active.confidence as Record<string, unknown>).astrologyVerificationVersion,
    CURRENT_ASTROLOGY_VERIFICATION_VERSION,
  );
});

test("malformed provenance timestamps are rejected during reconciliation", () => {
  const astrology = {
    sun: {
      verificationStatus: "verified",
      sign: "Virgo",
      evidence: { source: "reference", engine: "engine", calculatedAt: "not-a-date" },
    },
  };

  assert.equal(getVerifiedAstrologySign(astrology, "sun"), null);

  const untrustedRemote = {
    ...verifiedRemote,
    humanDesignData: {
      ...verifiedRemote.humanDesignData,
      calculatedAt: "not-a-date",
    },
  };
  const hydrated = reconcileOfflineProfile(local, untrustedRemote, "2026-09-21T02:30:00.000Z");
  assert.notEqual(hydrated.humanDesignData?.status, "verified");
  assert.equal(profileNeedsOnlineVerification(hydrated), true);
});

test("verified labels without placement provenance are rejected during reconciliation", () => {
  const astrology = {
    sun: { verificationStatus: "verified", sign: "Virgo" },
    moon: { verificationStatus: "verified", sign: "Cancer" },
    rising: { verificationStatus: "verified", sign: "Scorpio" },
  };

  assert.equal(getVerifiedAstrologySign(astrology, "sun"), null);
  assert.equal(hasVerifiedBigThree(astrology), false);
});

test("Human Design verified label without trust receipt cannot enter reconciled synthesis", () => {
  const untrustedRemote = {
    ...verifiedRemote,
    humanDesignData: {
      status: "verified",
      type: "Reflector",
      strategy: "To Wait a Lunar Cycle",
      authority: "Lunar Authority",
      profile: "2/5",
    },
  };

  const hydrated = reconcileOfflineProfile(local, untrustedRemote, "2026-09-21T02:00:00.000Z");
  assert.notEqual(hydrated.humanDesignData?.status, "verified");
  assert.equal(
    hydrated.depthInterpretation.evidence.some((entry) => entry.id === "verified.human-design.core"),
    false,
  );
  assert.equal(profileNeedsOnlineVerification(hydrated), true);
});

test("unverified nested placements never inherit populated legacy aliases", () => {
  const astrology = {
    sun: { verificationStatus: "pending_independent_verification", sign: null },
    moon: { verificationStatus: "requires_verified_birth_time", sign: null },
    rising: { verificationStatus: "pending_ephemeris", sign: null },
    sunSign: "Virgo",
    moonSign: "Scorpio",
    risingSign: "Capricorn",
  };

  assert.equal(getVerifiedAstrologySign(astrology, "sun"), null);
  assert.equal(getVerifiedAstrologySign(astrology, "moon"), null);
  assert.equal(getVerifiedAstrologySign(astrology, "rising"), null);
  assert.equal(hasVerifiedSunAndMoon(astrology), false);
  assert.equal(hasVerifiedBigThree(astrology), false);
});

test("offline profile keeps its local symbolic chart while carrying a separate verified full-natal overlay", () => {
  const hydrated = reconcileOfflineProfile(
    local,
    verifiedRemote,
    "2026-08-04T04:30:00.000Z",
  );

  assert.equal(hydrated.astrologyData.sunSign, local.astrologyData.sunSign);
  assert.equal(hydrated.verifiedAstrologyData?.sun?.verificationStatus, "verified");
  assert.equal(hydrated.verifiedAstrologyData?.moon?.verificationStatus, "verified");
  assert.equal(hydrated.verifiedAstrologyData?.moon?.sign, "Virgo");
  assert.equal(hydrated.verifiedAstrologyData?.rising?.verificationStatus, "verified");
  assert.equal(hydrated.verifiedAstrologyData?.rising?.sign, "Scorpio");
  assert.equal(hydrated.remoteSync?.remoteId, "remote-robert");
  assert.equal(hydrated.remoteSync?.status, "verified-online");
  assert.equal(
    hydrated.remoteSync?.verificationVersion,
    CURRENT_ASTROLOGY_VERIFICATION_VERSION,
  );
  assert.notEqual(hydrated.biography, local.biography);
  assert.match(hydrated.biography, /Virgo Moon/);
  assert.match(hydrated.biography, /Scorpio Rising/);
  assert.match(hydrated.biography, /Mercury in Virgo/);
  assert.match(hydrated.biography, /House 10/);
  assert.match(hydrated.biography, /Verified Human Design core: Reflector/);
  assert.ok(
    hydrated.depthInterpretation.evidence.some(
      (item) => item.id === "verified.astrology.moon" && item.provenanceStatus === "externally-verified",
    ),
  );
  assert.equal(
    hydrated.depthInterpretation.evidence.some(
      (item) => item.id === "verified.astrology.chiron",
    ),
    true,
  );
  assert.equal(
    hydrated.depthInterpretation.evidence.some(
      (item) => item.id === "verified.human-design.core",
    ),
    true,
  );
  assert.equal(
    hydrated.depthInterpretation.evidence.some(
      (item) => item.id === "offline.astrology.moon" || item.id === "offline.astrology.rising",
    ),
    false,
  );
  assert.equal(hasVerifiedBigThree(hydrated.verifiedAstrologyData), true);
  assert.equal(hasVerifiedFullNatalChart(hydrated.verifiedAstrologyData), true);
  assert.equal(profileNeedsOnlineVerification(hydrated), false);
});

test("fresh full-chart reconciliation seals the actual verified Western and Human Design reading", () => {
  const saved = reconcileOfflineProfile(local, verifiedRemote, "2026-12-21T00:01:00Z");
  const depth = saved.depthInterpretation as typeof saved.depthInterpretation & { generationReceipt?: any };
  const receipt = depth.generationReceipt;
  assert.ok(receipt);
  assert.equal(receipt.version, 2);
  assert.equal(receipt.policy, VERIFIED_LOCAL_NARRATIVE_POLICY);
  assert.match(receipt.salt, /^[a-f0-9]{32}$/);
  assert.match(receipt.digest, /^[a-f0-9]{64}$/);
  assert.doesNotMatch(JSON.stringify(receipt), /Robert Example|1990-09-17|America\/New_York|Reflector|Scorpio|equal-house-fixture/);
  assert.equal(inspectLocalNarrativeBinding(saved, depth), "matches");
  assert.equal(inspectLocalNarrativeBinding({ ...saved, humanDesignData: { ...saved.humanDesignData, definition: "UNQUALIFIED", variables: "UNQUALIFIED", incarnationCross: "UNQUALIFIED" } }, depth), "matches");
  const restored = JSON.parse(JSON.stringify(saved));
  assert.equal(inspectLocalNarrativeBinding(restored, restored.depthInterpretation), "matches");
  assert.equal(inspectLocalNarrativeBinding({ ...restored, updatedAt: "2026-12-21T01:00:00Z" }, restored.depthInterpretation), "matches");
  const reordered = Object.fromEntries(Object.entries(restored.verifiedAstrologyData).reverse());
  assert.equal(inspectLocalNarrativeBinding({ ...restored, verifiedAstrologyData: reordered }, depth), "matches");
  assert.strictEqual(sealVerifiedLocalNarrative(saved, depth), depth, "must not reseal a saved reading");
  const regenerated = reconcileOfflineProfile(saved, verifiedRemote);
  assert.notEqual((regenerated.depthInterpretation as any).generationReceipt.salt, receipt.salt);
  assert.equal(inspectLocalNarrativeBinding(regenerated, regenerated.depthInterpretation), "matches");
});

test("chart source, governed geometry, HD core, birth inputs and authored output invalidate v2 independently", () => {
  const saved = reconcileOfflineProfile(local, verifiedRemote);
  const depth = saved.depthInterpretation;
  const chart = saved.verifiedAstrologyData!;
  const hd = saved.humanDesignData!;
  for (const [label, changed] of [
    ["birth instant", { ...saved, birthTime: "11:12" }],
    ["stored binding absent", { ...saved, birthEvidenceInput: undefined }],
    ["profile identity", { ...saved, id: "local-another-profile" }],
    ["display name", { ...saved, name: "Changed Display Name" }],
    ["changed Moon", { ...saved, verifiedAstrologyData: { ...chart, moon: { ...chart.moon, sign: "Libra" } } }],
    ["changed source receipt", { ...saved, verifiedAstrologyData: { ...chart, sun: { ...chart.sun, evidence: { ...chart.sun?.evidence, calculatedAt: "2026-12-21T01:00:00Z" } } } }],
    ["changed house", { ...saved, verifiedAstrologyData: { ...chart, planetaryHouses: { ...chart.planetaryHouses, moon: 11 } } }],
    ["changed HD profile", { ...saved, humanDesignData: { ...hd, profile: "1/3" } }],
    ["changed HD receipt", { ...saved, humanDesignData: { ...hd, verificationReceiptId: "unapproved" } }],
    ["removed HD", { ...saved, humanDesignData: null }],
    ["removed chart", { ...saved, verifiedAstrologyData: undefined }],
    ["changed Life Path", { ...saved, numerologyData: { ...saved.numerologyData, lifePath: 3 } }],
    ["changed companion prose", { ...saved, biography: "STALE COMPANION MARKER", dailyGuidance: "STALE GUIDANCE MARKER" }],
  ] as const) {
    assert.equal(inspectLocalNarrativeBinding(changed, depth), "mismatch", label);
  }
  const changedDepth = { ...depth, claritySummary: { ...depth.claritySummary, summary: "A different summary" } };
  assert.equal(inspectLocalNarrativeBinding(saved, changedDepth), "mismatch");
  const changed = { ...saved, humanDesignData: { ...hd, profile: "1/3" }, biography: "STALE COMPANION MARKER" };
  const plus = buildClarityReadingModel(changed, { fullNameNumerology: true, humanDesignCore: true, interpretationDepth: true });
  assert.equal(plus.summaryProvenance?.inputBinding, "mismatch");
  assert.equal(plus.historicalSummary, depth.claritySummary.summary);
  assert.notEqual(plus.summary, plus.historicalSummary);
  assert.doesNotMatch(JSON.stringify(plus), /STALE COMPANION MARKER|"generationReceipt"|"salt"|"digest"/);
  const free = buildClarityReadingModel(changed, { fullNameNumerology: false, humanDesignCore: false, interpretationDepth: false });
  assert.equal(free.historicalSummary, undefined);
  assert.equal(free.summaryProvenance, undefined);
});

test("full Western chart can be sealed without HD; an incomplete, legacy or range narrative cannot acquire a v2 receipt", () => {
  const western = reconcileOfflineProfile(local, { ...verifiedRemote, humanDesignData: undefined });
  assert.equal(western.depthInterpretation.evidence.some(entry => entry.system === "human-design"), false);
  assert.equal(inspectLocalNarrativeBinding(western, western.depthInterpretation), "matches");
  assert.equal(inspectLocalNarrativeBinding({ ...western, humanDesignData: { status: "unavailable" } }, western.depthInterpretation), "matches");
  const partial = reconcileOfflineProfile(local, bigThreeOnlyRemote);
  assert.notEqual((partial.depthInterpretation as any).generationReceipt?.version, 2);
  assert.strictEqual(sealVerifiedLocalNarrative(partial, partial.depthInterpretation), partial.depthInterpretation);
  const { generationReceipt: _receipt, ...legacy } = western.depthInterpretation as any;
  assert.equal(inspectLocalNarrativeBinding(western, legacy), "unbound");
  assert.strictEqual(sealVerifiedLocalNarrative({ ...western, birthEvidenceInput: undefined }, legacy), legacy);
});

test("active-profile reload preserves the governed Midheaven and generates a matching current chart receipt", () => {
  const prior = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const entries = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => entries.set(key, value),
    removeItem: (key: string) => entries.delete(key),
  } });
  try {
    assert.equal(saveActiveProfile(reconcileActiveProfile(local, verifiedRemote)).success, true);
    const restored = loadActiveProfile();
    assert.equal(restored.status, "loaded");
    assert.equal(restored.profile?.astrologyData.midheaven.verificationStatus, "verified");
    const depth = restored.profile?.depthInterpretation;
    assert.equal(depth.generationReceipt.version, 2);
    assert.equal(inspectLocalNarrativeBinding(restored.profile!, depth), "matches");
    assert.equal(loadActiveProfile().profile?.depthInterpretation.generationReceipt.digest, depth.generationReceipt.digest);

    const bad = { ...verifiedRemote, astrologyData: { ...verifiedRemote.astrologyData,
      midheaven: { ...verifiedRemote.astrologyData.midheaven, longitude: 5 } } };
    assert.equal(saveActiveProfile(reconcileActiveProfile(local, bad)).success, true);
    assert.notEqual(loadActiveProfile().profile?.astrologyData.midheaven.verificationStatus, "verified");
    assert.notEqual(loadActiveProfile().profile?.depthInterpretation?.generationReceipt?.version, 2);
    const malformed = { ...verifiedRemote, astrologyData: { ...verifiedRemote.astrologyData,
      houses: [null, ...verifiedRemote.astrologyData.houses.slice(1)] as any } };
    assert.equal(hasVerifiedFullNatalChart(malformed.astrologyData), false);
    assert.equal(saveActiveProfile(reconcileActiveProfile(local, malformed)).success, true);
    assert.notEqual(loadActiveProfile().profile?.astrologyData.midheaven.verificationStatus, "verified");
  } finally {
    if (prior) Object.defineProperty(globalThis, "localStorage", prior);
    else Reflect.deleteProperty(globalThis, "localStorage");
  }
});

test("a Big Three-only snapshot refreshes when exact inputs can support the full natal contract", () => {
  const legacyHydrated = {
    ...local,
    verifiedAstrologyData: bigThreeOnlyRemote.astrologyData,
    remoteSync: {
      remoteId: "remote-robert",
      syncedAt: "2026-09-18T23:00:00.000Z",
      status: "verified-online" as const,
      verificationVersion: 2,
    },
  } satisfies ReconciledOfflineProfile;

  assert.equal(hasVerifiedBigThree(legacyHydrated.verifiedAstrologyData), true);
  assert.equal(hasVerifiedFullNatalChart(legacyHydrated.verifiedAstrologyData), false);
  assert.equal(profileNeedsOnlineVerification(legacyHydrated), true);

  const migrated = reconcileOfflineProfile(
    legacyHydrated,
    verifiedRemote,
    "2026-09-19T15:06:00.000Z",
  );
  assert.equal(hasVerifiedFullNatalChart(migrated.verifiedAstrologyData), true);
  assert.equal(migrated.remoteSync?.verificationVersion, CURRENT_ASTROLOGY_VERIFICATION_VERSION);
  assert.equal(profileNeedsOnlineVerification(migrated), false);
});

test("a v3 full natal snapshot without Mean Nodes refreshes once for the v4 contract", () => {
  const { northNode: _northNode, southNode: _southNode, ...withoutNodes } =
    verifiedRemote.astrologyData;
  const legacyHydrated = {
    ...local,
    verifiedAstrologyData: withoutNodes,
    remoteSync: {
      remoteId: "remote-robert",
      syncedAt: "2026-09-19T18:00:00.000Z",
      status: "verified-online" as const,
      verificationVersion: 3,
    },
  } satisfies ReconciledOfflineProfile;

  assert.equal(hasVerifiedBigThree(legacyHydrated.verifiedAstrologyData), true);
  assert.equal(hasVerifiedFullNatalChart(legacyHydrated.verifiedAstrologyData), false);
  assert.equal(profileNeedsOnlineVerification(legacyHydrated), true);

  const migrated = reconcileOfflineProfile(
    legacyHydrated,
    verifiedRemote,
    "2026-09-19T19:20:00.000Z",
  );
  assert.equal(hasVerifiedFullNatalChart(migrated.verifiedAstrologyData), true);
  assert.equal(migrated.remoteSync?.verificationVersion, CURRENT_ASTROLOGY_VERIFICATION_VERSION);
  assert.equal(profileNeedsOnlineVerification(migrated), false);
});

test("a v4 full natal snapshot without Chiron refreshes once for the v5 contract", () => {
  const { chiron: _chiron, ...withoutChiron } = verifiedRemote.astrologyData;
  const legacyHydrated = {
    ...local,
    verifiedAstrologyData: withoutChiron,
    remoteSync: {
      remoteId: "remote-robert",
      syncedAt: "2026-09-19T21:00:00.000Z",
      status: "verified-online" as const,
      verificationVersion: 4,
    },
  } satisfies ReconciledOfflineProfile;

  assert.equal(hasVerifiedBigThree(legacyHydrated.verifiedAstrologyData), true);
  assert.equal(hasVerifiedFullNatalChart(legacyHydrated.verifiedAstrologyData), false);
  assert.equal(profileNeedsOnlineVerification(legacyHydrated), true);

  const migrated = reconcileOfflineProfile(
    legacyHydrated,
    verifiedRemote,
    "2026-09-19T22:55:00.000Z",
  );
  assert.equal(hasVerifiedFullNatalChart(migrated.verifiedAstrologyData), true);
  assert.equal(migrated.remoteSync?.verificationVersion, CURRENT_ASTROLOGY_VERIFICATION_VERSION);
  assert.equal(profileNeedsOnlineVerification(migrated), false);
});

test("a profile synchronized before Ascendant support refreshes exactly once when raw inputs exist", () => {
  const legacyHydrated = {
    ...local,
    verifiedAstrologyData: preAscendantRemote.astrologyData,
    remoteSync: {
      remoteId: "remote-robert",
      syncedAt: "2026-08-03T23:00:00.000Z",
      status: "verified-online" as const,
    },
  } satisfies ReconciledOfflineProfile;

  assert.equal(hasVerifiedSunAndMoon(legacyHydrated.verifiedAstrologyData), true);
  assert.equal(hasVerifiedBigThree(legacyHydrated.verifiedAstrologyData), false);
  assert.equal(profileNeedsOnlineVerification(legacyHydrated), true);

  const migrated = reconcileOfflineProfile(
    legacyHydrated,
    verifiedRemote,
    "2026-08-04T04:30:00.000Z",
  );

  assert.equal(migrated.verifiedAstrologyData?.moon?.sign, "Virgo");
  assert.equal(migrated.verifiedAstrologyData?.rising?.sign, "Scorpio");
  assert.equal(
    migrated.remoteSync?.verificationVersion,
    CURRENT_ASTROLOGY_VERIFICATION_VERSION,
  );
  assert.equal(profileNeedsOnlineVerification(migrated), false);
});

test("missing exact Ascendant inputs do not create an endless migration loop", () => {
  const legacyWithoutCoordinates = {
    ...local,
    latitude: null,
    longitude: null,
    verifiedAstrologyData: preAscendantRemote.astrologyData,
    remoteSync: {
      remoteId: "remote-robert",
      syncedAt: "2026-08-03T23:00:00.000Z",
      status: "verified-online" as const,
    },
  } satisfies ReconciledOfflineProfile;

  assert.equal(hasVerifiedSunAndMoon(legacyWithoutCoordinates.verifiedAstrologyData), true);
  const boundWithoutCoordinates = { ...legacyWithoutCoordinates, birthEvidenceInput: birthEvidenceInput(legacyWithoutCoordinates) ?? undefined };
  assert.equal(profileNeedsOnlineVerification(boundWithoutCoordinates), false);
});

test("verified Human Design is reconciled into active and offline profiles", () => {
  const remoteWithHumanDesign = {
    ...verifiedRemote,
    humanDesignData: {
      status: "verified",
      type: "Reflector",
      strategy: "Wait a lunar cycle",
      authority: "Lunar Authority",
      profile: "2/5",
      verificationReceiptId: "35474994858:human-design-repair-audit",
      ...humanDesignTrust,
    },
  };

  const active = reconcileActiveProfile(
    { id: local.id, name: local.name },
    remoteWithHumanDesign,
    "2026-09-21T01:00:00.000Z",
  );
  assert.equal(active.humanDesignType, "Reflector");
  assert.equal(active.humanDesignData?.status, "verified");

  const offline = reconcileOfflineProfile(
    local,
    remoteWithHumanDesign,
    "2026-09-21T01:00:00.000Z",
  );
  assert.equal(offline.humanDesignData?.type, "Reflector");
  assert.equal(
    offline.depthInterpretation.evidence.some(
      (entry) => entry.id === "verified.human-design.core",
    ),
    true,
  );
});

test("astronomy refresh keeps saved trusted Human Design in the resulting reading", () => {
  const saved = reconcileOfflineProfile(local, verifiedRemote);
  assert.equal(hasVerifiedHumanDesignTrust(saved.humanDesignData), true);

  for (const humanDesignData of [undefined, { status: "verified", type: "Generator" }]) {
    const refreshed = reconcileOfflineProfile(saved, {
      ...verifiedRemote,
      humanDesignData,
    });
    assert.deepEqual(refreshed.humanDesignData, saved.humanDesignData);
    assert.match(refreshed.biography, /Verified Human Design core: Reflector/);
    assert.equal(refreshed.depthInterpretation.evidence.some(
      (entry) => entry.id === "verified.human-design.core",
    ), true);
  }
});

test("astronomy refresh never promotes an untrusted saved Human Design record", () => {
  const refreshed = reconcileOfflineProfile({
    ...local,
    humanDesignData: { status: "verified", type: "Reflector" },
  }, { ...verifiedRemote, humanDesignData: undefined });
  assert.equal(refreshed.depthInterpretation.evidence.some(
    (entry) => entry.id === "verified.human-design.core",
  ), false);
  assert.doesNotMatch(refreshed.biography, /Verified Human Design core:/);
});


test("partial verification preserves local metadata but never promotes legacy aliases as facts", () => {
  const active = reconcileActiveProfile(
    {
      id: "local-partial",
      birthDate: "1990-09-17",
      sunSign: "Virgo",
      moonSign: "Libra",
      risingSign: "Scorpio",
      astrologyData: {
        sunSign: "Virgo",
        moonSign: "Libra",
        risingSign: "Scorpio",
        localCandidateNote: "preserve-me",
      },
    },
    {
      astrologyData: {
        sun: { verificationStatus: "pending_independent_verification", sign: null },
        moon: { verificationStatus: "pending_ephemeris", sign: null },
        rising: { verificationStatus: "requires_verified_birth_time", sign: null },
        verification: { policyId: "ASTRO-LONGITUDE-v1" },
      },
    },
    "2026-09-27T20:40:00.000Z",
  );

  assert.equal(active.sunSign, null);
  assert.equal(active.moonSign, null);
  assert.equal(active.risingSign, null);
  assert.equal(active.astrologyData?.sunSign, null);
  assert.equal(active.astrologyData?.moonSign, null);
  assert.equal(active.astrologyData?.risingSign, null);
  // An unbound old candidate bundle must not silently acquire the new request's binding.
  assert.equal(active.astrologyData?.localCandidateNote, undefined);
});


test("stable unknown-time placements become synthesis facts while conditional placements remain branches", () => {
  const rangeEvidence = {
    resolutionMinutes: 1,
    rangeStartLocal: "1990-09-17T00:00",
    rangeEndLocal: "1990-09-17T23:59",
    timezone: "America/New_York",
    testedValues: 1440,
  };
  const astrologyData = {
    sun: {
      sign: "Virgo",
      verificationStatus: "calculated",
      evidenceState: "stable_across_range" as const,
      rangeEvidence,
    },
    moon: {
      sign: null,
      verificationStatus: "unresolved",
      evidenceState: "conditional" as const,
      rangeEvidence,
      conditionalValues: [
        { value: "Virgo", startLocalTime: "00:00", endLocalTime: "14:11" },
        { value: "Libra", startLocalTime: "14:12", endLocalTime: "23:59" },
      ],
    },
  };

  assert.equal(getVerifiedAstrologySign(astrologyData, "sun"), null);
  assert.equal(getSynthesisAstrologySign(astrologyData, "sun"), "Virgo");
  assert.equal(getSynthesisAstrologySign(astrologyData, "moon"), null);
});

test("completed unknown-time range analysis is terminal even when Moon remains conditional", () => {
  const rangeEvidence = {
    resolutionMinutes: 1,
    rangeStartLocal: "1990-09-17T00:00",
    rangeEndLocal: "1990-09-17T23:59",
    timezone: "America/New_York",
    testedValues: 1440,
  };
  const unknownLocal = {
    ...local,
    birthTime: null,
    verifiedAstrologyData: {
      sun: { sign: "Virgo", verificationStatus: "calculated", evidenceState: "stable_across_range" as const, rangeEvidence },
      moon: {
        sign: null,
        verificationStatus: "unresolved",
        evidenceState: "conditional" as const,
        rangeEvidence,
        conditionalValues: [
          { value: "Virgo", startLocalTime: "00:00", endLocalTime: "14:11" },
          { value: "Libra", startLocalTime: "14:12", endLocalTime: "23:59" },
        ],
      },
    },
  } satisfies ReconciledOfflineProfile;

  const boundRange = { ...unknownLocal, birthEvidenceInput: birthEvidenceInput(unknownLocal) ?? undefined };
  assert.equal(profileNeedsOnlineVerification(boundRange), false);
});

test("complete range-analyzed Human Design survives offline reconciliation without becoming verified", () => {
  const rangeEvidence = {
    resolutionMinutes: 1,
    rangeStartLocal: "1990-09-17T00:00",
    rangeEndLocal: "1990-09-17T23:59",
    timezone: "America/New_York",
    testedValues: 1440,
  };
  const component = (value: string, evidenceState: "stable_across_range" | "conditional" = "stable_across_range") => ({
    evidenceState,
    value: evidenceState === "stable_across_range" ? value : null,
    conditionalValues: evidenceState === "conditional" ? [
      { value, startLocalTime: "00:00", endLocalTime: "11:59" },
      { value: "Other", startLocalTime: "12:00", endLocalTime: "23:59" },
    ] : [],
    rangeEvidence,
    reason: "test",
  });
  const hdRange = {
    status: "range_analyzed",
    evidenceState: "conditional",
    components: {
      type: component("Reflector"),
      strategy: component("To Wait a Lunar Cycle"),
      authority: component("Lunar Authority"),
      profile: component("2/5", "conditional"),
      definition: component("No Definition"),
      centers: component(""),
      channels: component(""),
      gates: component("18,28"),
      incarnationCross: component("Cross", "conditional"),
    },
  };
  const hydrated = reconcileOfflineProfile(local, { humanDesignData: hdRange }, "2026-09-30T00:00:00.000Z");
  assert.equal((hydrated.humanDesignData as any)?.status, "range_analyzed");
  assert.equal(hasVerifiedHumanDesignTrust(hydrated.humanDesignData), false);
  assert.equal((hydrated.humanDesignData as any)?.components?.type?.evidenceState, "stable_across_range");
  assert.equal((hydrated.humanDesignData as any)?.components?.profile?.evidenceState, "conditional");
});

test("exact birth instant without coordinates stops retrying after planetary core verifies", () => {
  const noLocation = {
    ...local,
    latitude: null,
    longitude: null,
    verifiedAstrologyData: {
      sun: verifiedRemote.astrologyData.sun,
      moon: verifiedRemote.astrologyData.moon,
    },
  } satisfies ReconciledOfflineProfile;
  const boundNoLocation = { ...noLocation, birthEvidenceInput: birthEvidenceInput(noLocation) ?? undefined };
  assert.equal(profileNeedsOnlineVerification(boundNoLocation), false);
});

test("complete exact profile keeps retry available when natal evidence exists but HD is missing", () => {
  const hydrated = reconcileOfflineProfile(local, { astrologyData: verifiedRemote.astrologyData });
  assert.equal(hasVerifiedFullNatalChart(hydrated.verifiedAstrologyData), true);
  assert.equal(profileNeedsOnlineVerification({ ...hydrated, humanDesignData: undefined }), true);
});

test("unavailable HD response preserves a diagnostic without promoting candidate fields", () => {
  const response = { status: "unavailable", reason: "calculation_failed", type: "Pretend Reflector" };
  const hydrated = reconcileOfflineProfile(local, { humanDesignData: response });
  assert.deepEqual(hydrated.humanDesignVerificationDiagnostic, { status: "unavailable", reason: "calculation_failed" });
  assert.notEqual(hydrated.humanDesignData?.type, "Pretend Reflector");
});

test("explicit unknown time with a legacy default cannot enter the exact-instant retry branch", () => {
  const unknown = {
    ...local,
    birthTime: "12:00",
    birthTimeStatus: "unknown" as const,
    verifiedAstrologyData: verifiedRemote.astrologyData,
    humanDesignData: verifiedRemote.humanDesignData,
    remoteSync: { remoteId: "remote", syncedAt: "2026-10-07T00:00:00Z", status: "verified-online" as const, verificationVersion: CURRENT_ASTROLOGY_VERIFICATION_VERSION },
  };
  assert.equal(profileNeedsOnlineVerification(unknown), true);
});

test("local profile aliases never promote explicit uncertainty through a legacy verified status", () => {
  const base = { ...verifiedPlanets.sun };
  const rangeEvidence = { resolutionMinutes: 1, rangeStartLocal: "1990-09-17T00:00", rangeEndLocal: "1990-09-17T23:59", timezone: "America/New_York", testedValues: 1440 };
  for (const evidenceState of ["conditional", "unavailable", "stable_across_range"] as const) {
    const astrology = { sun: { ...base, evidenceState } };
    assert.equal(getVerifiedAstrologySign(astrology, "sun"), null, evidenceState);
    assert.equal(getSynthesisAstrologySign(astrology, "sun"), null, evidenceState);
  }
  const stable = { sun: { ...base, evidenceState: "stable_across_range" as const, rangeEvidence } };
  assert.equal(getVerifiedAstrologySign(stable, "sun"), null);
  assert.equal(getSynthesisAstrologySign(stable, "sun"), "Virgo");
  assert.equal(getVerifiedAstrologySign({ sun: base }, "sun"), "Virgo");
});
