import { getVerifiedPlacement } from "./placementVerification";
import { resolveCivilTimeStrict, hasCompleteMinuteRangeEvidence, type OfflineCodexProfile } from "@soulcodex/core";
import type { StoredProfile } from "./ActiveProfileRepository";
import {
  synthesizeRangeStableFoundationProfile,
  synthesizeVerifiedFoundationProfile,
  repairStaleBirthEvidence,
  type VerifiedAstrologyForSynthesis,
} from "./foundationOfflineCodex";
import { hasVerifiedHumanDesignTrust } from "./humanDesignTrust";
import { assertVerificationBirthInputs, birthEvidenceInput, staleBirthEvidenceReason, type BirthEvidenceInput } from "./profileBirthEvidence";
import { sealVerifiedLocalNarrative } from "./localNarrativeReceipt";
export { hasVerifiedHumanDesignTrust } from "./humanDesignTrust";

type PlacementRecord = {
  status?: string;
  verificationStatus?: string;
  evidenceState?: "verified" | "stable_across_range" | "conditional" | "unavailable";
  sign?: string | null;
  rangeEvidence?: {
    resolutionMinutes?: number;
    testedValues?: number;
    rangeStartLocal?: string;
    rangeEndLocal?: string;
  } | null;
  conditionalValues?: Array<{
    value?: string;
    startLocalTime?: string | null;
    endLocalTime?: string | null;
  }> | null;
  evidence?: {
    source?: string | null;
    engine?: string | null;
    calculatedAt?: string | null;
  } | null;
  provenance?: {
    source?: string | null;
    engine?: string | null;
    calculatedAt?: string | null;
  } | null;
  internalCandidate?: {
    longitude?: number;
    inputTimestamp?: string;
  };
};

const ZODIAC_SIGNS = [
  "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
  "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces",
] as const;

const MAJOR_ASPECTS = new Set([
  "conjunction", "opposition", "trine", "square", "sextile",
]);

const FULL_NATAL_PLANET_KEYS = [
  "sun", "moon", "mercury", "venus", "mars",
  "jupiter", "saturn", "uranus", "neptune", "pluto",
] as const;

export const CURRENT_ASTROLOGY_VERIFICATION_VERSION = 7;


export type RemoteProfileSnapshot = {
  id?: string;
  name?: string;
  birthDate?: string;
  birthTime?: string | null;
  birthLocation?: string;
  timezone?: string;
  latitude?: string | number | null;
  longitude?: string | number | null;
  astrologyData?: {
    sun?: PlacementRecord;
    moon?: PlacementRecord;
    rising?: PlacementRecord;
    planets?: Partial<Record<(typeof FULL_NATAL_PLANET_KEYS)[number], PlacementRecord>>;
    houseSystem?: string;
    houses?: Array<{
      house?: number;
      verificationStatus?: string;
      sign?: string;
      degree?: number;
      longitude?: number;
      policyId?: string;
      evidenceArtifactId?: string;
    }>;
    midheaven?: PlacementRecord & {
      longitude?: number;
      degree?: number;
      policyId?: string;
      evidenceArtifactId?: string;
    };
    planetaryHouses?: Partial<Record<(typeof FULL_NATAL_PLANET_KEYS)[number], number>>;
    aspects?: Array<{
      planet1?: string;
      planet2?: string;
      aspect?: string;
      orb?: number;
      policyId?: string;
      evidenceArtifactId?: string;
    }>;
    northNode?: PlacementRecord & {
      mode?: string;
      house?: number;
      longitude?: number;
      degree?: number;
      policyId?: string;
      evidenceArtifactId?: string;
    };
    southNode?: PlacementRecord & {
      mode?: string;
      house?: number;
      longitude?: number;
      degree?: number;
      policyId?: string;
      evidenceArtifactId?: string;
    };
    chiron?: PlacementRecord & {
      house?: number;
      longitude?: number;
      degree?: number;
      policyId?: string;
      qualificationMethod?: string;
      evidenceArtifactId?: string;
    };
    sunSign?: string | null;
    moonSign?: string | null;
    risingSign?: string | null;
    verification?: unknown;
    [key: string]: unknown;
  };
  numerologyData?: Record<string, unknown>;
  humanDesignData?: Record<string, unknown> | null;
  archetypeData?: {
    title?: string;
    [key: string]: unknown;
  };
  biography?: string;
  dailyGuidance?: string;
  updatedAt?: string;
};

