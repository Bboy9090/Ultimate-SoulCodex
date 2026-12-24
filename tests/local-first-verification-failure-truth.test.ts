import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const formUrl = new URL("../client/src/pages/local-first-input-form.tsx", import.meta.url);

test("local-first creation distinguishes completed verification from deferred failure", async () => {
  const source = await readFile(formUrl, "utf8");

  assert.match(source, /Promise<boolean>/);
  assert.match(source, /!navigator\.onLine\) return false/);
  assert.match(source, /return !profileNeedsOnlineVerification\(hydrated\);/);
  assert.match(source, /currentActive\?\.id === localProfile\.id/);
  assert.match(source, /return false;/);
  assert.match(source, /verificationCompleted = await requestVerificationWhenOnline/);
  assert.match(source, /online verification request completed/);
  assert.match(source, /online verification did not complete/);
  assert.match(source, /Any supported results were saved/);
  assert.match(source, /No unresolved result was guessed or promoted/);
});

test("creation-time verification cannot overwrite a concurrently corrected saved profile", async () => {
  const source = await readFile(formUrl, "utf8");
  const verification = source.slice(source.indexOf("async function requestVerificationWhenOnline"), source.indexOf("export default function LocalFirstInputForm"));
  assert.match(verification, /await replaceOfflineProfile\(latestLocal, hydrated\)/);
  assert.doesNotMatch(verification, /await saveOfflineProfile\(hydrated\)/);
  assert.ok(verification.indexOf("await replaceOfflineProfile(latestLocal, hydrated)") < verification.indexOf("const currentActive = loadActiveProfile"));
});
