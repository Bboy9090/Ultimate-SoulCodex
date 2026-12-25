import { sha256 } from "@noble/hashes/sha256";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils";
import { birthEvidenceInput, staleBirthEvidenceReason } from "./profileBirthEvidence";
import { hasVerifiedHumanDesignTrust } from "./humanDesignTrust";

export const LOCAL_NARRATIVE_POLICY = "foundation-local-numerology-v1";
export const VERIFIED_LOCAL_NARRATIVE_POLICY = "foundation-local-verified-chart-v2";
export type LocalNarrativeBinding = "matches" | "mismatch" | "unsupported" | "unbound";

type RecordValue = Record<string, unknown>;
type Receipt = ({ version: 1; policy: typeof LOCAL_NARRATIVE_POLICY } |
  { version: 2; policy: typeof VERIFIED_LOCAL_NARRATIVE_POLICY }) & {
  includeNameNumerology: boolean;
  salt: string;
  digest: string;
};

function record(value: unknown): RecordValue | null {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as RecordValue : null;
}

/** Canonical JSON persists the same data across storage round trips and key-order changes. */
function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_key, item) => {
    if (item && typeof item === "object" && !Array.isArray(item)) {
      return Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]]));
    }
    return item;
  });
}

/** The receipt covers ONLY local numerology; no raw birth inputs are copied into it.
 * The salted digest is private profile metadata, not an anonymous ID, signature,
 * independently verified calculation, or a claim of scientific validity. */
function digestFor(profile: RecordValue, depth: RecordValue, includeNameNumerology: boolean, salt: string): string | null {
  if (typeof profile.id !== "string" || !profile.id.startsWith("local-")) return null;
  const birth = birthEvidenceInput(profile);
  const numbers = record(profile.numerologyData);
  const evidence = depth.evidence;
  if (!birth || !numbers || depth.version !== 1 || !Array.isArray(evidence) || !evidence.length ||
    evidence.some(entry => record(entry)?.system !== "numerology")) return null;
  const { generationReceipt: _receipt, ...payload } = depth;
  const input = {
    version: 1, policy: LOCAL_NARRATIVE_POLICY, salt, profileId: profile.id, birth,
    includeNameNumerology,
    fullBirthName: includeNameNumerology && typeof profile.fullBirthName === "string" ? profile.fullBirthName.trim() || null : null,
    lifePath: numbers.lifePath,
    expression: includeNameNumerology ? numbers.expression ?? null : null,
    soulUrge: includeNameNumerology ? numbers.soulUrge ?? null : null,
    narrative: payload,
  };
  return bytesToHex(sha256(utf8ToBytes(canonicalJson(input))));
}

/** Bind the exact persisted input snapshot used by a NEW qualified chart synthesis.
 * Include the admitted HD source only when it actually contributed to the narrative.
 * A changed source receipt (even with unchanged signs) conservatively requires review.
 * This private hash is not a signature, independent ephemeris check or proof of psychology. */