export type ReconciledOfflineProfile = OfflineCodexProfile & {
  birthEvidenceInput?: BirthEvidenceInput;
  birthEvidenceInvalidation?: { reason: string; repairedAt: string };
  birthTimeStatus?: "known" | "unknown";
  humanDesignVerificationDiagnostic?: { status: string; reason?: string };
  verifiedAstrologyData?: RemoteProfileSnapshot["astrologyData"];
  remoteSync?: {
    remoteId: string;
    syncedAt: string;
    status: "verified-online";
    verificationVersion?: number;
  };
};

function validZodiacSign(value: unknown): value is (typeof ZODIAC_SIGNS)[number] {
  return typeof value === "string" &&
    ZODIAC_SIGNS.includes(value.trim() as (typeof ZODIAC_SIGNS)[number]);
}

function nonEmptyText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function validIsoLikeTimestamp(value: unknown): value is string {
  return nonEmptyText(value) && !Number.isNaN(Date.parse(value));
}

function hasVerifiedPlacementEvidence(placement: PlacementRecord | undefined): boolean {
  const evidence = placement?.provenance ?? placement?.evidence;
  return Boolean(
    placement?.verificationStatus === "verified" &&
    (placement.evidenceState == null || placement.evidenceState === "verified") &&
    nonEmptyText(evidence?.source) &&
    nonEmptyText(evidence?.engine) &&
    validIsoLikeTimestamp(evidence?.calculatedAt)
  );
}

export function getVerifiedAstrologySign(
  astrology: RemoteProfileSnapshot["astrologyData"],
  body: "sun" | "moon" | "rising",
): string | null {
  const placement = astrology?.[body];
  if (!placement || !hasVerifiedPlacementEvidence(placement)) return null;
  return validZodiacSign(placement.sign)
    ? placement.sign.trim()
    : null;
}

function hasCompleteRangeEvidence(placement: PlacementRecord | undefined): boolean {
  return hasCompleteMinuteRangeEvidence(placement?.rangeEvidence);
}

export function getSynthesisAstrologySign(
  astrology: RemoteProfileSnapshot["astrologyData"],
  body: "sun" | "moon" | "rising",
): string | null {
  const verified = getVerifiedAstrologySign(astrology, body);
  if (verified) return verified;
  const placement = astrology?.[body];
  if (
    placement?.evidenceState === "stable_across_range" &&
    hasCompleteRangeEvidence(placement) &&
    validZodiacSign(placement.sign)
  ) {
    return placement.sign.trim();
  }
  return null;
}

function rangeAnalyzedHumanDesign(value: Record<string, unknown> | null | undefined): boolean {
  if (!value || value.status !== "range_analyzed") return false;
  const components = (value as any).components;
  if (!components || typeof components !== "object") return false;
  return ["type", "strategy", "authority", "profile", "definition", "centers", "channels", "gates", "incarnationCross"]
    .every((key) => {
      const component = components[key];
      return component &&
        ["stable_across_range", "conditional", "unavailable"].includes(String(component.evidenceState)) &&
        hasCompleteMinuteRangeEvidence(component.rangeEvidence);
    });
}

function acceptedHumanDesignEvidence(value: Record<string, unknown> | null | undefined): boolean {
  return hasVerifiedHumanDesignTrust(value) || rangeAnalyzedHumanDesign(value);
}

function hasCompletedUnknownTimeRange(
  astrology: RemoteProfileSnapshot["astrologyData"] | undefined,
): boolean {
  if (!astrology) return false;
  return ["sun", "moon"].every((body) => {
    const placement = astrology[body as "sun" | "moon"];
    return Boolean(
      placement &&
      (placement.evidenceState === "stable_across_range" || placement.evidenceState === "conditional") &&
      hasCompleteRangeEvidence(placement)
    );
  });
}

function normalizeLongitude(value: number): number {
  return ((value % 360) + 360) % 360;
}

function signFromLongitude(value: number): (typeof ZODIAC_SIGNS)[number] {
  return ZODIAC_SIGNS[Math.floor(normalizeLongitude(value) / 30)];
}

function validHouseNumber(value: unknown): value is number {
  return Number.isInteger(value) && Number(value) >= 1 && Number(value) <= 12;
}

