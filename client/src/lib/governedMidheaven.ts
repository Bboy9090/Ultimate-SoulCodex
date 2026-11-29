import { canonicalSignPattern } from "@shared/symbolic-vocabulary";

/** Same evidence envelope for Midheaven coverage and narrative admission. */
export function hasGovernedMidheaven(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const point = value as Record<string, unknown>;
  return point.verificationStatus === "verified" &&
    point.policyId === "ASTRO-EQUAL-HOUSE-v1" &&
    typeof point.evidenceArtifactId === "string" && point.evidenceArtifactId.trim().length > 0 &&
    Boolean(canonicalSignPattern(point.sign));
}
