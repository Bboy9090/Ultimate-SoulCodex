import { resolveCivilTimeStrict } from '../compute/civil-time.js';

/**
 * Canonical Placement Verification Types
 *
 * Single source of truth for placement verification state and evidence.
 * Shared by all subsystems (astrology, numerology, human design).
 *
 * These types define:
 * - VerificationState: The lifecycle of a placement from calculation to independent verification
 * - PlacementEvidence: Metadata about where the placement came from and how to trust it
 * - PlacementLike: A placement value that may not yet be fully verified
 * - VerifiedPlacement: A placement that has passed all verification checks
 *
 * Do not redeclare locally; import from @soulcodex/core.
 *
 * Authority Split for Placement Verification:
 * - VerificationState = placement lifecycle (unresolved → calculated → verified)
 * - PlacementEvidence = source + engine + timestamps + comparison metadata
 *
 * Sun placement:
 * - Never requires birth time for sign (moves ~1°/day)
 * - Missing time → do NOT set unresolvedReason
 * - State: 'calculated' (repeatable but not yet independently verified)
 *
 * Moon placement:
 * - Requires exact birth time (moves ~12°/day)
 * - Missing time → verificationStatus: 'requires_verified_birth_time'
 * - State: 'calculated' if time available
 *
 * Rising (Ascendant) placement:
 * - Requires exact birth time (changes ~1°/4 minutes)
 * - Also requires birth location (local horizon depends on observer position)
 * - Missing time → 'requires_verified_birth_time'
 * - Missing location → 'requires_location'
 * - Has time + location → 'calculated'
 */

export type EvidenceState =
  | "verified"
  | "stable_across_range"
  | "conditional"
  | "unavailable";

export interface ConditionalValueRange {
  value: string;
  startLocalTime?: string | null;
  endLocalTime?: string | null;
  /** Distinguishes both occurrences of a repeated DST wall-clock minute. */
  utcOffsetMinutes?: number | null;
}

export interface RangeEvidence {
  resolutionMinutes: number;
  rangeStartLocal: string;
  rangeEndLocal: string;
  timezone?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  testedValues: number;
  expectedValues?: number;
  validLocalMinutes?: number;
  nonexistentLocalMinutes?: number;
  ambiguousLocalMinutes?: number;
  invalidLocalMinutes?: number;
}

/** Accept only complete 1-minute civil-day evidence; legacy 1,440-minute receipts remain readable. */
export function hasCompleteMinuteRangeEvidence(range: Partial<RangeEvidence> | null | undefined): boolean {
  if (
    range?.resolutionMinutes !== 1 ||
    typeof range.rangeStartLocal !== "string" ||
    typeof range.rangeEndLocal !== "string"
  ) return false;
  const date = /^(\d{4}-\d{2}-\d{2})T00:00$/.exec(range.rangeStartLocal)?.[1];
  if (!date || range.rangeEndLocal !== `${date}T23:59`) return false;
  // Validate the stated civil day even for old receipts without a zone.
  if (resolveCivilTimeStrict(date, "12:00", "UTC").status !== "valid") return false;
  if (range.expectedValues === undefined) {
    if (range.testedValues !== 1440) return false;

    // A legacy receipt may omit the newer civil-day counters entirely. If any
    // of those counters are present, however, they must describe an ordinary
    // 1,440-minute day exactly. This prevents a forged or partially migrated
    // DST-transition receipt from being accepted merely because testedValues
    // was rewritten to 1,440.
    const legacyCounters = [
      range.validLocalMinutes,
      range.nonexistentLocalMinutes,
      range.ambiguousLocalMinutes,
      range.invalidLocalMinutes,
    ];
    if (legacyCounters.some((value) => value !== undefined)) {
      if (
        range.validLocalMinutes !== 1440 ||
        range.nonexistentLocalMinutes !== 0 ||
        range.ambiguousLocalMinutes !== 0 ||
        range.invalidLocalMinutes !== 0
      ) return false;
    }

    // Old receipts cannot certify a transition day: they sampled only 1,440
    // wall-clock labels, silently missing a gap or a repeated occurrence.
    if (range.timezone) {
      const first = resolveCivilTimeStrict(date, "00:00", range.timezone);
      const last = resolveCivilTimeStrict(date, "23:59", range.timezone);
      if (first.status !== "valid" || last.status !== "valid") return false;
      const firstOffset = first.candidateUtcOffsetsMinutes[0];
      const lastOffset = last.candidateUtcOffsetsMinutes[0];
      if (!Number.isInteger(firstOffset) || firstOffset !== lastOffset) return false;
    }
    return true;
  }

  const expected = range.expectedValues;
  const tested = range.testedValues;
  const valid = range.validLocalMinutes;
  const nonexistent = range.nonexistentLocalMinutes;
  const ambiguous = range.ambiguousLocalMinutes;
  const invalid = range.invalidLocalMinutes;
  if (![expected, tested, valid, nonexistent, ambiguous, invalid].every(
    (n) => typeof n === "number" && Number.isSafeInteger(n) && n >= 0,
  )) return false;
  if (!(expected! > 0 && tested === expected && invalid === 0 &&
    valid! + nonexistent! === 1440 && ambiguous! <= valid! &&
    expected === valid! + ambiguous!)) return false;
  // New receipts must identify the civil timezone. When both endpoints are
  // unique, the net offset change must match the skipped/repeated minutes.
  // Endpoints on a transition may themselves be ambiguous or nonexistent.
  if (typeof range.timezone !== "string" || !range.timezone.trim()) return false;
  const first = resolveCivilTimeStrict(date, "00:00", range.timezone);
  const last = resolveCivilTimeStrict(date, "23:59", range.timezone);
  if (first.status === "invalid" || last.status === "invalid") return false;
  if (first.status === "valid" && last.status === "valid") {
    if (last.candidateUtcOffsetsMinutes[0] - first.candidateUtcOffsetsMinutes[0] !== nonexistent! - ambiguous!) return false;
  }
  return true;
}