function validVerifiedPoint(
  point: PlacementRecord & {
    longitude?: number;
    degree?: number;
    policyId?: string;
    evidenceArtifactId?: string;
  } | undefined,
  policyId: string,
): boolean {
  return point?.verificationStatus === "verified" &&
    validZodiacSign(point.sign) &&
    Number.isFinite(point.longitude) &&
    Number(point.longitude) >= 0 && Number(point.longitude) < 360 &&
    signFromLongitude(Number(point.longitude)) === point.sign &&
    Number.isFinite(point.degree) &&
    Math.abs(Number(point.degree) - (Number(point.longitude) % 30)) < 0.01 &&
    point.policyId === policyId &&
    typeof point.evidenceArtifactId === "string" &&
    point.evidenceArtifactId.trim().length > 0;
}

export function hasVerifiedSunAndMoon(
  astrology: RemoteProfileSnapshot["astrologyData"] | undefined,
): boolean {
  return Boolean(
    getVerifiedAstrologySign(astrology, "sun") &&
      getVerifiedAstrologySign(astrology, "moon"),
  );
}

export function hasVerifiedBigThree(
  astrology: RemoteProfileSnapshot["astrologyData"] | undefined,
): boolean {
  return Boolean(
    hasVerifiedSunAndMoon(astrology) &&
      getVerifiedAstrologySign(astrology, "rising"),
  );
}

export function hasVerifiedFullNatalChart(
  astrology: RemoteProfileSnapshot["astrologyData"] | undefined,
): boolean {
  if (!astrology || !hasVerifiedBigThree(astrology)) return false;
  if (astrology.houseSystem !== "equal") return false;
  const verification = astrology.verification as { policyId?: unknown } | undefined;
  const policyIdentity = typeof verification?.policyId === "string" ? verification.policyId : "";
  for (const policy of ["ASTRO-EQUAL-HOUSE-v1", "ASTRO-MEAN-NODE-v1", "ASTRO-CHIRON-v1"]) {
    if (!policyIdentity.includes(policy)) return false;
  }
  if (!validVerifiedPoint(astrology.midheaven, "ASTRO-EQUAL-HOUSE-v1")) return false;

  const houses = astrology.houses;
  if (
    !Array.isArray(houses) ||
    houses.length !== 12 ||
    houses.some(
      (house, index) =>
        !house ||
        house.verificationStatus !== "verified" ||
        house.house !== index + 1 ||
        house.policyId !== "ASTRO-EQUAL-HOUSE-v1" ||
        typeof house.evidenceArtifactId !== "string" ||
        !house.evidenceArtifactId.trim() ||
        !Number.isFinite(house.longitude) ||
        Number(house.longitude) < 0 || Number(house.longitude) >= 360 ||
        signFromLongitude(Number(house.longitude)) !== house.sign ||
        !Number.isFinite(house.degree) ||
        Math.abs(Number(house.degree) - (Number(house.longitude) % 30)) >= 0.01,
    )
  ) {
    return false;
  }

  const planets = astrology.planets;
  if (
    !planets ||
    FULL_NATAL_PLANET_KEYS.some(
      (key) => !hasVerifiedPlacementEvidence(planets[key]) || !validZodiacSign(planets[key]?.sign),
    )
  ) {
    return false;
  }

  const planetaryHouses = astrology.planetaryHouses;
  if (
    !planetaryHouses ||
    FULL_NATAL_PLANET_KEYS.some((key) => {
      const house = planetaryHouses[key];
      return !validHouseNumber(house);
    })
  ) {
    return false;
  }

  if (!Array.isArray(astrology.aspects) || astrology.aspects.some((aspect) =>
    !aspect ||
    typeof aspect.planet1 !== "string" ||
    typeof aspect.planet2 !== "string" ||
    !MAJOR_ASPECTS.has(String(aspect.aspect).toLowerCase()) ||
    !Number.isFinite(aspect.orb) ||
    Number(aspect.orb) < 0 ||
    aspect.policyId !== "ASTRO-ASPECT-MAJOR-v1"
  )) return false;

  for (const node of [astrology.northNode, astrology.southNode]) {
    if (
      !node ||
      !validVerifiedPoint(node, "ASTRO-MEAN-NODE-v1") ||
      node.mode !== "mean" ||
      !validHouseNumber(node.house)
    ) {
      return false;
    }
  }

  const chiron = astrology.chiron;
  if (
    !chiron ||
    !validVerifiedPoint(chiron, "ASTRO-CHIRON-v1") ||
    !validHouseNumber(chiron.house) ||
    chiron.qualificationMethod !== "live-jpl-qualified-against-swiss"
  ) {
    return false;
  }

  const northLongitude = Number(astrology.northNode?.longitude);
  const southLongitude = Number(astrology.southNode?.longitude);
  const nodeOpposition = Math.abs(normalizeLongitude(northLongitude - southLongitude));
  if (Math.min(nodeOpposition, 360 - nodeOpposition) < 179.99 || Math.min(nodeOpposition, 360 - nodeOpposition) > 180.01) {
    return false;
  }

  return true;
}

