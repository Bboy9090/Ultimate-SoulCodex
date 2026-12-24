import { test, expect } from "@playwright/test";

test.use({ serviceWorkers: "block" });

test("a saved-in-memory shared card is withheld when offline or revoked on revisit", async ({ page, context }) => {
  const token = "synthetic-wave38-share";
  let revoked = false;
  let calls = 0;
  let releaseRevalidation;
  const revalidation = new Promise(resolve => { releaseRevalidation = resolve; });
  await page.route(`**/api/public-shares/${token}`, async route => {
    calls++;
    if (revoked) {
      await revalidation;
      return route.fulfill({ status: 404, json: { message: "Synthetic revoked share" } });
    }
    return route.fulfill({ json: { version: 1, fields: { displayName: "Synthetic public share", sunSign: "Virgo" } } });
  });
  await page.goto(`/shared/${token}`);
  await expect(page.getByRole("heading", { name: "Synthetic public share" })).toBeVisible();
  await context.setOffline(true);
  await expect(page.getByRole("heading", { name: "Connection required" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Synthetic public share" })).toHaveCount(0);
  await context.setOffline(false);
  await expect(page.getByRole("heading", { name: "Synthetic public share" })).toBeVisible();
  await page.getByRole("link", { name: "Create your Soul Codex" }).click();
  await expect(page).toHaveURL(/\/create$/);
  revoked = true;
  const before = calls;
  await page.goBack();
  await expect(page.getByRole("status").filter({ hasText:"Checking shared Soul Codex card" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Synthetic public share" })).toHaveCount(0);
  await expect.poll(() => calls).toBeGreaterThan(before);
  releaseRevalidation();
  await expect(page.getByRole("heading", { name: "Shared card unavailable" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Synthetic public share" })).toHaveCount(0);
});
