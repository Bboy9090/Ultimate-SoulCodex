/**
 * ActiveProfileRepository
 *
 * Single source of truth for active Soul Codex profile.
 * All pages read/write through this, ensuring data consistency.
 *
 * Responsibilities:
 * 1. Canonical localStorage key (soulcodex.activeProfile.v1)
 * 2. Legacy key migration (soulProfile, soulCodexReading, etc.)
 * 3. Schema validation and versioning
 * 4. Cross-page synchronization
 * 5. Recovery messaging (missing, corrupted, wrong version)
 */

import { calcLifePath } from "@soulcodex/core";
import type { PlacementLike } from './placementVerification';
import { FOUNDATION_NARRATIVE_REVISION, generateFoundationOfflineCodexProfile, repairStaleBirthEvidence } from "./foundationOfflineCodex";
import type { BirthEvidenceInput } from "./profileBirthEvidence";
import { hasVerifiedFullNatalChart, reconcileOfflineProfile } from "./profileVerificationReconciliation";
import { readBoundedOfflinePlus } from "./offlineEntitlementCache";

function validEvidenceText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function validEvidenceTimestamp(value: unknown): value is string {
  return validEvidenceText(value) && !Number.isNaN(Date.parse(value));
}

function hasCompleteVerificationEvidence(value: any): boolean {
  const evidence = value?.provenance ?? value?.evidence;
  return Boolean(
    validEvidenceText(evidence?.source) &&
    validEvidenceText(evidence?.engine) &&
    validEvidenceTimestamp(evidence?.calculatedAt)
  );
}

function sanitizePlacementVerificationClaim(value: any): any {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  const state = value.verificationStatus ?? value.status;
  if (state !== "verified" || hasCompleteVerificationEvidence(value)) return value;

  const downgradedState = typeof value.sign === "string" && value.sign.trim()
    ? "pending_independent_verification"
    : "unresolved";

  return {
    ...value,
    ...(value.verificationStatus !== undefined ? { verificationStatus: downgradedState } : {}),
    ...(value.status !== undefined ? { status: downgradedState } : {}),
  };
}

function sanitizeAstrologyVerificationClaims(astrologyData: any): any {
  if (!astrologyData || typeof astrologyData !== "object" || Array.isArray(astrologyData)) {
    return astrologyData;
  }

  const sanitized: any = { ...astrologyData };
  // Midheaven is derived under the governed Equal House contract, not a
  // direct ephemeris placement. Preserve it only when the existing full-chart
  // contract passes; otherwise the normal direct-evidence downgrade applies.
  const governedFullChart = hasVerifiedFullNatalChart(astrologyData);
  for (const key of ["sun", "moon", "rising", "ascendant", "midheaven"]) {
    if (key === "midheaven" && governedFullChart) continue;
    if (key in sanitized) sanitized[key] = sanitizePlacementVerificationClaim(sanitized[key]);
  }

  if (sanitized.planets && typeof sanitized.planets === "object" && !Array.isArray(sanitized.planets)) {
    sanitized.planets = Object.fromEntries(
      Object.entries(sanitized.planets).map(([key, value]) => [
        key,
        sanitizePlacementVerificationClaim(value),
      ]),
    );
  }

  if (sanitized.placements && typeof sanitized.placements === "object" && !Array.isArray(sanitized.placements)) {
    sanitized.placements = Object.fromEntries(
      Object.entries(sanitized.placements).map(([key, value]) => [
        key,
        sanitizePlacementVerificationClaim(value),
      ]),
    );
  }

  return sanitized;
}

function sanitizeHumanDesignVerificationClaim(humanDesignData: any): any {
  if (!humanDesignData || typeof humanDesignData !== "object" || Array.isArray(humanDesignData)) {
    return humanDesignData;
  }
  if (humanDesignData.status !== "verified") return humanDesignData;

  const hasTrustRecord = Boolean(
    validEvidenceText(humanDesignData.engine) &&
    validEvidenceText(humanDesignData.source) &&
    validEvidenceTimestamp(humanDesignData.calculatedAt) &&
    validEvidenceTimestamp(humanDesignData.inputTimestampUtc) &&
    validEvidenceText(humanDesignData.verificationReceiptId) &&
    validEvidenceText(humanDesignData.independentSource) &&
    validEvidenceTimestamp(humanDesignData.verifiedAt)
  );

  return hasTrustRecord
    ? humanDesignData
    : { ...humanDesignData, status: "calculated_unverified" };
}

