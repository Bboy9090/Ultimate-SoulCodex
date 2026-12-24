import { expect, test } from "@playwright/test";

async function createLocal(page) {
  await page.goto("/create", { waitUntil: "domcontentloaded" });
  await page.getByTestId("input-name").fill("QA Local Correction");
  await page.getByTestId("input-birth-date").fill("1990-09-17");
  await page.getByTestId("input-birth-time").fill("11:11");
  await page.getByTestId("button-onboarding-next").click();
  await page.getByTestId("input-birth-location").fill("Bronx, New York");
  await page.getByTestId("button-location-lookup").click();
  await page.getByTestId("button-onboarding-next").click();
  await expect(page.getByTestId("checkbox-online-verification")).not.toBeChecked();
  await Promise.all([page.waitForURL(/\/profile\/local-/), page.getByTestId("button-create-profile").click()]);
  return new URL(page.url()).pathname;
}

async function savedProfile(page, id) {
  return page.evaluate(id => new Promise((resolve, reject) => {
    const request = indexedDB.open("soulcodex-offline", 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      const tx = database.transaction("profiles", "readonly");
      const read = tx.objectStore("profiles").get(id);
      read.onsuccess = () => resolve(read.result);
      read.onerror = () => reject(read.error);
      tx.oncomplete = () => database.close();
    };
  }), id);
}

test("same-ID explicit correction clears stale location, saves both real stores and refreshes reading", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const actualVerificationRequests = [];
  page.on("request", request => {
    if (request.method() === "POST" && request.url().includes("/api/verification/profile")) actualVerificationRequests.push(request.url());
  });
  const path = await createLocal(page);
  const id = path.split("/").at(-1);
  const original = await savedProfile(page, id);
  expect(original.birthDate).toBe("1990-09-17");

  const reading = await page.context().newPage();
  await reading.goto(`/reading/${id}`, { waitUntil: "domcontentloaded" });
  await expect(reading.locator("main")).toContainText("QA Local Correction");

  await page.getByTestId("edit-local-birth-details").click();
  const editor = page.getByTestId("offline-profile-correction");
  await expect(editor).toBeVisible();
  await expect(page.getByTestId("profile-clarity-reading-link")).toBeHidden();
  await page.getByTestId("correct-birthLocation").fill("Chicago, Illinois");
  await expect(page.getByTestId("correct-timezone")).toHaveValue("");
  await expect(page.getByTestId("correct-latitude")).toHaveValue("");
  await expect(page.getByTestId("correct-longitude")).toHaveValue("");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(editor).toHaveCount(0);
  await expect(page.getByTestId("profile-clarity-reading-link")).toBeVisible();
  expect((await savedProfile(page, id)).birthLocation).toBe(original.birthLocation);

  await page.getByTestId("edit-local-birth-details").click();
  await page.getByTestId("correct-name").fill("QA Same Identity Revised");
  await page.getByTestId("correct-birthDate").fill("1991-11-18");
  await page.getByTestId("correct-birthLocation").fill("Chicago, Illinois");
  await page.getByRole("button", { name: "Find location details" }).click();
  await expect(page.getByTestId("correction-location-proposal")).toBeVisible();
  await expect(page.getByTestId("save-profile-correction")).toBeDisabled();
  await page.getByRole("button", { name: "Confirm this place" }).click();
  await expect(page.getByTestId("correct-timezone")).toHaveValue("America/Chicago");
  await expect(page.getByTestId("correct-accuracy-confirmed")).toBeChecked();
  await expect(page.getByTestId("save-profile-correction")).toBeEnabled();
  const correctionScreenshot = testInfo.outputPath("ProfileCorrection_Confirmed.png");
  await editor.screenshot({path: correctionScreenshot});
  await testInfo.attach("correction-confirmed-mobile", { path: correctionScreenshot, contentType: "image/png" });
  await page.getByTestId("save-profile-correction").click();
  await expect(page.getByTestId("profile-correction-saved")).toBeVisible();
  await expect(page.getByTestId("profile-clarity-reading-link")).toBeVisible();
  await expect(page.getByRole("heading", { name: "QA Same Identity Revised", exact: true })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`${path}$`));
  const updated = await savedProfile(page, id);
  expect(updated.id).toBe(id);
  expect(updated.createdAt).toBe(original.createdAt);
  expect(updated.birthDate).toBe("1991-11-18");
  expect(updated.timezone).toBe("America/Chicago");
  expect(updated.latitude).toBe("41.8781");
  expect(updated.verifiedAstrologyData).toBeUndefined();
  expect(updated.humanDesignData).toBeUndefined();
  const active = await page.evaluate(() => JSON.parse(localStorage.getItem("soulcodex.activeProfile.v1")));
  expect(active.id).toBe(id);
  expect(active.birthDate).toBe(updated.birthDate);
  expect(active.numerologyData.lifePath).toBe(updated.numerologyData.lifePath);
  expect(actualVerificationRequests).toHaveLength(0);
  // Same-account second page hears the active mirror storage event; a cached
  // reading must not continue rendering the prior name or input-bound findings.
  await expect(reading.locator("main")).toContainText("QA Same Identity Revised");
  await reading.close();
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "QA Same Identity Revised", exact: true })).toBeVisible();
  await page.goto("/compatibility", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: /QA Same Identity Revised Compatibility/i })).toBeVisible();
});
