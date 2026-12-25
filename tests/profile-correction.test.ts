import assert from "node:assert/strict";
import test from "node:test";
import { generateFoundationOfflineCodexProfile } from "../client/src/lib/foundationOfflineCodex.ts";
import { inspectLocalNarrativeBinding } from "../client/src/lib/localNarrativeReceipt.ts";
import { correctedActiveMirror, correctionInputs, rebuildCorrectedProfile, saveProfileCorrection } from "../client/src/lib/profileCorrection.ts";
import { loadOfflineProfile, replaceOfflineProfile, saveOfflineProfile } from "../client/src/lib/offlineProfileStore.ts";
import { loadActiveProfile, saveActiveProfile } from "../client/src/lib/ActiveProfileRepository.ts";
import { profileNeedsOnlineVerification, reconcileOfflineProfile } from "../client/src/lib/profileVerificationReconciliation.ts";
import { calcLifePath } from "@soulcodex/core";

class TestStorage {
  values = new Map<string, string>();
  failActive = false;
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) {
    if (this.failActive && key === "soulcodex.activeProfile.v1") throw new Error("Test-only active storage write failure");
    this.values.set(key, value);
  }
  removeItem(key: string) { this.values.delete(key); }
}
const originalInput = { name: "Correction fixture", birthDate: "1990-09-17", birthTime: "11:11", fullBirthName: "Correction Fixture",
  birthLocation: "Bronx, New York", timezone: "America/New_York", latitude: "40.8448", longitude: "-73.8648" };
const correctedInput = { ...originalInput, birthDate: "1991-11-18", birthTime: "08:12", birthLocation: "Chicago, Illinois, United States", timezone: "America/Chicago", latitude: "41.8781", longitude: "-87.6298" };
const baseline = (id = "local-correction") => generateFoundationOfflineCodexProfile(originalInput, { id, generatedAt: "2026-12-20T12:00:00Z", includeNameNumerology: false });
function storage() {
  const result = new TestStorage();
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: result });
  return result;
}

test("correction rebuilds deterministic results but retains local identity and original creation date", () => {
  const original = baseline();
  const old = { ...original, verifiedAstrologyData: { rising: { sign: "Aries", verificationStatus: "verified" } },
    remoteSync: { status: "verified-online" }, humanDesignData: { status: "verified", type: "Projector" },
    biography: "Historical result" };
  const corrected = rebuildCorrectedProfile(old, correctedInput, false, true, "2026-12-21T01:00:00Z");
  assert.equal(corrected.id, old.id);
  assert.equal(corrected.createdAt, old.createdAt);
  assert.equal(corrected.updatedAt, "2026-12-21T01:00:00Z");
  assert.equal(corrected.birthDate, correctedInput.birthDate);
  assert.equal(corrected.timezone, correctedInput.timezone);
  assert.equal(corrected.latitude, correctedInput.latitude);
  assert.equal(corrected.longitude, correctedInput.longitude);
  assert.equal(corrected.numerologyData.lifePath, calcLifePath(correctedInput.birthDate));
  assert.notEqual(corrected.numerologyData.lifePath, original.numerologyData.lifePath);
  assert.equal((corrected as any).verifiedAstrologyData, undefined);
  assert.equal((corrected as any).remoteSync, undefined);
  assert.equal((corrected as any).birthEvidenceInput, undefined);
  assert.equal(corrected.humanDesignData, undefined);
  assert.equal(corrected.astrologyData.risingSign, "");
  assert.deepEqual(corrected.astrologyData.houses, []);
  assert.doesNotMatch(corrected.biography, /Historical result/);
  assert.equal(inspectLocalNarrativeBinding(corrected, corrected.depthInterpretation), "matches");
  assert.equal(profileNeedsOnlineVerification(corrected), true);
});

