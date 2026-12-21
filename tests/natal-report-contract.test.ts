import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { buildNatalReportPdf } from "../server/natalReportPdf.ts";
import { bindStoredEvidence } from "../server/lib/profile-birth-evidence-integrity.ts";
import {
  buildNatalReportInput,
  natalReportFilename,
} from "../server/lib/natal-report-contract.ts";

const placementEvidence = {
  source: "independent ephemeris comparison",
  engine: "test-reference@1",
  calculatedAt: "2026-09-26T18:00:00.000Z",
};

const humanDesignTrust = {
  engine: "soulcodex-hd-geocentric-v1",
  source: "Soul Codex deterministic Human Design core engine",
  calculatedAt: "2026-09-26T18:00:00.000Z",
  inputTimestampUtc: "1990-09-17T15:11:00.000Z",
  verificationReceiptId: "35474994858:human-design-repair-audit",
  independentSource: "free-human-design@1.0.1 differential verifier",
  verifiedAt: "2026-09-19T23:03:08.000Z",
};

const verifiedSun = {
  sign: "Virgo",
  verificationStatus: "verified",
  evidence: placementEvidence,
  internalCandidate: { longitude: 174.25 },
};

/** Test fixtures must carry a genuine, matching normalized input binding.
 * This supplies fixture lineage, not independent ephemeris verification. */
function withBoundChart<T extends {
  birthDate: Date; birthTime?: string | null;
  astrologyData?: Record<string, unknown>;
  humanDesignData?: Record<string, unknown>;
}>(profile: T) {
  const input = { ...profile, timezone: "America/New_York", latitude: "40.8448", longitude: "-73.8648" };
  return {
    ...input,
    ...(profile.astrologyData ? { astrologyData: bindStoredEvidence(profile.astrologyData, input) } : {}),
    ...(profile.humanDesignData ? { humanDesignData: bindStoredEvidence(profile.humanDesignData, input) } : {}),
  };
}

function verifiedProfile() {
  return withBoundChart({
    name: "Verified HD Test",
    birthDate: new Date("1990-09-17T00:00:00.000Z"),
    birthTime: "11:11",
    birthLocation: "Bronx, NY",
    astrologyData: { sun: verifiedSun },
    humanDesignData: {
      status: "verified",
      ...humanDesignTrust,
      candidate: {
        type: "Reflector",
        strategy: "Wait a lunar cycle",
        authority: "Lunar Authority",
        profile: "2/5",
      },
    } as Record<string, unknown>,
  });
}

function evidenceProfile() {
  return withBoundChart({
    name: "Evidence Test",
    birthDate: new Date("1990-09-17T00:00:00.000Z"),
    birthTime: "",
    birthLocation: "Bronx, NY",
    isPremium: true,
    astrologyData: {
      sun: verifiedSun,
      moon: {
        sign: null,
        verificationStatus: "requires_verified_birth_time",
        reason: "Birth time required for Moon sign calculation",
      },
      rising: {
        sign: null,
        verificationStatus: "requires_verified_birth_time",
        reason: "Verified birth time required for Ascendant",
      },
      // Deliberately tempting legacy values. None may leak into the report.
      moonSign: "Fake Moon",
      risingSign: "Fake Rising",
      planets: {
        mercury: { sign: "Fake Mercury", degree: 12, house: 7 },
      },
      houses: Array.from({ length: 12 }, (_, i) => ({ degree: i * 30 })),
      aspects: [{ planet1: "sun", planet2: "moon", aspect: "trine", orb: 1 }],
      northNode: { sign: "Fake Node", degree: 10, house: 3 },
      chiron: { sign: "Fake Chiron", degree: 2, house: 8 },
    },
    numerologyData: { lifePath: 9 },
    humanDesignData: {
      status: "calculated_unverified",
      candidate: { type: "Reflector", strategy: "Wait a lunar cycle" },
    },
  });
}

