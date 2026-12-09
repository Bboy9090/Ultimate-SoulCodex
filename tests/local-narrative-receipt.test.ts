import assert from "node:assert/strict";
import test from "node:test";
import { generateFoundationOfflineCodexProfile } from "../client/src/lib/foundationOfflineCodex.ts";
import { buildClarityReadingModel } from "../client/src/lib/clarityReadingModel.ts";
import { inspectLocalNarrativeBinding, LOCAL_NARRATIVE_POLICY, sealLocalNarrative } from "../client/src/lib/localNarrativeReceipt.ts";

const input = {
  name: "Receipt Fixture",
  fullBirthName: "Example Test Person",
  birthDate: "1990-09-17",
  birthTime: "11:11",
  birthLocation: "Bronx, New York",
  timezone: "America/New_York",
  latitude: "40.8448",
  longitude: "-73.8648",
};
const options = { id: "local-receipt-test", generatedAt: "2026-12-09T12:00:00Z", currentYear: 2026 };
const plus = { fullNameNumerology: true, humanDesignCore: true, interpretationDepth: true };
const free = { fullNameNumerology: false, humanDesignCore: false, interpretationDepth: false };
const generate = (includeNameNumerology = true) => generateFoundationOfflineCodexProfile(input, { ...options, includeNameNumerology });
const savedDepth = (profile: ReturnType<typeof generate>) => profile.depthInterpretation as typeof profile.depthInterpretation & {
  generationReceipt?: { version: number; policy: string; salt: string; digest: string; includeNameNumerology: boolean };
};

test("actual local synthesis emits a versioned private receipt, and JSON round trips preserve it", () => {
  const profile = generate();
  const depth = savedDepth(profile);
  const receipt = depth.generationReceipt;
  assert.ok(receipt, "new validated local synthesis must emit a receipt");
  assert.equal(receipt.version, 1);
  assert.equal(receipt.policy, LOCAL_NARRATIVE_POLICY);
  assert.match(receipt.salt, /^[a-f0-9]{32}$/);
  assert.match(receipt.digest, /^[a-f0-9]{64}$/);
  assert.doesNotMatch(JSON.stringify(receipt), /Example Test Person|1990-09-17|America\/New_York/);
  assert.equal(inspectLocalNarrativeBinding(profile, depth), "matches");
  const restored = JSON.parse(JSON.stringify(profile));
  assert.equal(inspectLocalNarrativeBinding(restored, restored.depthInterpretation), "matches");
  assert.equal(inspectLocalNarrativeBinding({ ...restored, updatedAt: "2026-12-10T12:00:00Z" }, restored.depthInterpretation), "matches");
  const reordered = Object.fromEntries(Object.entries(depth).reverse());
  assert.equal(inspectLocalNarrativeBinding(profile, reordered), "matches");
  const second = savedDepth(generate()).generationReceipt;
  assert.ok(second);
  assert.notEqual(second.salt, receipt.salt, "do not reuse a receipt salt across generations");
});

test("birth input, name, source value, profile ID, and narrative edits invalidate the receipt", () => {
  const profile = generate();
  const depth = savedDepth(profile);
  for (const changed of [
    { ...profile, birthDate: "1990-09-18" },
    { ...profile, birthTime: "11:12" },
    { ...profile, timezone: "America/Chicago" },
    { ...profile, latitude: "40.8548" },
    { ...profile, longitude: "-73.8649" },
    { ...profile, fullBirthName: "Different Example Name" },
    { ...profile, id: "local-other-receipt" },
    { ...profile, numerologyData: { ...profile.numerologyData, lifePath: 3 } },
  ]) {
    assert.equal(inspectLocalNarrativeBinding(changed, depth), "mismatch");
  }
  const changedDepth = { ...depth, claritySummary: { ...depth.claritySummary, summary: "Changed summary." } };
  assert.equal(inspectLocalNarrativeBinding(profile, changedDepth), "mismatch");
  assert.equal(inspectLocalNarrativeBinding(profile, {
    ...depth, generationReceipt: { ...depth.generationReceipt, policy: "unknown-policy" },
  }), "unsupported");
  const { generationReceipt: omitted, ...legacy } = depth;
  assert.equal(inspectLocalNarrativeBinding(profile, legacy), "unbound");
  assert.strictEqual(sealLocalNarrative(profile, depth, true), depth, "a sealed narrative must not be resealed on read");
});

test("local-only calculation policy excludes unentitled name input and supports unknown birth time", () => {
  const profile = generate(false);
  const depth = savedDepth(profile);
  assert.equal(depth.generationReceipt?.includeNameNumerology, false);
  assert.equal(inspectLocalNarrativeBinding({ ...profile, fullBirthName: "Changed unentitled name" }, depth), "matches");
  const unknown = generateFoundationOfflineCodexProfile({ ...input, birthTime: "" }, { ...options, includeNameNumerology: false });
  assert.equal(inspectLocalNarrativeBinding(unknown, unknown.depthInterpretation), "matches");
  assert.equal(inspectLocalNarrativeBinding({ ...unknown, birthTime: "11:11", birthTimeStatus: "known" }, unknown.depthInterpretation), "mismatch");
});

test("mismatched local narrative is historical, never a current Plus chapter, and is absent from Free", () => {
  const profile = generate();
  const depth = savedDepth(profile);
  const matched = buildClarityReadingModel(profile, plus);
  assert.equal(matched.summaryProvenance?.inputBinding, "matches");
  assert.equal(matched.historicalSummary, undefined);
  const historicalText = depth.claritySummary.summary;
  const changed = {
    ...profile,
    birthDate: "1990-09-18",
    biography: "STALE BIOGRAPHY MARKER",
    dailyGuidance: "STALE GUIDANCE MARKER",
    archetypeData: { ...profile.archetypeData, title: "STALE ARCHETYPE MARKER" },
  };
  const model = buildClarityReadingModel(changed, plus);
  assert.equal(model.summaryProvenance?.inputBinding, "mismatch");
  assert.equal(model.historicalSummary, historicalText);
  assert.notEqual(model.summary, historicalText);
  const { historicalSummary: history, ...current } = model;
  assert.doesNotMatch(JSON.stringify(current), /STALE BIOGRAPHY MARKER|STALE GUIDANCE MARKER|STALE ARCHETYPE MARKER/);
  assert.doesNotMatch(JSON.stringify(model), /"generationReceipt"|"digest"|"salt"/);
  const freeModel = buildClarityReadingModel(changed, free);
  assert.equal(freeModel.historicalSummary, undefined);
  assert.equal(freeModel.summaryProvenance, undefined);
  assert.doesNotMatch(JSON.stringify(freeModel), /"generationReceipt"|"digest"|"salt"/);
});
