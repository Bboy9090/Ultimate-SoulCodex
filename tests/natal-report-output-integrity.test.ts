import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { buildNatalReportInput } from "../server/lib/natal-report-contract.ts";
import { bindStoredEvidence } from "../server/lib/profile-birth-evidence-integrity.ts";
import { buildNatalReportPdf } from "../server/natalReportPdf.ts";

const input = {
  name: "Export Integrity Fixture",
  birthDate: new Date("1990-09-17T00:00:00Z"),
  birthTime: "11:11",
  birthLocation: "Bronx, New York",
  timezone: "America/New_York",
  latitude: "40.8448",
  longitude: "-73.8648",
};
const receipt = {
  version: 1, policy: "foundation-local-numerology-v1",
  salt: "ab".repeat(16), digest: "cd".repeat(32),
};
const profile = {
  ...input,
  numerologyData: { lifePath: 77 },
  biography: "SAVED NARRATIVE FIXTURE",
  dailyGuidance: "SAVED GUIDANCE FIXTURE",
  astrologyData: bindStoredEvidence({
    sun: {
      sign: "Virgo", verificationStatus: "verified",
      evidence: { source: "test reference fixture", engine: "fixture@1", calculatedAt: "2026-12-09T12:00:00Z" },
      internalCandidate: { longitude: 174.25 },
    },
    verification: { generationReceipt: receipt },
  }, input),
  depthInterpretation: { generationReceipt: receipt },
  synthesis: { generationReceipt: receipt },
};

async function renderedText(candidate: typeof profile, label: string): Promise<string> {
  const pdf = await buildNatalReportPdf(buildNatalReportInput(candidate, { premiumAccess: true }));
  assert.equal(pdf.subarray(0, 4).toString("ascii"), "%PDF");
  // Independent PDF text extraction: inspect the actual compressed PDF output,
  // not just the report adapter or a raw buffer substring search.
  const extracted = execFileSync("pdftotext", ["-layout", "-", "-"], {
    input: pdf, encoding: "utf8", maxBuffer: 8 * 1024 * 1024,
  });
  assert.ok(extracted.trim().length > 100, "PDF must contain extractable report text");
  const directory = process.env.SOUL_CODEX_PDF_EVIDENCE_DIR;
  if (directory) {
    mkdirSync(directory, { recursive: true });
    writeFileSync(join(directory, label + ".pdf"), pdf);
    writeFileSync(join(directory, label + ".txt"), extracted);
  }
  return extracted.replace(/\s+/g, " ");
}

test("generated premium PDF preserves matching evidence and excludes private receipt metadata", async () => {
  const text = await renderedText(profile, "matching-source");
  assert.match(text, /Sun verified: Virgo/);
  assert.match(text, /Life Path 9 is a deterministic numerology calculation/);
  assert.match(text, /SAVED NARRATIVE FIXTURE/);
  assert.match(text, /fixed zodiac sectors are not calculated houses/);
  assert.doesNotMatch(text, /Life Path 77|generationReceipt|foundation-local-numerology-v1/);
  assert.equal(text.includes(receipt.salt), false);
  assert.equal(text.includes(receipt.digest), false);
});

test("generated premium PDF with changed inputs suppresses stale placements, wheel and narrative", async () => {
  const text = await renderedText({ ...profile, birthTime: "11:12" }, "changed-source");
  assert.match(text, /Planetary geometry unavailable/);
  assert.match(text, /needs re-verification/);
  assert.match(text, /Life Path 9 is a deterministic numerology calculation/);
  assert.doesNotMatch(text, /Sun verified: Virgo|SAVED NARRATIVE FIXTURE|SAVED GUIDANCE FIXTURE|Life Path 77|generationReceipt|foundation-local-numerology-v1/);
  assert.equal(text.includes(receipt.salt), false);
  assert.equal(text.includes(receipt.digest), false);
});

test("generated report rejects geometry that disagrees with the saved sign and removes unsupported font glyphs", async () => {
  const candidate = {
    ...profile,
    astrologyData: bindStoredEvidence({
      sun: { ...profile.astrologyData.sun, internalCandidate: { longitude: 24.25 } },
    }, input),
  };
  const text = await renderedText(candidate, "inconsistent-geometry");
  assert.match(text, /Planetary geometry unavailable/);
  assert.doesNotMatch(text, /%È|%\^|24°15'/);
});

test("generated report uses readable labels rather than malformed astrology or diamond glyphs", async () => {
  const text = await renderedText(profile, "readable-labels");
  assert.match(text, /Sun Virgo 24°15'/);
  assert.match(text, /Sun in Virgo/);
  assert.match(text, /Sun verified: Virgo/);
  assert.doesNotMatch(text, /%È|%\^/);
});
