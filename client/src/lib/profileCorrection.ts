import { parseDateOnly, type OfflineCodexProfile } from "@soulcodex/core";
import { birthDataSchema, type BirthData } from "@shared/schema";
import { loadActiveProfile, saveActiveProfile, type StoredProfile } from "./ActiveProfileRepository";
import { generateFoundationOfflineCodexProfile } from "./foundationOfflineCodex";
import { replaceOfflineProfile } from "./offlineProfileStore";

export type ProfileCorrectionInput = Pick<BirthData, "name" | "fullBirthName" | "birthDate" | "birthTime" | "birthLocation" | "timezone" | "latitude" | "longitude">;

export function correctionInputs(profile: OfflineCodexProfile): ProfileCorrectionInput {
  return {
    name: typeof profile.name === "string" ? profile.name : "",
    fullBirthName: typeof profile.fullBirthName === "string" ? profile.fullBirthName : "",
    birthDate: typeof profile.birthDate === "string" ? profile.birthDate : "",
    birthTime: (profile as { birthTimeStatus?: string }).birthTimeStatus === "unknown" ? "" : typeof profile.birthTime === "string" ? profile.birthTime : "",
    birthLocation: typeof profile.birthLocation === "string" ? profile.birthLocation : "",
    timezone: typeof profile.timezone === "string" ? profile.timezone : "",
    latitude: typeof profile.latitude === "string" || typeof profile.latitude === "number" ? String(profile.latitude) : "",
    longitude: typeof profile.longitude === "string" || typeof profile.longitude === "number" ? String(profile.longitude) : "",
  };
}

function observedEvidenceExists(profile: OfflineCodexProfile | StoredProfile): boolean {
  const depth = profile.depthInterpretation ?? ("synthesis" in profile ? profile.synthesis : undefined);
  return (Array.isArray(depth?.evidence) && depth.evidence.some((entry: any) =>
    ["user-stated", "mirror", "tracker"].includes(entry?.system) || entry?.claimKind === "observed")) ||
    ("personalityData" in profile && Boolean(profile.personalityData && Object.keys(profile.personalityData).length));
}

/** Explicit correction always generates fresh local results. Never preserve
 * verified artifacts, remote sync receipts or old derived fields by spreading
 * the superseded profile. Preserve the actual profile identity and creation
 * time so ID-based reflections, friendships and routes remain intact. */
export function rebuildCorrectedProfile(
  current: OfflineCodexProfile,
  input: ProfileCorrectionInput,
  includeNameNumerology: boolean,
  accuracyConfirmed: boolean,
  generatedAt = new Date().toISOString(),
): OfflineCodexProfile {
  if (!current.id.startsWith("local-") || current.localOnly !== true || current.userId !== null || current.sessionId !== null) {
    throw new Error("Only device-local profiles can be corrected here.");
  }
  if (observedEvidenceExists(current)) {
    throw new Error("This profile contains saved assessment evidence. It cannot be safely rebuilt by this correction flow.");
  }
  const data = birthDataSchema.parse({
    ...input,
    name: input.name.trim(),
    fullBirthName: input.fullBirthName?.trim() ?? "",
    birthLocation: input.birthLocation.trim(),
    timezone: input.timezone.trim(),
    latitude: String(input.latitude ?? "").trim(),
    longitude: String(input.longitude ?? "").trim(),
  });
  parseDateOnly(data.birthDate);
  const lat = String(data.latitude ?? "");
  const lon = String(data.longitude ?? "");
  if ((lat && !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(lat)) ||
      (lon && !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(lon))) {
    throw new Error("Latitude and longitude must be decimal coordinates.");
  }
  if (Boolean(lat) !== Boolean(lon)) throw new Error("Enter both coordinates, or leave both blank.");
  if (data.timezone || lat || lon) {
    if (!accuracyConfirmed) throw new Error("Confirm the location and accuracy details before saving.");
    if (!data.birthLocation) throw new Error("Enter the birth location that these accuracy details refer to.");
  }
  if (JSON.stringify(correctionInputs(current)) === JSON.stringify(correctionInputs({ ...current, ...data, birthTimeStatus: data.birthTime ? "known" : "unknown" } as OfflineCodexProfile))) {
    throw new Error("No birth details changed. Cancel to keep the current reading.");
  }

  const rebuilt = generateFoundationOfflineCodexProfile(data, { id: current.id, generatedAt, includeNameNumerology });
  return { ...rebuilt, createdAt: current.createdAt };
}

