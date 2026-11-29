import assert from "node:assert";
import { test } from "node:test";
import {
  generateOfflineCodexProfile,
  isOfflineCodexProfile,
  validateDepthInterpretationV1,
} from "../../index.js";

const birthInput = {
  name: "Bobby Example",
  fullBirthName: "Bobby Example",
  birthDate: "1990-09-17",
  birthTime: "11:11",
  birthLocation: "Bronx, New York",
  timezone: "America/New_York",
  latitude: "40.8448",
  longitude: "-73.8648",
};

test("Offline Codex runtime", async (suite) => {
  await suite.test("generates the same profile for the same fixed inputs", () => {
    const options = {
      id: "local-fixed-profile",
      generatedAt: "2026-07-24T20:00:00.000Z",
      currentYear: 2026,
    };
    const first = generateOfflineCodexProfile(birthInput, options);
    const second = generateOfflineCodexProfile(birthInput, options);

    assert.deepStrictEqual(first, second);
    assert.equal(first.astrologyData.sunSign, "Virgo");
    assert.equal(first.astrologyData.moonSign, "");
    assert.equal(first.astrologyData.risingSign, "");
    assert.deepStrictEqual(first.astrologyData.planets, {});
    assert.deepStrictEqual(first.astrologyData.houses, []);
    assert.deepStrictEqual(first.astrologyData.aspects, []);
    assert.equal(first.astrologyData.northNode, null);
    assert.equal(first.astrologyData.southNode, null);
    assert.equal(first.astrologyData.chiron, null);
    assert.equal(first.numerologyData.lifePath, 9);
    assert.equal(first.localOnly, true);
    assert.equal(first.syncStatus, "local-only");
    assert.equal(isOfflineCodexProfile(first), true);
  });

  await suite.test("uses the canonical numerology engine for normalized names", () => {
    const accented = generateOfflineCodexProfile(
      { ...birthInput, name: "José Núñez", fullBirthName: "José Núñez" },
      {
        id: "local-canonical-numerology",
        generatedAt: "2026-07-24T20:00:00.000Z",
        currentYear: 2026,
      },
    );

    assert.equal(accented.numerologyData.lifePath, 9);
    assert.equal(accented.numerologyData.expression, 3);
    assert.equal(accented.numerologyData.soulUrge, 1);
    assert.equal(accented.numerologyData.personality, 2);
    assert.equal(accented.numerologyData.personalYear, 9);
  });

  await suite.test("produces a contract-valid evidence-linked depth interpretation", () => {
    const profile = generateOfflineCodexProfile(birthInput, {
      id: "local-depth-profile",
      generatedAt: "2026-07-24T20:00:00.000Z",
      currentYear: 2026,
    });
    const validation = validateDepthInterpretationV1(profile.depthInterpretation, {
      birthTimeStatus: "known",
    });

    assert.equal(validation.valid, true);
    assert.ok(profile.depthInterpretation.evidence.length >= 3);
    assert.ok(profile.depthInterpretation.evidence.some((item) => item.id === "offline.numerology.expression"));
    assert.ok(profile.depthInterpretation.evidence.some((item) => item.id === "offline.numerology.soul-urge"));
    assert.notEqual(profile.depthInterpretation.claritySummary.claimKind, "unavailable");
    assert.match(profile.depthInterpretation.action.summary, /define|identify|finish|state|pause|protect|choose|ground|return|teach|lead|keep|reduce/i);
  });

  await suite.test("uses Expression 1 and Soul Urge 6 as first-class contradiction evidence", () => {
    const profile = generateOfflineCodexProfile(
      { ...birthInput, name: "Bobby", fullBirthName: "Bobby" },
      {
        id: "local-name-number-tension",
        generatedAt: "2026-07-24T20:00:00.000Z",
        currentYear: 2026,
      },
    );

    assert.equal(profile.astrologyData.sunSign, "Virgo");
    assert.equal(profile.numerologyData.lifePath, 9);
    assert.equal(profile.numerologyData.expression, 1);
    assert.equal(profile.numerologyData.soulUrge, 6);
    assert.deepEqual(profile.depthInterpretation.coreContradiction.evidenceIds, [
      "offline.numerology.expression",
      "offline.numerology.soul-urge",
    ]);
    assert.match(profile.depthInterpretation.coreContradiction.explanation, /Expression 1 Independence/);
    assert.match(profile.depthInterpretation.coreContradiction.explanation, /Soul Urge 6 Responsibility/);
    assert.match(profile.depthInterpretation.coreContradiction.summary, /clear agreement/);
    assert.notEqual(profile.depthInterpretation.coreContradiction.confidence, "high");
    assert.equal(profile.depthInterpretation.coreContradiction.claimKind, "inferred");
  });

  await suite.test("degrades time-sensitive claims when birth time is unknown", () => {
    const profile = generateOfflineCodexProfile(
      { ...birthInput, birthTime: undefined },
      {
        id: "local-unknown-time",
        generatedAt: "2026-07-24T20:00:00.000Z",
        currentYear: 2026,
      },
    );

    assert.ok(profile.depthInterpretation.missingData.some((item) => item.includes("Exact birth time is unknown")));
    assert.equal(profile.depthInterpretation.evidence.some((item) => item.id === "offline.astrology.rising"), false);
    assert.equal(profile.depthInterpretation.evidence.some((item) => item.id === "offline.astrology.moon"), false);
    assert.equal(profile.depthInterpretation.evidence.some((item) => item.id === "offline.numerology.expression"), true);
    assert.equal(profile.depthInterpretation.evidence.some((item) => item.id === "offline.numerology.soul-urge"), true);
    assert.equal(profile.depthInterpretation.evidence.some((item) => item.id === "offline.astrology.sun"), false);
  });

  await suite.test("does not derive name numerology from a display name", () => {
    const profile = generateOfflineCodexProfile(
      { ...birthInput, fullBirthName: undefined },
      {
        id: "local-display-name-only",
        generatedAt: "2026-07-24T20:00:00.000Z",
        currentYear: 2026,
      },
    );
    assert.equal(profile.numerologyData.expression, null);
    assert.equal(profile.numerologyData.soulUrge, null);
    assert.equal(profile.numerologyData.personality, null);
    assert.equal(profile.numerologyData.maturity, null);
    assert.equal(profile.numerologyData.evidenceStates.expression, "unavailable");
    assert.equal(profile.depthInterpretation.evidence.some((item) => item.id === "offline.numerology.expression"), false);
  });
});