function hasExactBirthInstant(profile: ReconciledOfflineProfile): boolean {
  return Boolean(profile.birthTimeStatus !== "unknown" && profile.birthTime && profile.timezone);
}

function hasExactAscendantInputs(profile: ReconciledOfflineProfile): boolean {
  return Boolean(
    profile.birthTimeStatus !== "unknown" && profile.birthTime &&
      profile.timezone &&
      profile.latitude !== null &&
      profile.latitude !== undefined &&
      String(profile.latitude).trim() &&
      profile.longitude !== null &&
      profile.longitude !== undefined &&
      String(profile.longitude).trim(),
  );
}

/** Preserve only successful geocentric planetary references for the unchanged exact instant.
 * Angles/houses are always from the new response because coordinates may have changed.
 */
export function preserveVerifiedPlanetaryEvidence(local: any, incoming: any, inputs: any): any {
  if (!incoming || !inputs.birthDate || !inputs.birthTime || !inputs.timezone || inputs.birthTimeStatus === "unknown") return incoming;
  const civil = resolveCivilTimeStrict(String(inputs.birthDate).slice(0, 10), inputs.birthTime, inputs.timezone);
  if (civil.status !== "valid" || !civil.utc) return incoming;
  const timestamp = civil.utc.toISOString();
  const planets = { ...incoming.planets };
  const planetaryHouses = { ...incoming.planetaryHouses };
  let changed = false;
  for (const key of FULL_NATAL_PLANET_KEYS) {
    const next = incoming.planets?.[key] ?? incoming[key];
    const prior = local?.planets?.[key] ?? local?.[key];
    const issue = String(next?.verificationFailure?.reason ?? "");
    const priorTimestamp = prior?.evidence?.inputTimestamp ?? prior?.provenance?.inputTimestamp;
    const nextTimestamp = next?.evidence?.inputTimestamp ?? next?.internalCandidate?.inputTimestamp;
    if (!/horizons_http_(429|500|502|503|504)|abort|timeout|fetch failed/i.test(issue) || !getVerifiedPlacement(prior) || priorTimestamp !== timestamp || nextTimestamp !== timestamp) continue;
    planets[key] = prior;
    changed = true;
    const longitude = prior.internalCandidate?.longitude;
    const cusp = incoming.houses?.[0]?.longitude;
    if (incoming.houseSystem === "equal" && incoming.houses?.length === 12 && incoming.houses.every((row: any, index: number) => row.house === index + 1 && row.verificationStatus === "verified" && row.policyId === "ASTRO-EQUAL-HOUSE-v1" && row.evidenceArtifactId && Number.isFinite(row.longitude)) && Number.isFinite(longitude) && Number.isFinite(cusp)) {
      planetaryHouses[key] = Math.floor(((longitude - cusp + 360) % 360) / 30) + 1;
    }
  }
  if (!changed) return incoming;
  // Summary remains partial until dependent derived fields are recalculated by the server.
  return { ...incoming, planets, planetaryHouses, sun: planets.sun ?? incoming.sun, moon: planets.moon ?? incoming.moon };
}