export function correctedActiveMirror(profile: OfflineCodexProfile): StoredProfile {
  const rebuilt = profile as OfflineCodexProfile & { birthTimeStatus?: "known" | "unknown"; foundationNarrativeRevision?: number };
  return {
    id: rebuilt.id, name: rebuilt.name, codename: rebuilt.name, fullBirthName: rebuilt.fullBirthName ?? undefined,
    birthDate: rebuilt.birthDate, birthTime: rebuilt.birthTime ?? undefined, birthTimeStatus: rebuilt.birthTimeStatus,
    birthLocation: rebuilt.birthLocation, timezone: rebuilt.timezone, latitude: rebuilt.latitude ?? undefined,
    longitude: rebuilt.longitude ?? undefined, birthplace: { city: rebuilt.birthLocation },
    sunSign: rebuilt.astrologyData.sunSign, moonSign: null, risingSign: null, astrologyData: rebuilt.astrologyData,
    lifePathNumber: rebuilt.numerologyData.lifePath, numerologyData: rebuilt.numerologyData,
    archetype: rebuilt.archetypeData.title, archetypeData: rebuilt.archetypeData, biography: rebuilt.biography,
    dailyGuidance: rebuilt.dailyGuidance, depthInterpretation: rebuilt.depthInterpretation, synthesis: rebuilt.depthInterpretation,
    foundationNarrativeRevision: rebuilt.foundationNarrativeRevision, createdAt: rebuilt.createdAt, updatedAt: rebuilt.updatedAt,
  };
}

export async function saveProfileCorrection(
  reviewed: OfflineCodexProfile,
  input: ProfileCorrectionInput,
  includeNameNumerology: boolean,
  accuracyConfirmed: boolean,
): Promise<OfflineCodexProfile> {
  const corrected = rebuildCorrectedProfile(reviewed, input, includeNameNumerology, accuracyConfirmed);
  const before = loadActiveProfile().profile;
  if (before?.id === reviewed.id && observedEvidenceExists(before)) {
    throw new Error("The active profile contains saved assessment evidence; no changes were made.");
  }
  await replaceOfflineProfile(reviewed, corrected);
  const active = loadActiveProfile().profile;
  if (active?.id === reviewed.id) {
    if (observedEvidenceExists(active)) {
      await replaceOfflineProfile(corrected, reviewed);
      throw new Error("Saved assessment evidence changed while you were editing. Reopen the profile.");
    }
    // Today's stored signals derive from the old birth date and share this ID.
    // Invalidate only this derived cache, never the user's saved reflections.
    try {
      const card = JSON.parse(localStorage.getItem("soulTodayCard") ?? "null");
      if (card?.profileId === reviewed.id) localStorage.removeItem("soulTodayCard");
    } catch (error) {
      console.warn("[profileCorrection] Could not invalidate the old derived Timeline card", error);
    }
    const result = saveActiveProfile(correctedActiveMirror(corrected));
    if (!result.success) {
      // Both stores must agree before success is reported. Restore this exact
      // replacement only; do not overwrite a concurrently newer snapshot.
      await replaceOfflineProfile(corrected, reviewed);
      if (loadActiveProfile().profile?.id === reviewed.id) saveActiveProfile(active);
      throw new Error("Correction could not update the active profile. Retry after checking device storage.");
    }
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("soulcodex:profile-updated", { detail: { localId: corrected.id } }));
  }
  return corrected;
}