test("natal PDF promotes only verified astronomy and drops legacy precision", () => {
  const report = buildNatalReportInput(evidenceProfile());

  const astrology = report.astrology as any;
  assert.equal(astrology.sunSign, "Virgo");
  assert.equal(astrology.moonSign, null);
  assert.equal(astrology.risingSign, null);
  assert.deepEqual(Object.keys(astrology.planets), ["sun"]);
  assert.equal(astrology.planets.sun.degree, 24.25);
  assert.deepEqual(astrology.houses, []);
  assert.deepEqual(astrology.aspects, []);
  assert.deepEqual(report.humanDesign, {});
  assert.match(report.aiText.bigThreeMoon, /unresolved/i);
  assert.match(report.aiText.houseEmphasis, /intentionally not claimed/i);
  assert.match(report.aiText.hdInterpretation, /not independently verified/i);
});

test("truth-safe premium payload renders real PDF bytes", async () => {
  const pdf = await buildNatalReportPdf(buildNatalReportInput(evidenceProfile()));
  assert.equal(pdf.subarray(0, 4).toString("latin1"), "%PDF");
  assert.ok(pdf.length > 5_000, `expected a substantial report, got ${pdf.length} bytes`);
});

test("verified Human Design exposes only verified core fields", () => {
  const report = buildNatalReportInput(withBoundChart({
    name: "HD Test",
    birthDate: new Date("1990-09-17T00:00:00.000Z"),
    birthTime: "11:11",
    birthLocation: "Bronx, NY",
    astrologyData: {
      sun: verifiedSun,
      moon: { sign: "Leo", verificationStatus: "verified", evidence: placementEvidence, internalCandidate: { longitude: 128.5 } },
      rising: { sign: "Scorpio", verificationStatus: "verified", evidence: placementEvidence, internalCandidate: { longitude: 220 } },
    },
    humanDesignData: {
      status: "verified",
      ...humanDesignTrust,
      candidate: {
        type: "Reflector",
        strategy: "Wait a lunar cycle",
        authority: "Lunar Authority",
        profile: "2/5",
        incarnationCross: "must-not-pass-through",
      },
    },
  }));

  assert.deepEqual(report.humanDesign, {
    type: "Reflector",
    strategy: "Wait a lunar cycle",
    authority: "Lunar Authority",
    profile: "2/5",
  });
  assert.match(report.aiText.hdInterpretation, /verified trust record/i);
});

test("natal PDF rejects label-only verified astrology and Human Design", () => {
  const report = buildNatalReportInput(withBoundChart({
    name: "Trust Boundary",
    birthDate: new Date("1990-09-17T00:00:00.000Z"),
    astrologyData: {
      sun: { sign: "Virgo", verificationStatus: "verified", internalCandidate: { longitude: 174.25 } },
    },
    humanDesignData: {
      status: "verified",
      candidate: {
        type: "Reflector",
        strategy: "Wait a lunar cycle",
        authority: "Lunar Authority",
        profile: "2/5",
      },
    },
  }));

  assert.equal((report.astrology as any).sunSign, null);
  assert.deepEqual(report.humanDesign, {});
  assert.match(report.aiText.bigThreeSun, /unresolved/i);
  assert.match(report.aiText.hdInterpretation, /complete trust receipt/i);
});

test("report filenames cannot inject headers or unsafe path characters", () => {
  assert.equal(
    natalReportFilename(' Bobby\r\nContent-Type: text/html / ../ '),
    "BobbyContent_Type_texthtml_Natal_Chart_Report.pdf",
  );
});