export function reconcileActiveProfile(
  local: StoredProfile,
  remote: RemoteProfileSnapshot,
  syncedAt = new Date().toISOString(),
  requestedInputs?: unknown,
): StoredProfile {
  assertVerificationBirthInputs(local, remote, requestedInputs);
  local = repairStaleBirthEvidence(local);
  const astrology = preserveVerifiedPlanetaryEvidence(local.astrologyData, remote.astrologyData, local);
  const sunSign = getSynthesisAstrologySign(astrology, "sun");
  const moonSign = getSynthesisAstrologySign(astrology, "moon");
  const risingSign = getSynthesisAstrologySign(astrology, "rising");
  const localAstrology =
    local.astrologyData && typeof local.astrologyData === "object"
      ? local.astrologyData
      : {};
  const mergedAstrologyData = astrology
    ? {
        ...localAstrology,
        ...astrology,
        sunSign: sunSign,
        moonSign: moonSign,
        risingSign: risingSign,
      }
    : local.astrologyData;

  return {
    ...local,
    ...(remote.astrologyData || remote.humanDesignData ? {
      birthEvidenceInput: birthEvidenceInput(local) ?? undefined,
      birthEvidenceInvalidation: undefined,
    } : {}),
    id: local.id,
    remoteId: remote.id ?? local.remoteId,
    name: remote.name ?? local.name,
    codename: remote.name ?? local.codename,
    birthDate: local.birthDate ?? remote.birthDate,
    birthTime: local.birthTime ?? remote.birthTime ?? undefined,
    birthLocation: local.birthLocation ?? remote.birthLocation,
    timezone: local.timezone ?? remote.timezone,
    latitude:
      local.latitude ??
      (remote.latitude === null || remote.latitude === undefined
        ? undefined
        : String(remote.latitude)),
    longitude:
      local.longitude ??
      (remote.longitude === null || remote.longitude === undefined
        ? undefined
        : String(remote.longitude)),
    sunSign,
    moonSign,
    risingSign,
    astrologyData: mergedAstrologyData,
    ...(remote.astrologyData || remote.humanDesignData
      ? { foundationNarrativeRevision: undefined }
      : {}),
    numerologyData: remote.numerologyData ?? local.numerologyData,
    humanDesignData:
      remote.humanDesignData && typeof remote.humanDesignData === "object"
        ? remote.humanDesignData
        : local.humanDesignData,
    humanDesignType:
      hasVerifiedHumanDesignTrust(remote.humanDesignData) &&
      typeof remote.humanDesignData?.type === "string"
        ? remote.humanDesignData.type
        : remote.humanDesignData?.status === "range_analyzed" &&
            (remote.humanDesignData as any)?.components?.type?.evidenceState === "stable_across_range"
          ? String((remote.humanDesignData as any).components.type.value)
          : undefined,
    archetype: remote.archetypeData?.title ?? local.archetype,
    confidence: {
      ...(local.confidence && typeof local.confidence === "object"
        ? local.confidence
        : {}),
      astrologyVerification: astrology?.verification ?? null,
      astrologyVerificationVersion: CURRENT_ASTROLOGY_VERIFICATION_VERSION,
      remoteSyncedAt: syncedAt,
    },
    updatedAt: syncedAt,
  };
}

