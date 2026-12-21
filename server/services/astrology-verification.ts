export type VerifiableBody =
  | "Sun"
  | "Moon"
  | "Mercury"
  | "Venus"
  | "Mars"
  | "Jupiter"
  | "Saturn"
  | "Uranus"
  | "Neptune"
  | "Pluto";

export interface EphemerisCandidate {
  body: VerifiableBody;
  sign: string;
  longitude: number;
  source: string;
  engine: string;
  calculatedAt: string;
  inputTimestamp: string;
}

export interface IndependentEphemerisReference {
  body: VerifiableBody;
  sign: string;
  longitude: number;
  source: string;
  engine: string;
  calculatedAt: string;
  inputTimestamp: string;
}

export interface VerificationPolicy {
  status: "draft" | "approved";
  policyId: string;
  maximumLongitudeDeltaDegrees: number;
  approvedAt?: string;
}

export type IndependentVerificationResult =
  | {
      status: "verified";
      body: VerifiableBody;
      sign: string;
      longitudeDeltaDegrees: number;
      candidate: EphemerisCandidate;
      reference: IndependentEphemerisReference;
      policyId: string;
      verifiedAt: string;
    }
  | {
      status: "rejected";
      sign: null;
      reason:
        | "policy_not_approved"
        | "invalid_policy_tolerance"
        | "body_mismatch"
        | "same_engine_not_independent"
        | "same_source_not_independent"
        | "timestamp_mismatch"
        | "sign_disagreement"
        | "longitude_outside_tolerance"
        | "sign_boundary_within_tolerance"
        | "sign_longitude_mismatch"
        | "invalid_longitude";
      longitudeDeltaDegrees: number | null;
    };

function normalizeLongitude(value: number): number {
  return ((value % 360) + 360) % 360;
}

function isValidLongitude(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value < 360;
}

function circularLongitudeDelta(left: number, right: number): number {
  const raw = Math.abs(normalizeLongitude(left) - normalizeLongitude(right));
  return Math.min(raw, 360 - raw);
}

const ZODIAC_SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
  "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];

function distanceToSignBoundary(longitude: number): number {
  const offset = longitude % 30;
  return Math.min(offset, 30 - offset);
}

function normalizedIdentity(value: string): string {
  return value.trim().toLowerCase();
}

export function verifyAgainstIndependentReference(
  candidate: EphemerisCandidate,
  reference: IndependentEphemerisReference,
  policy: VerificationPolicy,
): IndependentVerificationResult {
  if (policy.status !== "approved" || !policy.approvedAt) {
    return { status: "rejected", sign: null, reason: "policy_not_approved", longitudeDeltaDegrees: null };
  }

  if (!Number.isFinite(policy.maximumLongitudeDeltaDegrees)
    || policy.maximumLongitudeDeltaDegrees <= 0
    || policy.maximumLongitudeDeltaDegrees > 1) {
    return { status: "rejected", sign: null, reason: "invalid_policy_tolerance", longitudeDeltaDegrees: null };
  }

  if (!isValidLongitude(candidate.longitude) || !isValidLongitude(reference.longitude)) {
    return { status: "rejected", sign: null, reason: "invalid_longitude", longitudeDeltaDegrees: null };
  }

  if (candidate.body !== reference.body) {
    return { status: "rejected", sign: null, reason: "body_mismatch", longitudeDeltaDegrees: null };
  }

  if (normalizedIdentity(candidate.engine) === normalizedIdentity(reference.engine)) {
    return { status: "rejected", sign: null, reason: "same_engine_not_independent", longitudeDeltaDegrees: null };
  }

  if (normalizedIdentity(candidate.source) === normalizedIdentity(reference.source)) {
    return { status: "rejected", sign: null, reason: "same_source_not_independent", longitudeDeltaDegrees: null };
  }

  if (candidate.inputTimestamp !== reference.inputTimestamp) {
    return { status: "rejected", sign: null, reason: "timestamp_mismatch", longitudeDeltaDegrees: null };
  }

  const longitudeDeltaDegrees = circularLongitudeDelta(candidate.longitude, reference.longitude);

  if (candidate.sign !== reference.sign) {
    return { status: "rejected", sign: null, reason: "sign_disagreement", longitudeDeltaDegrees };
  }

  if (longitudeDeltaDegrees > policy.maximumLongitudeDeltaDegrees) {
    return { status: "rejected", sign: null, reason: "longitude_outside_tolerance", longitudeDeltaDegrees };
  }

  // Agreement alone does not establish a discrete sign if the approved
  // angular tolerance overlaps a boundary, including the Pisces/Aries wrap.
  const boundaryTolerance = policy.maximumLongitudeDeltaDegrees + Number.EPSILON * 360;
  if (distanceToSignBoundary(candidate.longitude) <= boundaryTolerance
    || distanceToSignBoundary(reference.longitude) <= boundaryTolerance) {
    return { status: "rejected", sign: null, reason: "sign_boundary_within_tolerance", longitudeDeltaDegrees };
  }

  if (candidate.sign !== ZODIAC_SIGNS[Math.floor(candidate.longitude / 30)]
    || reference.sign !== ZODIAC_SIGNS[Math.floor(reference.longitude / 30)]) {
    return { status: "rejected", sign: null, reason: "sign_longitude_mismatch", longitudeDeltaDegrees };
  }

  return {
    status: "verified",
    body: candidate.body,
    sign: candidate.sign,
    longitudeDeltaDegrees,
    candidate,
    reference,
    policyId: policy.policyId,
    verifiedAt: new Date().toISOString(),
  };
}
