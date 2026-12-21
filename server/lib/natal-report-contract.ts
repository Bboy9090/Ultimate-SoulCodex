import type { NatalReportInput } from "../natalReportPdf";
import { calcLifePath } from "@soulcodex/core";
import { quarantineStoredProfileEvidence } from "./profile-birth-evidence-integrity";
import { hasApprovedVerifiedHumanDesignTrust } from "../services/human-design-trust";
import { admittedChartLongitude } from "../../shared/personalChartGeometry";
import { reconciledPlacementRecord } from "../../shared/placementVerification";

type PlacementLike = {
  sign?: unknown;
  verificationStatus?: unknown;
  reason?: unknown;
  evidence?: {
    source?: unknown;
    engine?: unknown;
    calculatedAt?: unknown;
  } | null;
  provenance?: {
    source?: unknown;
    engine?: unknown;
    calculatedAt?: unknown;
  } | null;
  internalCandidate?: {
    longitude?: unknown;
  } | null;
};

type ProfileLike = {
  name: string;
  birthDate: Date;
  birthTime?: string | null;
  birthLocation?: string | null;
  timezone?: string | null;
  latitude?: string | number | null;
  longitude?: string | number | null;
  astrologyData?: unknown;
  numerologyData?: unknown;
  humanDesignData?: unknown;
  archetypeData?: unknown;
  biography?: string | null;
  dailyGuidance?: string | null;
  isPremium?: boolean | null;
};

function record(value: unknown): Record<string, any> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, any>)
    : {};
}

function verifiedSign(value: unknown): string | null {
  const placement = record(value) as PlacementLike;
  const evidence = placement.provenance ?? placement.evidence;
  const hasEvidence = Boolean(
    evidence &&
    typeof evidence.source === "string" && evidence.source.trim() &&
    typeof evidence.engine === "string" && evidence.engine.trim() &&
    typeof evidence.calculatedAt === "string" &&
    evidence.calculatedAt.trim() &&
    !Number.isNaN(Date.parse(evidence.calculatedAt))
  );
  return placement.verificationStatus === "verified" &&
    hasEvidence &&
    typeof placement.sign === "string" &&
    placement.sign.trim()
    ? placement.sign.trim()
    : null;
}

function placementReason(value: unknown, fallback: string): string {
  const reason = record(value).reason;
  return typeof reason === "string" && reason.trim() ? reason.trim() : fallback;
}

function verifiedPlanet(chart: Record<string, any>, key: string): Record<string, number | string> | undefined {
  const sign = verifiedSign(reconciledPlacementRecord(chart, key));
  const longitude = admittedChartLongitude(chart, key);
  // Use the same geometry authority as the current chart and public projection.
  if (!sign || longitude === null) return undefined;
  return { sign, longitude, degree: longitude % 30 };
}

function verifiedHumanDesign(value: unknown): Record<string, string> {
  const hd = record(value);
  if (!hasApprovedVerifiedHumanDesignTrust(hd)) return {};
  const candidate: Record<string, any> = Object.keys(record(hd.candidate)).length
    ? record(hd.candidate)
    : record(hd);
  const result: Record<string, string> = {};

  for (const field of ["type", "strategy", "authority", "profile"] as const) {
    const entry = candidate[field];
    if (typeof entry === "string" && entry.trim()) result[field] = entry.trim();
  }
  return result;
}

function lifePathNumber(birthDate: Date): number | null {
  if (!(birthDate instanceof Date) || !Number.isFinite(birthDate.getTime())) return null;
  try {
    return calcLifePath(birthDate.toISOString().slice(0, 10));
  } catch {
    return null;
  }
}

function describePlacement(label: string, value: unknown, role: string): string {
  const sign = verifiedSign(value);
  if (!sign) {
    return `${label} is unresolved in this saved profile and Soul Codex intentionally does not assign a sign here. ${placementReason(value, "The required verification evidence is not available.")}`;
  }
  return `${label} is independently verified as ${sign}. In this report, ${role} is symbolic interpretation layered on top of that verified astronomical placement; it is not a diagnosis or a fixed personality fact.`;
}

function reportHighlights(astrology: Record<string, any>, lifePath: number | null, humanDesign: Record<string, any>): string[] {
  const highlights: string[] = [];
  const sun = verifiedSign(astrology.sun);
  const moon = verifiedSign(astrology.moon);
  const rising = verifiedSign(astrology.rising);

  highlights.push(sun ? `Sun verified: ${sun}.` : `Sun unresolved: ${placementReason(astrology.sun, "verification evidence is incomplete")}`);
  highlights.push(moon ? `Moon verified: ${moon}.` : `Moon unresolved: ${placementReason(astrology.moon, "verified birth-time evidence or independent verification is incomplete")}`);
  highlights.push(rising ? `Ascendant verified: ${rising}.` : `Ascendant unresolved: ${placementReason(astrology.rising, "verified birth time, coordinates, or independent verification is incomplete")}`);
  if (lifePath !== null) highlights.push(`Life Path ${lifePath} is a deterministic numerology calculation; its meaning remains interpretive.`);
  highlights.push(Object.keys(verifiedHumanDesign(humanDesign)).length > 0
    ? "Human Design core fields carry a verified trust record and may be displayed."
    : "Human Design is unresolved, calculated-unverified, or missing its trust receipt and is deliberately withheld from authoritative report fields.");

  return highlights;
}

