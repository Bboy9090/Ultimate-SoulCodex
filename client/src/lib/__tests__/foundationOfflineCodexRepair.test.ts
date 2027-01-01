import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { birthEvidenceInput } from "../profileBirthEvidence";
import {
  generateFoundationOfflineCodexProfile,
  repairFoundationOfflineCodexProfile,
  FOUNDATION_NARRATIVE_REVISION,
} from "../foundationOfflineCodex";

describe("repairFoundationOfflineCodexProfile", () => {
  it("defers regeneration of a reading carrying user assessment evidence", () => {
    const generated = generateFoundationOfflineCodexProfile({
      name: "Avery Cole", birthDate: "1986-01-14", birthLocation: "Bronx, New York",
      timezone: "America/New_York",
    });
    const assessed = {
      ...generated,
      foundationNarrativeRevision: undefined,
      depthInterpretation: {
        ...generated.depthInterpretation,
        evidence: [{ ...generated.depthInterpretation.evidence[0], system: "user-stated" as const }],
      },
    };
    assert.equal(repairFoundationOfflineCodexProfile(assessed), assessed);
  });
  it("refreshes old prose with correct numerology and preserves personal metadata idempotently", () => {
    const current = generateFoundationOfflineCodexProfile({
      name: "Avery Cole", birthDate: "1986-01-14", birthLocation: "Bronx, New York",
      timezone: "America/New_York",
    }, { id: "local-revision", generatedAt: "2026-10-07T12:00:00.000Z" });
    const stale = {
      ...current,
      foundationNarrativeRevision: undefined,
      biography: "Everyone has discernment and Life Path 9.",
      assessmentMetadata: { answers: ["user supplied answer"], completedAt: "2026-10-01" },
    };
    const repaired = repairFoundationOfflineCodexProfile(stale, { repairedAt: "2026-10-07T12:30:00.000Z" });
    assert.equal(repaired.numerologyData.personalYear, 7);
    assert.equal(repaired.numerologyData.lifePath, current.numerologyData.lifePath);
    assert.equal(repaired.biography, current.biography);
    assert.equal(repaired.foundationNarrativeRevision, FOUNDATION_NARRATIVE_REVISION);
    assert.deepEqual(repaired.assessmentMetadata, stale.assessmentMetadata);
    assert.equal(repaired.id, stale.id);
    assert.equal(repaired.createdAt, stale.createdAt);
    assert.equal(repairFoundationOfflineCodexProfile(repaired), repaired);
  });

  it("migrates stale prose across a calendar-year rollover without retaining the prior personal year", () => {
    const original = generateFoundationOfflineCodexProfile({
      name: "Avery Cole", birthDate: "1986-01-14", birthLocation: "Bronx, New York",
      timezone: "America/New_York",
    }, { id: "local-rollover", generatedAt: "2026-12-31T23:59:59.000Z" });
    // The calendar-year calculation for this fixture is 1 + 5 + 1 = 7 in 2026,
    // and 1 + 5 + 2 = 8 in 2027. It must not depend on the executor's clock.
    assert.equal(original.numerologyData.personalYear, 7);
    const stale = { ...original, foundationNarrativeRevision: undefined,
      biography: original.biography };
    const repaired = repairFoundationOfflineCodexProfile(stale, {
      repairedAt: "2027-01-01T00:00:00.000Z",
    });
    assert.equal(repaired.numerologyData.personalYear, 8);
    assert.match(repaired.biography, /Personal Year 8/);
    assert.doesNotMatch(repaired.biography, /Personal Year 7/);
    assert.equal(repaired.numerologyData.lifePath, original.numerologyData.lifePath);
    assert.equal(repaired.id, original.id);
    assert.equal(repaired.createdAt, original.createdAt);
    assert.equal(repairFoundationOfflineCodexProfile(repaired, { repairedAt: "2027-01-01T00:01:00.000Z" }), repaired);
  });

  it("does not revive timed synthesis from a stored default when birth time is unknown", () => {
    const current = generateFoundationOfflineCodexProfile({
      name: "Avery Cole", birthDate: "1986-01-14", birthLocation: "Bronx, New York",
      timezone: "America/New_York",
    });
    const stale = {
      ...current,
      birthTime: "12:00",
      birthTimeStatus: "unknown" as const,
      foundationNarrativeRevision: undefined,
      verifiedAstrologyData: {
        sun: { verificationStatus: "verified", sign: "Capricorn" },
        moon: { verificationStatus: "verified", sign: "Aries" },
        rising: { verificationStatus: "verified", sign: "Leo" },
        planets: {},
      },
    };
    const repaired = repairFoundationOfflineCodexProfile(stale);
    assert.equal(repaired.depthInterpretation.evidence.some((entry) => entry.system === "astrology"), false);
    assert.doesNotMatch(repaired.biography, /Leo Rising|verified Codex/);
    assert.equal(repaired.verifiedAstrologyData, undefined);
    assert.equal(repaired.birthTimeStatus, "unknown");
    assert.equal(repairFoundationOfflineCodexProfile(repaired), repaired);
  });
  it("rebuilds stale Life Path 8 synthesis as 9 without removing verified astrology", () => {
    const generatedAt = "2026-08-21T12:00:00.000Z";
    const correct = generateFoundationOfflineCodexProfile(
      {
        name: "robert gonzalez",
        birthDate: "1990-09-17",
        birthTime: "11:11",
        birthLocation: "Bronx, New York",
        timezone: "America/New_York",
        latitude: "40.8448",
        longitude: "-73.8648",
      },
      { id: "local-test", generatedAt, currentYear: 2026 },
    );
    const stale = {
      ...correct,
      birthEvidenceInput: birthEvidenceInput(correct) ?? undefined,
      numerologyData: { ...correct.numerologyData, lifePath: 8 },
      biography: correct.biography.replace("Life Path 9", "Life Path 8"),
      verifiedAstrologyData: {
        sun: { verificationStatus: "verified", sign: "Virgo", evidence: {
          source: "independent ephemeris", engine: "test-reference@1",
          calculatedAt: "2026-08-21T12:30:00.000Z", inputTimestamp: "1990-09-17T15:11:00.000Z",
        } },
        moon: { verificationStatus: "verified", sign: "Virgo", evidence: {
          source: "independent ephemeris", engine: "test-reference@1",
          calculatedAt: "2026-08-21T12:30:00.000Z", inputTimestamp: "1990-09-17T15:11:00.000Z",
        } },
        rising: { verificationStatus: "verified", sign: "Scorpio", evidence: {
          source: "independent ascendant reference", engine: "test-ascendant@1",
          calculatedAt: "2026-08-21T12:30:00.000Z", inputTimestamp: "1990-09-17T15:11:00.000Z",
        } },
      },
    };

    const repaired = repairFoundationOfflineCodexProfile(stale, {
      repairedAt: "2026-08-21T13:00:00.000Z",
      currentYear: 2026,
    });

    assert.equal(repaired.numerologyData.lifePath, 9);
    assert.match(repaired.biography, /Life Path 9/);
    assert.match(repaired.archetypeData.description, /Life Path 9/);
    assert.deepEqual(repaired.verifiedAstrologyData, stale.verifiedAstrologyData);
  });

  it("returns an already-correct profile unchanged", () => {
    const correct = generateFoundationOfflineCodexProfile(
      {
        name: "robert gonzalez",
        birthDate: "1990-09-17",
        birthLocation: "Bronx, New York",
        timezone: "America/New_York",
      },
      { id: "local-test", generatedAt: "2026-08-21T12:00:00.000Z", currentYear: 2026 },
    );

    assert.equal(repairFoundationOfflineCodexProfile(correct), correct);
  });
});