function verifiedDigestFor(profile: RecordValue, depth: RecordValue, includeNameNumerology: boolean, salt: string): string | null {
  const birth = birthEvidenceInput(profile);
  const chart = record(profile.verifiedAstrologyData ?? profile.astrologyData);
  const numbers = record(profile.numerologyData);
  if (typeof profile.id !== "string" || !profile.id.startsWith("local-") ||
    !birth || birth.mode !== "known" || birth.latitude === null || birth.longitude === null ||
    !profile.birthEvidenceInput || staleBirthEvidenceReason(profile, true) || !chart || !numbers ||
    depth.version !== 1 || !Array.isArray(depth.evidence)) return null;
  if (includeNameNumerology !== (numbers.expression != null || numbers.soulUrge != null)) return null;
  const entries = depth.evidence.map(record);
  if (entries.some(entry => !entry || !["numerology", "astrology", "human-design"].includes(String(entry.system)))) return null;
  // An exact reading must carry the actual verified Big Three references, not
  // merely an astrology label, a range-stable reference or a cached legacy alias.
  if (!["sun", "moon", "rising"].every(body => entries.some(entry =>
    entry?.id === `verified.astrology.${body}` && entry.system === "astrology" && entry.provenanceStatus === "externally-verified"))) return null;
  const hdEntries = entries.filter(entry => entry?.system === "human-design");
  const hd = record(profile.humanDesignData);
  if (hdEntries.length && (hdEntries.length !== 1 || hdEntries[0]?.id !== "verified.human-design.core" ||
    hdEntries[0]?.provenanceStatus !== "externally-verified" || !hasVerifiedHumanDesignTrust(hd))) return null;
  // Bind only the admitted core/bodygraph inputs and their trust envelope.
  // Definition, variables and incarnation-cross names are not qualified
  // synthesis inputs: a change to them must not invalidate this reading.
  const hdSource = hdEntries.length && hd ? Object.fromEntries([
    "type", "strategy", "authority", "profile", "centers", "channels", "activatedGates",
    "status", "engine", "source", "calculatedAt", "inputTimestampUtc", "verificationReceiptId", "independentSource", "verifiedAt",
  ].map(key => [key, hd[key]])) : null;
  const { generationReceipt: _receipt, ...payload } = depth;
  return bytesToHex(sha256(utf8ToBytes(canonicalJson({
    version: 2, policy: VERIFIED_LOCAL_NARRATIVE_POLICY, salt,
    profileId: profile.id, birth, includeNameNumerology, displayName: profile.name,
    fullBirthName: includeNameNumerology && typeof profile.fullBirthName === "string" ? profile.fullBirthName.trim() || null : null,
    lifePath: numbers.lifePath,
    expression: includeNameNumerology ? numbers.expression ?? null : null,
    soulUrge: includeNameNumerology ? numbers.soulUrge ?? null : null,
    chart, humanDesign: hdSource,
    narrative: payload,
    biography: profile.biography, dailyGuidance: profile.dailyGuidance, archetypeData: profile.archetypeData,
  }))));
}

/** Only call at the local synthesis boundary, after the narrative has passed validation.
 * Never create a receipt for an old stored narrative during a read or repair-by-label. */
export function sealLocalNarrative<T extends object>(profile: object, depth: T, includeNameNumerology: boolean): T {
  const data = record(profile);
  const payload = record(depth);
  if (!data || !payload || "generationReceipt" in payload || !globalThis.crypto?.getRandomValues) return depth;
  const salt = bytesToHex(globalThis.crypto.getRandomValues(new Uint8Array(16)));
  const digest = digestFor(data, payload, includeNameNumerology, salt);
  if (!digest) return depth;
  const generationReceipt: Receipt = { version: 1, policy: LOCAL_NARRATIVE_POLICY, includeNameNumerology, salt, digest };
  return { ...depth, generationReceipt };
}

/** Only called after the production full-chart reconciliation and fresh validated
 * synthesis succeed. Existing receipts are immutable; this is not a read migration. */
export function sealVerifiedLocalNarrative<T extends object>(profile: object, depth: T): T {
  const data = record(profile);
  const payload = record(depth);
  const numbers = record(data?.numerologyData);
  if (!data || !payload || !numbers || "generationReceipt" in payload || !globalThis.crypto?.getRandomValues) return depth;
  const includeNameNumerology = numbers.expression != null || numbers.soulUrge != null;
  const salt = bytesToHex(globalThis.crypto.getRandomValues(new Uint8Array(16)));
  const digest = verifiedDigestFor(data, payload, includeNameNumerology, salt);
  if (!digest) return depth;
  const generationReceipt: Receipt = { version: 2, policy: VERIFIED_LOCAL_NARRATIVE_POLICY, includeNameNumerology, salt, digest };
  return { ...depth, generationReceipt };
}

/** Missing, unsupported, and changed receipts are never promoted to matching. */
export function inspectLocalNarrativeBinding(profile: object, depth: unknown): LocalNarrativeBinding {
  const data = record(profile);
  const payload = record(depth);
  if (!data || !payload || !("generationReceipt" in payload)) return "unbound";
  const receipt = record(payload.generationReceipt);
  if (!receipt || !((receipt.version === 1 && receipt.policy === LOCAL_NARRATIVE_POLICY) ||
      (receipt.version === 2 && receipt.policy === VERIFIED_LOCAL_NARRATIVE_POLICY)) ||
    typeof receipt.includeNameNumerology !== "boolean" ||
    typeof receipt.salt !== "string" || !/^[a-f0-9]{32}$/.test(receipt.salt) ||
    typeof receipt.digest !== "string" || !/^[a-f0-9]{64}$/.test(receipt.digest)) return "unsupported";
  const digest = receipt.version === 2 ? verifiedDigestFor : digestFor;
  const expected = digest(data, payload, receipt.includeNameNumerology, receipt.salt);
  return expected !== null && expected === receipt.digest ? "matches" : "mismatch";
}