export interface StoredProfile {
  id?: string;
  remoteId?: string;
  name?: string;
  codename?: string;
  fullBirthName?: string;
  birthDate?: string;
  birthTime?: string;
  birthLocation?: string;
  timezone?: string;
  latitude?: string;
  longitude?: string;
  birthplace?: {
    city?: string;
    region?: string;
    country?: string;
  };
  sunSign?: string | null;
  moonSign?: string | null;
  risingSign?: string | null;
  astrologyData?: any & {
    placements?: {
      sun?: PlacementLike;
      moon?: PlacementLike;
      rising?: PlacementLike;
    };
  };
  lifePathNumber?: number;
  personalNumbers?: any;
  numerologyData?: any;
  humanDesignType?: string;
  humanDesignData?: any;
  archetype?: string;
  synthesis?: any;
  foundationNarrativeRevision?: number;
  birthTimeStatus?: "known" | "unknown";
  birthEvidenceInput?: BirthEvidenceInput;
  birthEvidenceInvalidation?: { reason: string; repairedAt: string };
  biography?: string;
  dailyGuidance?: string;
  archetypeData?: any;
  depthInterpretation?: any;
  elements?: any;
  confidence?: any;
  schemaVersion?: number;
  createdAt?: string;
  updatedAt?: string;
}

export type ProfileLoadStatus =
  | "loaded"
  | "missing"
  | "corrupted"
  | "wrong-version"
  | "legacy-found";

export interface ProfileLoadResult {
  status: ProfileLoadStatus;
  profile: StoredProfile | null;
  legacyKey?: string;
  reason?: string;
}

const CANONICAL_KEY = "soulcodex.activeProfile.v1";
const SCHEMA_VERSION = 1;
export const ACTIVE_PROFILE_UPDATED_EVENT = "soulcodex:profile-updated";

const LEGACY_PROFILE_KEYS = [
  "soulProfile",
  "soulCodexReading",
  "soulConfidence",
  "soulGuestProfile",
  "soulGuestConfidence",
];

const PROFILE_RELATED_KEYS_TO_CLEAR = [
  ...LEGACY_PROFILE_KEYS,
  "onboardingData",
];

type StorageReadResult =
  | { status: "missing"; profile: null }
  | { status: "loaded"; profile: StoredProfile }
  | { status: "corrupted"; profile: null; reason: string };

function notifyProfileUpdated(): void {
  if (typeof window === "undefined" || typeof window.dispatchEvent !== "function") return;
  window.dispatchEvent(new Event(ACTIVE_PROFILE_UPDATED_EVENT));
}