export type SynthesisEvidenceMode = "use" | "branch_only" | "exclude";

export function synthesisModeForEvidenceState(state: EvidenceState): SynthesisEvidenceMode {
  if (state === "verified" || state === "stable_across_range") return "use";
  if (state === "conditional") return "branch_only";
  return "exclude";
}

export type VerificationState =
  | "verified"                         // Independent verification complete
  | "calculated"                       // Calculated but not independently verified
  | "pending_independent_verification" // Waiting for external verification
  | "pending_ephemeris"                // Waiting for ephemeris provider
  | "requires_verified_birth_time"     // Cannot calculate without exact time
  | "requires_location"                // Cannot calculate without coordinates
  | "approximate"                      // Estimated/approximated result
  | "unresolved"                       // Insufficient information
  | "unknown";                         // State not determined

export interface PlacementEvidence {
  source?: string | null;              // Where result came from
  engine?: string | null;              // Which calculator/system
  calculatedAt?: string | null;        // ISO 8601 timestamp
  comparisonSource?: string | null;    // Reference for verification
  confidence?: number | null;          // Numeric 0-100 (optional)
  inputTimestamp?: string | null;      // UTC timestamp of input data
  candidateSource?: string | null;     // Candidate calculation source (e.g., ephemeris engine)
  candidateEngine?: string | null;     // Candidate calculation engine version
  candidateCalculatedAt?: string | null; // Candidate calculation timestamp
  referenceSource?: string | null;     // Independent reference source (e.g., JPL Horizons)
  referenceEngine?: string | null;     // Independent reference engine version
  referenceCalculatedAt?: string | null; // Independent reference timestamp
  policyId?: string | null;            // Verification policy applied (e.g., ASTRO-LONGITUDE-v1)
  evidenceReceiptId?: string | null;   // Audit trail receipt ID
  evidenceArtifactId?: string | null;  // Audit trail artifact ID
  longitudeDeltaDegrees?: number | null; // Verification precision delta (for astrology)
}

export interface PlacementLike {
  sign?: string | null;
  degree?: number | null;
  verificationStatus?: VerificationState | string | null;
  status?: VerificationState | string | null;
  provenance?: PlacementEvidence | null;
  evidence?: PlacementEvidence | null;
  evidenceState?: EvidenceState | null;
  rangeEvidence?: RangeEvidence | null;
  conditionalValues?: ConditionalValueRange[] | null;
}

export interface VerifiedPlacement {
  sign: string;
  degree?: number;
  verificationStatus: "verified";
  evidenceState?: "verified";
  evidence: PlacementEvidence;
}
