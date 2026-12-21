import { expect, test } from "@playwright/test";

// Isolated browser route fixtures intentionally exercise transient/terminal
// HTTP failures. They are not evidence of production authentication or storage.
test.use({ serviceWorkers: "block", viewport: { width: 390, height: 844 } });

const token = "A".repeat(43);
const pendingKey = "soulcodex.pendingCircleInvite";
const contactsKey = "soulcodex.connections.v1";

async function mockAccount(page) {
  await page.route("**/api/auth/user", route => route.fulfill({ json: { id: "wave40-fixture-account" } }));
}

test("People saves and edits a known sign with no house, without replacing the person", async ({ page }) => {
  const errors = [];
  page.on("pageerror", failure => errors.push(failure.message));
  await page.goto("/people", { waitUntil: "domcontentloaded" });
  await page.getByRole("textbox", { name: "Name or nickname" }).fill("Example friend");
  await page.getByLabel("Friend chart sign").selectOption("Virgo");
  expect(await page.getByLabel("Friend chart house").inputValue()).toBe("");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Moon in Virgo · House unknown", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Compare", exact: true })).toBeVisible();
  const original = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).connections[0], contactsKey);
  expect(original.placements).toEqual([{ key: "moon", sign: "Virgo" }]);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Edit Example friend" }).click();
  await page.getByRole("textbox", { name: "Name or nickname" }).fill("Example corrected");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("button", { name: "Edit Example corrected" })).toBeVisible();
  const edited = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).connections[0], contactsKey);
  expect(edited.id).toBe(original.id);
  expect(edited.createdAt).toBe(original.createdAt);
  expect(edited.placements).toEqual(original.placements);
  expect(errors).toEqual([]);
});

test("temporary invite failure preserves the exact token and retries; explicit expiry retires it", async ({ page }) => {
  await mockAccount(page);
  let mode = "offline";
  await page.route(`**/api/soul-circle/invites/${token}/preview`, route => {
    if (mode === "offline") return route.fulfill({ status: 503, json: { code: "storage_unavailable", message: "Temporary fixture error" } });
    if (mode === "expired") return route.fulfill({ status: 410, json: { code: "invite_unavailable", message: "Fixture invite expired" } });
    return route.fulfill({ json: { inviterName: "Example inviter", expiresAt: "2099-01-01T00:00:00.000Z" } });
  });
  await page.goto(`/circle/join/${token}`, { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Invite check unavailable" })).toBeVisible();
  await expect(page.getByTestId("circle-join-accept")).toHaveCount(0);
  expect(await page.evaluate(key => sessionStorage.getItem(key), pendingKey)).toBe(token);
  mode = "online";
  await page.getByTestId("circle-join-retry").click();
  await expect(page.getByRole("heading", { name: "Example inviter invited you" })).toBeVisible();
  await expect(page.getByTestId("circle-join-accept")).toBeEnabled();
  expect(await page.evaluate(key => sessionStorage.getItem(key), pendingKey)).toBe(token);
  mode = "expired";
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "This invite is no longer available" })).toBeVisible();
  expect(await page.evaluate(key => sessionStorage.getItem(key), pendingKey)).toBeNull();
});

test("a failed friend roster is not reported as empty, and retry verifies a genuinely empty roster", async ({ page }) => {
  await mockAccount(page);
  let unavailable = true;
  await page.route("**/api/soul-circle/friends", route => unavailable
    ? route.fulfill({ status: 503, json: { message: "Temporary fixture error" } })
    : route.fulfill({ json: [] }));
  await page.route("**/api/soul-circle/invites", route => route.fulfill({ json: [] }));
  await page.route("**/api/soul-circle/notifications", route => route.fulfill({ json: { unread: 0, items: [] } }));
  await page.goto("/circle", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("circle-load-failed")).toBeVisible();
  await expect(page.getByTestId("circle-empty")).toHaveCount(0);
  unavailable = false;
  await page.getByTestId("circle-retry").click();
  await expect(page.getByTestId("circle-empty")).toBeVisible();
  await expect(page.getByTestId("circle-load-failed")).toHaveCount(0);
});