export function loadActiveProfile(): ProfileLoadResult {
  try {
    const canonical = readFromKey(CANONICAL_KEY);
    if (canonical.status === "corrupted") {
      return { status: "corrupted", profile: null, reason: canonical.reason };
    }

    if (canonical.status === "loaded") {
      const validation = validateProfile(canonical.profile);
      if (validation.valid) {
        const repaired = repairLocalNarrative(repairStoredLifePath(repairStaleBirthEvidence(canonical.profile)));
        if (repaired !== canonical.profile) saveToKey(CANONICAL_KEY, repaired);
        return { status: "loaded", profile: repaired };
      }
      return {
        status: validation.reason === "wrong-version" ? "wrong-version" : "corrupted",
        profile: null,
        reason: validation.message,
      };
    }

    for (const legacyKey of LEGACY_PROFILE_KEYS) {
      const legacy = readFromKey(legacyKey);
      if (legacy.status !== "loaded") continue;

      const migrated = migrateLegacyProfile(legacy.profile);
      if (!migrated.success || !migrated.profile) continue;

      return {
        status: "legacy-found",
        profile: migrated.profile,
        legacyKey,
      };
    }

    return { status: "missing", profile: null };
  } catch (error) {
    console.error("[ActiveProfileRepository] Load error:", error);
    return {
      status: "corrupted",
      profile: null,
      reason: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export function saveActiveProfile(profile: StoredProfile): {
  success: boolean;
  error?: string;
} {
  try {
    profile = repairStaleBirthEvidence(profile);
    const now = new Date().toISOString();
    const enriched: StoredProfile = {
      ...profile,
      ...(profile.astrologyData !== undefined
        ? { astrologyData: sanitizeAstrologyVerificationClaims(profile.astrologyData) }
        : {}),
      ...(profile.humanDesignData !== undefined
        ? { humanDesignData: sanitizeHumanDesignVerificationClaim(profile.humanDesignData) }
        : {}),
      schemaVersion: SCHEMA_VERSION,
      updatedAt: now,
      createdAt: profile.createdAt ?? now,
    };

    saveToKey(CANONICAL_KEY, enriched);

    const verification = readFromKey(CANONICAL_KEY);
    if (verification.status !== "loaded") {
      return {
        success: false,
        error:
          verification.status === "corrupted"
            ? `Profile saved but read-back was corrupted: ${verification.reason}`
            : "Profile saved but could not be verified immediately.",
      };
    }

    const validation = validateProfile(verification.profile);
    if (!validation.valid) {
      return {
        success: false,
        error: `Profile verification failed: ${validation.message}`,
      };
    }

    notifyProfileUpdated();
    return { success: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("[ActiveProfileRepository] Save error:", message);
    return { success: false, error: message };
  }
}

export function clearActiveProfile(): void {
  try {
    localStorage.removeItem(CANONICAL_KEY);
    for (const key of PROFILE_RELATED_KEYS_TO_CLEAR) {
      localStorage.removeItem(key);
    }
    notifyProfileUpdated();
  } catch (error) {
    console.error("[ActiveProfileRepository] Clear error:", error);
  }
}

export function getRecoveryMessage(
  result: ProfileLoadResult
): { title: string; description: string; recovery: string[] } {
  switch (result.status) {
    case "loaded":
      return { title: "Profile loaded", description: "Your Soul Codex profile is ready.", recovery: [] };
    case "missing":
      return {
        title: "No profile found",
        description: "Soul Codex profile not found in this browser or app context.",
        recovery: ["Create profile", "Import a saved profile from another device"],
      };
    case "legacy-found":
      return {
        title: "Legacy profile restored",
        description: "Found an older Soul Codex profile. Would you like to continue with it?",
        recovery: ["Continue with restored profile", "Create profile"],
      };
    case "corrupted":
      return {
        title: "Profile needs repair",
        description: "Your saved profile appears to be corrupted.",
        recovery: ["Repair profile", "View technical details", "Start fresh"],
      };
    case "wrong-version":
      return {
        title: "Profile format changed",
        description: "Your profile was created with an older version of Soul Codex.",
        recovery: ["Migrate profile to new format", "Start fresh with new version"],
      };
  }
}

function readFromKey(key: string): StorageReadResult {
  let raw: string | null;
  try {
    raw = localStorage.getItem(key);
  } catch (error) {
    return {
      status: "corrupted",
      profile: null,
      reason: error instanceof Error ? error.message : `Unable to read ${key}`,
    };
  }

  if (raw === null) return { status: "missing", profile: null };

  if (!raw.trim() || raw === "undefined" || raw === "null") {
    return {
      status: "corrupted",
      profile: null,
      reason: `Stored value for ${key} is empty or invalid`,
    };
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {
        status: "corrupted",
        profile: null,
        reason: `Stored value for ${key} is not a profile object`,
      };
    }
    return { status: "loaded", profile: parsed as StoredProfile };
  } catch (error) {
    return {
      status: "corrupted",
      profile: null,
      reason: error instanceof Error ? error.message : `Invalid JSON in ${key}`,
    };
  }
}

function saveToKey(key: string, profile: StoredProfile): void {
  try {
    localStorage.setItem(key, JSON.stringify(profile));
  } catch (error) {
    console.warn(`[ActiveProfileRepository] Failed to save to ${key}:`, error);
    throw error;
  }
}

function migrateLegacyProfile(profile: StoredProfile): {
  success: boolean;
  profile?: StoredProfile;
} {
  if (profile.schemaVersion !== undefined && profile.schemaVersion !== SCHEMA_VERSION) {
    return { success: false };
  }

  if (!profile.birthDate) return { success: false };

  const now = new Date().toISOString();
  const migrated: StoredProfile = repairStoredLifePath(repairStaleBirthEvidence({
    ...profile,
    schemaVersion: SCHEMA_VERSION,
    createdAt: profile.createdAt ?? now,
    updatedAt: now,
  }));

  saveToKey(CANONICAL_KEY, migrated);
  const readBack = readFromKey(CANONICAL_KEY);
  if (readBack.status !== "loaded") return { success: false };

  const validation = validateProfile(readBack.profile);
  if (!validation.valid) return { success: false };

  notifyProfileUpdated();
  return { success: true, profile: readBack.profile };
}

function repairLocalNarrative(profile: StoredProfile): StoredProfile {
  if (typeof profile.id !== "string" || !profile.id.startsWith("local-") ||
    profile.foundationNarrativeRevision === FOUNDATION_NARRATIVE_REVISION ||
    typeof profile.name !== "string" || !profile.name.trim() || !profile.birthDate ||
    typeof profile.birthLocation !== "string" || !profile.birthLocation.trim() ||
    typeof profile.timezone !== "string" || !profile.timezone.trim()) return profile;

  // Regenerating symbolic prose must not erase an observed/user-assessed reading.
  const existingDepth = profile.depthInterpretation ?? profile.synthesis;
  if (Array.isArray(existingDepth?.evidence) && existingDepth.evidence.some((entry: any) =>
    ["user-stated", "mirror", "tracker"].includes(entry?.system) ||
    entry?.claimKind === "observed")) return profile;

  try {
    const baseline = generateFoundationOfflineCodexProfile({
      name: profile.name,
      fullBirthName: profile.fullBirthName,
      birthDate: profile.birthDate,
      birthTime: profile.birthTimeStatus === "unknown" ? "" : profile.birthTime ?? "",
      birthLocation: profile.birthLocation,
      timezone: profile.timezone,
      latitude: profile.latitude ?? "",
      longitude: profile.longitude ?? "",
    }, { id: profile.id, includeNameNumerology: Boolean(readBoundedOfflinePlus()) });
    const astrology = sanitizeAstrologyVerificationClaims(profile.astrologyData);
    const humanDesign = sanitizeHumanDesignVerificationClaim(profile.humanDesignData);
    const synthesisAstrology = profile.birthTimeStatus === "unknown" && astrology
      ? { ...astrology, rising: { ...astrology.rising, verificationStatus: "unresolved", sign: null } }
      : astrology;
    const regenerated = reconcileOfflineProfile(baseline, {
      astrologyData: synthesisAstrology,
      humanDesignData: humanDesign,
    });
    return {
      ...profile,
      numerologyData: regenerated.numerologyData,
      lifePathNumber: regenerated.numerologyData.lifePath,
      biography: regenerated.biography,
      dailyGuidance: regenerated.dailyGuidance,
      archetypeData: regenerated.archetypeData,
      archetype: regenerated.archetypeData.title,
      depthInterpretation: regenerated.depthInterpretation,
      synthesis: regenerated.depthInterpretation,
      foundationNarrativeRevision: FOUNDATION_NARRATIVE_REVISION,
      birthTimeStatus: baseline.birthTimeStatus,
      updatedAt: regenerated.updatedAt,
    };
  } catch {
    return profile;
  }
}

function repairStoredLifePath(profile: StoredProfile): StoredProfile {
  const storedNumerology =
    profile.numerologyData && typeof profile.numerologyData === "object"
      ? profile.numerologyData
      : undefined;
  const hasFlatLifePath = typeof profile.lifePathNumber === "number";
  const hasNumericNestedLifePath = typeof storedNumerology?.lifePath === "number";
  const hasStoredLifePath = hasFlatLifePath || hasNumericNestedLifePath;
  if (!profile.birthDate || !hasStoredLifePath) return profile;

  let expectedLifePath: number;
  try {
    expectedLifePath = calcLifePath(profile.birthDate);
  } catch {
    return profile;
  }

  if (
    (!hasFlatLifePath || profile.lifePathNumber === expectedLifePath) &&
    (!hasNumericNestedLifePath || storedNumerology?.lifePath === expectedLifePath)
  ) {
    return profile;
  }

  return {
    ...profile,
    ...(hasFlatLifePath ? { lifePathNumber: expectedLifePath } : {}),
    ...(hasNumericNestedLifePath
      ? { numerologyData: { ...storedNumerology, lifePath: expectedLifePath } }
      : {}),
    updatedAt: new Date().toISOString(),
  };
}

function validateProfile(
  profile: any
): { valid: boolean; reason?: string; message?: string } {
  if (!profile || typeof profile !== "object" || Array.isArray(profile)) {
    return { valid: false, reason: "not-object", message: "Profile is not a valid object" };
  }

  const schemaVersion = profile.schemaVersion ?? 0;
  if (schemaVersion !== SCHEMA_VERSION) {
    return {
      valid: false,
      reason: "wrong-version",
      message: `Expected schema v${SCHEMA_VERSION}, got v${schemaVersion}`,
    };
  }

  if (!profile.birthDate) {
    return {
      valid: false,
      reason: "incomplete",
      message: "Profile missing required birthDate",
    };
  }

  return { valid: true };
}