export function reconcileOfflineProfile(
  local: OfflineCodexProfile,
  remote: RemoteProfileSnapshot,
  syncedAt = new Date().toISOString(),
  requestedInputs?: unknown,
): ReconciledOfflineProfile {
  assertVerificationBirthInputs(local, remote, requestedInputs);
  local = repairStaleBirthEvidence(local);
  remote = { ...remote, astrologyData: preserveVerifiedPlanetaryEvidence((local as ReconciledOfflineProfile).verifiedAstrologyData, remote.astrologyData, local) };
  const remoteId = remote.id ?? local.id;
  const numerologyData =
    (remote.numerologyData as OfflineCodexProfile["numerologyData"] | undefined) ??
    local.numerologyData;
  const mergedLocal: OfflineCodexProfile = {
    ...local,
    numerologyData,
    humanDesignData: acceptedHumanDesignEvidence(remote.humanDesignData)
      ? remote.humanDesignData
      : local.humanDesignData,
  };

  const fullChartQualified = hasVerifiedFullNatalChart(remote.astrologyData);
  const verifiedNarrative =
    remote.astrologyData && fullChartQualified
      ? synthesizeVerifiedFoundationProfile(
          mergedLocal,
          remote.astrologyData as VerifiedAstrologyForSynthesis,
          syncedAt,
          hasVerifiedHumanDesignTrust(mergedLocal.humanDesignData)
            ? mergedLocal.humanDesignData ?? undefined
            : undefined,
        )
      : remote.astrologyData && hasCompletedUnknownTimeRange(remote.astrologyData)
        ? synthesizeRangeStableFoundationProfile(
            mergedLocal,
            remote.astrologyData as VerifiedAstrologyForSynthesis,
            syncedAt,
            acceptedHumanDesignEvidence(mergedLocal.humanDesignData)
              ? mergedLocal.humanDesignData ?? undefined
              : undefined,
          )
        : null;

  const hydrated: ReconciledOfflineProfile = {
    ...local,
    birthEvidenceInput: birthEvidenceInput(local) ?? undefined,
    birthEvidenceInvalidation: undefined,
    numerologyData,
    ...(remote.humanDesignData && !acceptedHumanDesignEvidence(remote.humanDesignData)
      ? { humanDesignVerificationDiagnostic: {
          status: String(remote.humanDesignData.status ?? "unavailable"),
          ...(typeof remote.humanDesignData.reason === "string" ? { reason: remote.humanDesignData.reason } : {}),
        } }
      : acceptedHumanDesignEvidence(remote.humanDesignData)
        ? { humanDesignVerificationDiagnostic: undefined }
        : {}),
    humanDesignData: acceptedHumanDesignEvidence(remote.humanDesignData)
      ? remote.humanDesignData
      : local.humanDesignData,
    archetypeData:
      verifiedNarrative?.archetypeData ??
      (remote.archetypeData as OfflineCodexProfile["archetypeData"] | undefined) ??
      local.archetypeData,
    biography:
      verifiedNarrative?.biography ??
      remote.biography ??
      local.biography,
    dailyGuidance:
      verifiedNarrative?.dailyGuidance ??
      remote.dailyGuidance ??
      local.dailyGuidance,
    depthInterpretation:
      verifiedNarrative?.depthInterpretation ??
      local.depthInterpretation,
    verifiedAstrologyData: remote.astrologyData,
    remoteSync: {
      remoteId,
      syncedAt,
      status: "verified-online",
      verificationVersion: CURRENT_ASTROLOGY_VERIFICATION_VERSION,
    },
    updatedAt: syncedAt,
  };

  // Seal only the newly generated full-chart output against the exact snapshot
  // we are about to persist. A partial response, old narrative or range sweep
  // never gets an exact-generation receipt merely by passing through this path.
  if (fullChartQualified && verifiedNarrative && verifiedNarrative.depthInterpretation !== local.depthInterpretation) {
    hydrated.depthInterpretation = sealVerifiedLocalNarrative(hydrated, hydrated.depthInterpretation);
  }
  return hydrated;
}

/**
 * A profile still needs astronomy verification when:
 * - Sun or Moon has not been independently verified; or
 * - exact timed chart inputs exist and the full supported natal chart has not
 *   completed its independent verification/derived-geometry contract.
 *
 * Verification-version bookkeeping must never suppress a retry after a
 * temporary reference/engine failure. Version 7 rebuilds complete timed
 * profiles through the promoted supporting-synthesis contract so verified
 * houses, angles, Nodes, qualified Chiron, and Human Design details reach all
 * profile consumers instead of remaining isolated rows.
 */
export function profileNeedsOnlineVerification(
  profile: ReconciledOfflineProfile,
): boolean {
  if (staleBirthEvidenceReason(profile, true)) return true;
  // Unknown birth time: one complete minute-resolution range analysis is the
  // terminal astronomy state. Conditional Moon/Rising branches are not errors.
  if (!hasExactBirthInstant(profile)) {
    return !hasCompletedUnknownTimeRange(profile.verifiedAstrologyData);
  }

  // Exact birth instant but missing coordinates: planetary zodiac positions can
  // be verified, while location-sensitive geometry remains intentionally locked.
  if (!hasVerifiedSunAndMoon(profile.verifiedAstrologyData)) return true;
  if (!hasExactAscendantInputs(profile)) return false;

  // Exact instant + coordinates: qualify the full governed natal/HD contracts.
  if (
    (profile.remoteSync?.verificationVersion ?? 0) <
    CURRENT_ASTROLOGY_VERIFICATION_VERSION
  ) {
    return true;
  }

  if (!hasVerifiedFullNatalChart(profile.verifiedAstrologyData)) return true;

  return !hasVerifiedHumanDesignTrust(profile.humanDesignData as Record<string, unknown> | null | undefined);
}
