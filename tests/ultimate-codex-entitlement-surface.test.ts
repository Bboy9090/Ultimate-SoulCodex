import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const systems = readFileSync(new URL("../client/src/pages/SystemsDetailsPage.tsx", import.meta.url), "utf8");
const constellation = readFileSync(new URL("../client/src/components/NumerologyConstellation.tsx", import.meta.url), "utf8");
const offline = readFileSync(new URL("../client/src/pages/offline-profile.tsx", import.meta.url), "utf8");

test("Systems inspector passes current entitlement into combined synthesis", () => {
  assert.match(systems, /useProductAccess\(\)/);
  assert.match(systems, /tierAllowsCapability\(tier, "full_name_numerology"\)/);
  assert.match(systems, /tierAllowsCapability\(tier, "human_design_depth"\)/);
  assert.match(systems, /buildUltimateCodexSynthesis\(profile, \{[\s\S]*fullNameNumerology: canSeeFullNumerology[\s\S]*humanDesignCore: canSeeHumanDesignCore/);
  assert.match(systems, /<NumerologyConstellation[^>]*allowName=\{canSeeFullNumerology\}/);
  assert.match(constellation, /key:"expression",label:"Expression",nameBased:true/);
  assert.match(constellation, /const locked=Boolean\(slot\.nameBased&&!allowName\)/);
  assert.match(constellation, /const value=!locked&&numberValid\(values\[slot\.key\]\)\?values\[slot\.key\]:null/);
  assert.match(systems, /humanDesignVerified && canSeeHumanDesignCore/);
  assert.match(systems, /tierAllowsCapability\(tier, "human_design_depth"\)/);
});

test("Offline profile passes current entitlement into cached-profile synthesis", () => {
  assert.match(offline, /useProductAccess\(\)/);
  assert.match(offline, /tierAllowsCapability\(tier, "full_name_numerology"\)/);
  assert.match(offline, /tierAllowsCapability\(tier, "human_design_depth"\)/);
  assert.match(offline, /buildUltimateCodexSynthesis\(reconciledProfile \?\? \{\}, \{[\s\S]*fullNameNumerology: canSeeFullNumerology[\s\S]*humanDesignCore: canSeeHumanDesignCore/);
  assert.match(offline, /canSeeFullNumerology \? numerology\.expression : "Soul Codex\+"/);
  assert.match(offline, /tierAllowsCapability\(tier, "human_design_core"\)/);
});


test("Offline biography and guidance use the current entitlement-scoped reading model", () => {
  assert.match(offline, /currentReading = canSeeInterpretationDepth \|\| canSeeFullNumerology/);
  assert.match(offline, /buildClarityReadingModel\(reconciledProfile, \{ fullNameNumerology: canSeeFullNumerology, humanDesignCore: canSeeHumanDesignCore, interpretationDepth: canSeeInterpretationDepth \}\)/);
  assert.match(offline, /visibleDailyGuidance = currentReading\.groundedAction/);
  assert.match(offline, /visibleBiography = currentReading\.diamondBrief \?\? currentReading\.summary/);
  assert.match(offline, /\{visibleBiography\}/);
  assert.doesNotMatch(offline, /profile\.biography|profile\.dailyGuidance/);
});


test("Free offline profile does not render cached Plus depth interpretation", () => {
  assert.match(offline, /canSeeInterpretationDepth \? \(/);
  assert.match(offline, /<DepthSoulGuide interpretation=\{profile\.depthInterpretation\} \/>/);
  assert.match(offline, /data-testid="free-offline-diamond-clarity"/);
  assert.match(offline, /Open the full Free reading/);
  assert.match(offline, /\{ultimateCodex\.identitySignature\}/);
  assert.match(offline, /\{freeGuidance\}/);
});