test("invalid, unconfirmed, no-op and ambiguous coordinate corrections never rebuild", () => {
  const original = baseline();
  assert.throws(() => rebuildCorrectedProfile(original, correctedInput, false, false), /Confirm the location/);
  assert.throws(() => rebuildCorrectedProfile(original, { ...correctedInput, timezone: "" }, false, true), /Timezone is required/);
  assert.throws(() => rebuildCorrectedProfile(original, { ...correctedInput, latitude: "0x10" }, false, true), /decimal coordinates/);
  assert.throws(() => rebuildCorrectedProfile(original, { ...correctedInput, longitude: "" }, false, true), /both coordinates/);
  assert.throws(() => rebuildCorrectedProfile(original, { ...correctedInput, birthDate: "2020-02-31" }, false, true), /date|day/i);
  assert.throws(() => rebuildCorrectedProfile(original, correctionInputs(original), false, true), /No birth details changed/);
  const previous = { ...original, depthInterpretation: { ...original.depthInterpretation, evidence: [
    ...original.depthInterpretation.evidence, { system: "mirror", claimKind: "observed" },
  ] } } as any;
  assert.throws(() => rebuildCorrectedProfile(previous, correctedInput, false, true), /saved assessment evidence/);
});

test("unknown-time correction does not invent an instant, timezone or coordinate", () => {
  const profile = rebuildCorrectedProfile(baseline(), { ...correctedInput, birthTime: "", timezone: "", latitude: "", longitude: "" }, false, false);
  assert.equal(profile.birthTime, null);
  assert.equal((profile as any).birthTimeStatus, "unknown");
  assert.equal(profile.timezone, "");
  assert.equal(profile.latitude, null);
  assert.equal(profile.longitude, null);
  assert.equal(profile.astrologyData.risingSign, "");
  assert.equal(profileNeedsOnlineVerification(profile), true);
});

test("successful save changes both stores but not another person's data or derived records", async () => {
  const saved = storage();
  const original = baseline();
  await saveOfflineProfile(original);
  const other = baseline("local-other");
  await saveOfflineProfile(other);
  assert.equal(saveActiveProfile(correctedActiveMirror(original)).success, true);
  saved.setItem("soulTodayCard", JSON.stringify({ profileId: original.id, date: "2026-12-21", personalDayNumber: 9 }));
  saved.setItem("test-user-reflections", JSON.stringify({ profileId: original.id, note: "Keep" }));
  const updated = await saveProfileCorrection(original, correctedInput, false, true);
  assert.equal(updated.id, original.id);
  const active = loadActiveProfile().profile!;
  assert.equal(active.id, original.id);
  assert.equal(active.birthDate, correctedInput.birthDate);
  assert.equal(active.risingSign, null);
  assert.equal(active.remoteId, undefined);
  assert.equal((await loadOfflineProfile(original.id))?.birthDate, correctedInput.birthDate);
  assert.deepEqual(await loadOfflineProfile(other.id), other);
  assert.equal(saved.getItem("soulTodayCard"), null);
  assert.match(saved.getItem("test-user-reflections") ?? "", /Keep/);
});

test("a correction never changes an unrelated active profile or its Today card", async () => {
  const saved = storage();
  const original = baseline(), other = baseline("local-other");
  await saveOfflineProfile(original);
  assert.equal(saveActiveProfile(correctedActiveMirror(other)).success, true);
  saved.setItem("soulTodayCard", JSON.stringify({ profileId: other.id, personalDayNumber: 9 }));
  await saveProfileCorrection(original, correctedInput, false, true);
  assert.equal(loadActiveProfile().profile?.id, other.id);
  assert.match(saved.getItem("soulTodayCard") ?? "", /local-other/);
});

test("late updates and stale editor snapshots cannot overwrite the corrected same ID", async () => {
  storage();
  const original = baseline();
  await saveOfflineProfile(original);
  const corrected = await saveProfileCorrection(original, correctedInput, false, true);
  await assert.rejects(replaceOfflineProfile(original, { ...original, updatedAt: "2026-12-21T01:20:00Z" }), /changed or was removed/);
  await assert.rejects(saveProfileCorrection(original, { ...correctedInput, name: "Stale edit" }, false, true), /changed or was removed/);
  assert.equal((await loadOfflineProfile(original.id))?.name, corrected.name);
  assert.throws(() => reconcileOfflineProfile(corrected, {}, undefined, original), /changed during verification/);
});

test("active storage failure rolls back the just-written local correction", async () => {
  const saved = storage();
  const original = baseline();
  await saveOfflineProfile(original);
  assert.equal(saveActiveProfile(correctedActiveMirror(original)).success, true);
  saved.failActive = true;
  await assert.rejects(saveProfileCorrection(original, correctedInput, false, true), /could not update the active profile/);
  assert.equal((await loadOfflineProfile(original.id))?.birthDate, original.birthDate);
  assert.equal(loadActiveProfile().profile?.birthDate, original.birthDate);
});
