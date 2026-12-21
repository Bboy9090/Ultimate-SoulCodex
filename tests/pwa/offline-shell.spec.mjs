import { mkdir } from "node:fs/promises";
import { chromium, devices, expect, test, webkit } from "@playwright/test";

const BASE_URL = "http://127.0.0.1:4173";
const BROWSER_TYPES = { chromium, webkit };

function persistentContextOptions(browserName) {
  const descriptor = browserName === "webkit" ? devices["iPhone 15"] : devices["Desktop Chrome"];
  const { defaultBrowserType: _defaultBrowserType, ...deviceOptions } = descriptor;
  return {
    ...deviceOptions,
    headless: true,
    locale: "en-US",
    serviceWorkers: "allow",
  };
}

async function waitForServiceWorkerControl(page) {
  await page.evaluate(async () => {
    if (!("serviceWorker" in navigator)) throw new Error("Service workers are not supported by this browser engine");
    await navigator.serviceWorker.ready;
  });

  await expect
    .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), {
      message: "The production page never became controlled by the SoulCodex service worker",
      timeout: 20_000,
    })
    .toBe(true);
}

async function assertStoredProfileVisible(page) {
  await expect(page.getByRole("heading", { name: "Offline Browser Test", exact: true })).toBeVisible();
  await expect(page.getByText("Core numbers", { exact: true })).toBeVisible();
  await expect(page.getByTestId("local-astronomy-unresolved-panel")).toBeVisible();
  await expect(page.getByTestId("button-verify-online-profile")).toBeVisible();
}

async function createLocalCodex(page) {
  await page.goto(`${BASE_URL}/create`, { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("input-name")).toBeVisible();
  await expect(page.getByTestId("button-onboarding-next")).toBeVisible();

  await page.getByTestId("input-name").fill("Offline Browser Test");
  await page.getByTestId("input-birth-date").fill("1990-09-17");
  await page.getByTestId("input-birth-time").fill("11:11");
  await page.getByTestId("button-onboarding-next").click();
  await page.getByTestId("input-birth-location").fill("Bronx, New York");
  await page.getByTestId("button-location-lookup").click();

  await expect(page.getByTestId("birthplace-resolution-status")).toContainText("city reference point, not exact birth-site coordinates");
  await page.getByText("Advanced accuracy details", { exact: true }).click();
  await expect(page.getByLabel("Latitude", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Latitude", { exact: true })).toHaveValue("40.8448");
  await expect(page.getByLabel("Longitude", { exact: true })).toHaveValue("-73.8648");
  await expect(page.getByLabel("Birth-place timezone", { exact: true })).toHaveValue("America/New_York");
  await page.getByTestId("button-onboarding-next").click();
  await expect(page.getByTestId("button-create-profile")).toBeVisible();

  await Promise.all([
    page.waitForURL(/\/profile\/local-/),
    page.getByTestId("button-create-profile").click(),
  ]);

  await assertStoredProfileVisible(page);
  return page.url();
}

async function assertOfflineProfile(page, profileUrl) {
  await page.goto(profileUrl, { waitUntil: "domcontentloaded" });
  await assertStoredProfileVisible(page);

  await page.reload({ waitUntil: "domcontentloaded" });
  await assertStoredProfileVisible(page);
}

test("validates local persistence and supported browser offline behavior", async ({ browserName }, testInfo) => {
  const browserType = BROWSER_TYPES[browserName];
  if (!browserType) throw new Error(`Unsupported browser project: ${browserName}`);

  const userDataDir = testInfo.outputPath(`persistent-${browserName}`);
  await mkdir(userDataDir, { recursive: true });
  const options = persistentContextOptions(browserName);

  let context = await browserType.launchPersistentContext(userDataDir, options);
  let page = context.pages()[0] ?? (await context.newPage());
  let profileUrl;

  try {
    profileUrl = await createLocalCodex(page);
    await waitForServiceWorkerControl(page);
    await page.reload({ waitUntil: "domcontentloaded" });
    await assertStoredProfileVisible(page);
  } finally {
    await context.close();
  }

  context = await browserType.launchPersistentContext(userDataDir, options);
  page = context.pages()[0] ?? (await context.newPage());

  try {
    if (browserName === "chromium") {
      // Chromium supports the strictest automated gate: relaunch the persistent
      // browser with networking disabled before directly opening the saved route.
      await context.setOffline(true);
      await assertOfflineProfile(page, profileUrl);
    } else {
      // Playwright's Linux WebKit aborts navigation internally when its offline
      // switch is enabled. Validate the Safari-relevant guarantees it can model:
      // IndexedDB survives a complete restart and the relaunched engine regains
      // service-worker control over the saved local profile.
      await page.goto(profileUrl, { waitUntil: "domcontentloaded" });
      await assertStoredProfileVisible(page);
      await waitForServiceWorkerControl(page);
      await page.reload({ waitUntil: "domcontentloaded" });
      await assertStoredProfileVisible(page);
    }

    const persisted = await page.evaluate(async profileId => {
      const active = JSON.parse(localStorage.getItem("soulcodex.activeProfile.v1") ?? "null");
      const db = await new Promise((resolve, reject) => {
        const req = indexedDB.open("soulcodex-offline", 1);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      try {
        const saved = await new Promise((resolve, reject) => {
          const req = db.transaction("profiles", "readonly").objectStore("profiles").get(profileId);
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });
        const evidence = row => ({ id: row?.id, latitude: String(row?.latitude), longitude: String(row?.longitude), timezone: row?.timezone, birthTime: row?.birthTime });
        return { active: evidence(active), saved: evidence(saved) };
      } finally { db.close(); }
    }, new URL(profileUrl).pathname.split("/").pop());
    const expected = { id: new URL(profileUrl).pathname.split("/").pop(), latitude: "40.8448", longitude: "-73.8648", timezone: "America/New_York", birthTime: "11:11" };
    expect(persisted.active).toEqual(expected);
    expect(persisted.saved).toEqual(expected);

    const registrationState = await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      return {
        controlled: Boolean(navigator.serviceWorker.controller),
        registered: Boolean(registration),
      };
    });
    expect(registrationState).toEqual({ controlled: true, registered: true });
  } catch (error) {
    const screenshotPath = testInfo.outputPath(`browser-failure-${browserName}.png`);
    await page.screenshot({ path: screenshotPath, fullPage: true }).catch(() => undefined);
    await testInfo.attach("pwa-browser-failure", { path: screenshotPath, contentType: "image/png" }).catch(() => undefined);
    throw error;
  } finally {
    await context.setOffline(false).catch(() => undefined);
    await context.close();
  }
});