export function buildNatalReportInput(storedProfile: ProfileLike, options: { premiumAccess?: boolean } = {}): NatalReportInput {
  // The private export is still a current reading. Ownership and entitlement
  // cannot make stale stored astronomical evidence current.
  const profile = quarantineStoredProfileEvidence(storedProfile);
  const astrology = record(profile.astrologyData);
  const humanDesignRecord = record(profile.humanDesignData);
  const archetype = record(profile.archetypeData);

  const placements = {
    sun: reconciledPlacementRecord(astrology, "sun"),
    moon: reconciledPlacementRecord(astrology, "moon"),
    rising: reconciledPlacementRecord(astrology, "rising"),
  };
  const sunSign = verifiedSign(placements.sun);
  const moonSign = verifiedSign(placements.moon);
  const risingSign = verifiedSign(placements.rising);
  const sunPlanet = verifiedPlanet(astrology, "sun");
  const moonPlanet = verifiedPlanet(astrology, "moon");
  const lifePath = lifePathNumber(profile.birthDate);
  const humanDesign = verifiedHumanDesign(humanDesignRecord);

  const safePlanets: Record<string, Record<string, number | string>> = {};
  if (sunPlanet) safePlanets.sun = sunPlanet;
  if (moonPlanet) safePlanets.moon = moonPlanet;

  const safeAstrology = {
    sunSign,
    moonSign,
    risingSign,
    planets: safePlanets,
    // Full houses, aspects, nodes, Chiron, Midheaven, and planetary house
    // placements are intentionally absent until their release evidence exists.
    houses: [],
    aspects: [],
    numerology: lifePath === null ? {} : { lifePathNumber: lifePath },
  };

  const archetypeTitle = typeof archetype.title === "string" ? archetype.title.trim() : "";
  const symbolicSummary = typeof profile.biography === "string" && profile.biography.trim()
    ? profile.biography.trim()
    : archetypeTitle
      ? `Your saved Soul Codex archetype is ${archetypeTitle}. Treat this as a symbolic synthesis to compare with lived experience, not as a factual diagnosis.`
      : "This report separates verified astronomical evidence, deterministic calculations, and symbolic interpretation so uncertainty remains visible instead of being filled with guesses.";

  const humanDesignText = Object.keys(humanDesign).length > 0
    ? "Human Design core fields shown here come from a verified trust record. Their interpretive meaning remains symbolic rather than scientific diagnosis."
    : "Human Design is not independently verified with a complete trust receipt for this profile, so candidate Type, Strategy, Authority, Profile, channels, centers, and advanced values are intentionally omitted rather than presented as facts.";

  return {
    name: profile.name,
    birthDate: profile.birthDate.toISOString().split("T")[0],
    birthTime: profile.birthTime ?? "",
    birthLocation: profile.birthLocation ?? "",
    astrology: safeAstrology,
    humanDesign,
    aiText: {
      overview: symbolicSummary,
      bigThreeSun: describePlacement("Sun", placements.sun, "Sun language explores conscious identity, vitality, and what a person may deliberately develop"),
      bigThreeMoon: describePlacement("Moon", placements.moon, "Moon language explores emotional processing, habit, and felt safety"),
      bigThreeRising: describePlacement("Ascendant", placements.rising, "Ascendant language explores first response, presentation, and how a person enters situations"),
      whatStandsOut: reportHighlights(placements, lifePath, humanDesignRecord),
      workingInterpretation: `${symbolicSummary} Keep any interpretation that improves recognition or decision-making, and reject wording that does not fit lived experience.`,
      elementEmphasis: "Full element emphasis is withheld in this release because Soul Codex does not yet promote the complete independently verified planetary set required for a defensible chart-wide element balance.",
      houseEmphasis: "House emphasis, Midheaven, nodes, Chiron, and planetary house placements are intentionally not claimed until those calculations have their own approved verification evidence.",
      bottomLine: typeof profile.dailyGuidance === "string" && profile.dailyGuidance.trim()
        ? profile.dailyGuidance.trim()
        : "Use verified data as evidence, symbolic systems as lenses, and lived experience as the final check.",
      hdInterpretation: humanDesignText,
    },
    isPremium: options.premiumAccess ?? false,
  };
}

export function natalReportFilename(name: string): string {
  const stem = name
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9 _-]+/g, "")
    .trim()
    .replace(/[ _-]+/g, "_")
    .slice(0, 72) || "Soul_Codex";
  return `${stem}_Natal_Chart_Report.pdf`;
}