test("production profile UI and endpoint are wired to the canonical report path", () => {
  const profilePage = readFileSync("client/src/pages/profile.tsx", "utf8");
  const downloadButton = readFileSync("client/src/components/NatalReportDownloadButton.tsx", "utf8");
  const routes = readFileSync("server/routes.ts", "utf8");

  assert.match(profilePage, /NatalReportDownloadButton/);
  assert.match(profilePage, /href=\{`\/reading\/\$\{id\}`\}/);
  assert.match(downloadButton, /\/api\/pdf\/profile\/\$\{encodeURIComponent\(profileId\)\}/);
  assert.match(downloadButton, /signature !== "%PDF"/);
  assert.match(routes, /app\.get\("\/api\/pdf\/profile\/:id"/);
  assert.match(routes, /buildNatalReportInput\(profile, \{[\s\S]*premiumAccess: tierAllowsCapability\(entitlement\.tier, "premium_exports"\)/);
  assert.doesNotMatch(routes, /authToken !== profileId/);
  assert.match(routes, /requestOwnsProfile\(req, profile\)/);
});


test("natal report withholds Human Design when verification identity is forged", () => {
  const profile = verifiedProfile();
  profile.humanDesignData = {
    ...(profile.humanDesignData as Record<string, unknown>),
    verificationReceiptId: "forged-receipt",
  };

  const report = buildNatalReportInput(profile);
  assert.deepEqual(report.humanDesign, {});
  assert.match(report.aiText.hdInterpretation, /not independently verified|intentionally omitted/i);
});

test("natal report withholds internally incoherent Human Design even with valid-looking metadata", () => {
  const profile = verifiedProfile();
  profile.humanDesignData = {
    ...(profile.humanDesignData as Record<string, unknown>),
    candidate: {
      type: "Reflector",
      strategy: "To Respond",
      authority: "Sacral Authority",
      profile: "2/5",
    },
  };

  const report = buildNatalReportInput(profile);
  assert.deepEqual(report.humanDesign, {});
});


test("legacy profile premium flag cannot authorize report premium mode", () => {
  const legacy = evidenceProfile();
  legacy.isPremium = true;

  const freeReport = buildNatalReportInput(legacy);
  const plusReport = buildNatalReportInput(legacy, { premiumAccess: true });

  assert.equal(freeReport.isPremium, false);
  assert.equal(plusReport.isPremium, true);
});

test("private natal exports reject stale saved astronomy, Human Design, and prose", () => {
  const valid = { ...verifiedProfile(), biography: "OLD NARRATIVE FIXTURE", dailyGuidance: "OLD GUIDANCE FIXTURE" };
  const matched = buildNatalReportInput(valid, { premiumAccess: true });
  assert.equal(matched.astrology.sunSign, "Virgo");
  assert.equal(matched.humanDesign.type, "Reflector");
  assert.match(matched.aiText.overview, /OLD NARRATIVE FIXTURE/);
  const changed = { ...valid, birthTime: "11:12" };
  const report = buildNatalReportInput(changed, { premiumAccess: true });
  assert.equal(report.astrology.sunSign, null);
  assert.deepEqual(report.astrology.planets, {});
  assert.deepEqual(report.humanDesign, {});
  assert.doesNotMatch(JSON.stringify(report), /OLD NARRATIVE FIXTURE|OLD GUIDANCE FIXTURE|Reflector/);
  assert.match(report.aiText.overview, /needs re-verification/);
  assert.equal(valid.astrologyData.sun, verifiedSun, "projection must not mutate saved data");
});

test("natal export recomputes Life Path and excludes private receipt envelopes", () => {
  const original = evidenceProfile();
  for (const [version, policy] of [[1, "foundation-local-numerology-v1"], [2, "foundation-local-verified-chart-v2"]] as const) {
    const receipt = { version, policy, salt: "aa".repeat(16), digest: "bb".repeat(32) };
    const contaminated = {
      ...original,
      numerologyData: { lifePath: 77, lifePathNumber: 88 },
      astrologyData: { ...original.astrologyData, verification: { generationReceipt: receipt } },
      depthInterpretation: { generationReceipt: receipt },
      synthesis: { generationReceipt: receipt },
    };
    const report = buildNatalReportInput(contaminated, { premiumAccess: true });
    assert.equal(report.astrology.numerology.lifePathNumber, 9);
    assert.match(report.aiText.whatStandsOut.join(" "), /Life Path 9 is a deterministic numerology calculation/);
    const serialized = JSON.stringify(report);
    for (const value of ["generationReceipt", receipt.policy, receipt.digest, receipt.salt]) assert.equal(serialized.includes(value), false);
    assert.doesNotMatch(serialized, /Life Path 77|Life Path 88/);
  }
});
