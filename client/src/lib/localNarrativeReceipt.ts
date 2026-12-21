import { sha256 } from "@noble/hashes/sha256";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils";
import { birthEvidenceInput } from "./profileBirthEvidence";

export const LOCAL_NARRATIVE_POLICY = "foundation-local-numerology-v1";
export type LocalNarrativeBinding = "matches" | "mismatch" | "unsupported" | "unbound";

type RecordValue = Record<string, unknown>;
type Receipt = {
  version: 1;
  policy: typeof LOCAL_NARRATIVE_POLICY;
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

/** Missing, unsupported, and changed receipts are never promoted to matching. */
export function inspectLocalNarrativeBinding(profile: object, depth: unknown): LocalNarrativeBinding {
  const data = record(profile);
  const payload = record(depth);
  if (!data || !payload || !("generationReceipt" in payload)) return "unbound";
  const receipt = record(payload.generationReceipt);
  if (!receipt || receipt.version !== 1 || receipt.policy !== LOCAL_NARRATIVE_POLICY ||
    typeof receipt.includeNameNumerology !== "boolean" ||
    typeof receipt.salt !== "string" || !/^[a-f0-9]{32}$/.test(receipt.salt) ||
    typeof receipt.digest !== "string" || !/^[a-f0-9]{64}$/.test(receipt.digest)) return "unsupported";
  const expected = digestFor(data, payload, receipt.includeNameNumerology, receipt.salt);
  return expected !== null && expected === receipt.digest ? "matches" : "mismatch";
}
