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
  await page.getByText("Optional friend chart placements", { exact: true }).click();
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

// Keep both visible navigation paths in lockstep with the existing hosted smoke
// and verify actual destination content, not just the click or URL.
test("desktop and mobile People navigation open the concise saved-people screen", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByTestId("link-people").click();
  await expect(page).toHaveURL(/\/connections$/);
  await expect(page.getByRole("heading", { name: "Your people. Their consent.", exact: true })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByTestId("button-menu").click();
  await page.getByTestId("link-people-mobile").click();
  await expect(page).toHaveURL(/\/connections$/);
  await expect(page.getByRole("heading", { name: "Your people. Their consent.", exact: true })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Name or nickname" })).toBeVisible();
});

// Test-only pairwise endpoint fixtures. These exercise the production React flow and
// permission response contract, not real account authentication or persistent grants.
test("shared chart fields are visible; changing picks never changes the current disclosure until saved", async ({ page }) => {
  await mockAccount(page);
  const id = "wave46-consent-fixture";
  let grant = { fields: ["comparisonChart"], expiresAt: "2027-06-01T00:00:00Z" };
  let preview = { comparisonChart: [{ key: "venus", sign: "Libra", house: 6 }] };
  let badDelete = true;
  let shares = 0;
  const row = () => ({ id, displayName: "Soul Circle friend", since: "2026-01-01T00:00:00Z",
    theirChartStatus: "shared", theirChart: { comparisonChart: [{ key: "moon", sign: "Virgo", house: 4 }] }, iShare: grant });
  await page.route("**/api/soul-circle/friends", route => route.fulfill({ json: [row()] }));
  await page.route(`**/api/soul-circle/friends/${id}`, route => route.fulfill({ json: { ...row(), myPreview: preview } }));
  await page.route(`**/api/soul-circle/friends/${id}/share`, route => {
    const request = route.request();
    if (request.method() === "PUT") {
      shares++;
      const selected = request.postDataJSON();
      expect(selected).toEqual({ fields: ["moonSign"] });
      grant = { fields: selected.fields, expiresAt: "2027-06-01T00:00:00Z" };
      preview = { moonSign: "Cancer" };
      return route.fulfill({ json: { ...grant, preview } });
    }
    expect(request.method()).toBe("DELETE");
    if (badDelete) return route.fulfill({ status: 200, json: { success: true } }); // violates the real 204 contract
    grant = null;
    preview = null;
    return route.fulfill({ status: 204, body: "" });
  });
  await page.goto(`/circle/${id}`, { waitUntil: "domcontentloaded" });
  const theirs = page.getByTestId("circle-theirs"), mine = page.getByTestId("circle-my-preview");
  await expect(theirs).toBeVisible();
  await theirs.getByText("Their shared planets and houses (1)", {exact:true}).click();
  await expect(theirs.locator("dd").filter({hasText:"Virgo · House 4"})).toBeVisible();
  await mine.getByText("Your shared planets and houses (1)", {exact:true}).click();
  await expect(mine).toContainText("Libra · House 6");
  await page.getByRole("button", {name:"Clear picks",exact:true}).click();
  await expect(page.getByTestId("circle-save-sharing")).toBeDisabled();
  await expect(page.getByTestId("circle-sharing-draft-note")).toContainText("Stop sharing");
  await expect(mine).toContainText("Libra · House 6");
  expect(shares).toBe(0);
  await page.getByTestId("circle-field-moonSign").check();
  await page.getByTestId("circle-save-sharing").click();
  await expect(page.getByTestId("circle-sharing-receipt")).toContainText("Sharing saved.");
  await expect(mine).toContainText("Cancer");
  await expect(mine).not.toContainText("Libra");
  expect(shares).toBe(1);
  await page.getByTestId("circle-stop-sharing").click();
  await expect(page.getByRole("alert").filter({hasText:"Could not stop sharing"})).toBeVisible();
  await expect(mine).toContainText("Cancer");
  await expect(page.getByTestId("circle-sharing-receipt")).toHaveCount(0);
  badDelete = false;
  await page.getByTestId("circle-stop-sharing").click();
  await expect(page.getByTestId("circle-sharing-receipt")).toContainText("Sharing stopped.");
  await expect(mine).toHaveCount(0);
});

test("offline roster hides chart and stale names; a fresh roster, not an old notification, decides who remains visible", async ({page,context}) => {
  await mockAccount(page);
  const id = "wave46-private-fixture", name = "Consented old name";
  let revoked = false;
  const row = { id, displayName:name, since:"2026-01-01T00:00:00Z", iShare:null, theirChartStatus:"shared", theirChart:{displayName:name,sunSign:"Virgo"} };
  await page.route("**/api/soul-circle/friends", route => route.fulfill({ json: revoked ? [] : [row] }));
  await page.route("**/api/soul-circle/invites", route => route.fulfill({ json: [] }));
  await page.route("**/api/soul-circle/notifications", route => route.fulfill({ json: { unread:1, items:[{id:"stale-notice",kind:"friend_joined",linkId:id,createdAt:row.since,read:false,friendName:name}] } }));
  await page.goto("/circle", { waitUntil:"domcontentloaded" });
  await expect(page.getByTestId(`circle-friend-${id}`)).toContainText("Virgo");
  await expect(page.getByTestId("circle-update-stale-notice")).toContainText(name);
  await context.setOffline(true);
  await expect(page.getByTestId("circle-roster-expired")).toBeVisible();
  await expect(page.getByTestId(`circle-friend-${id}`)).toHaveCount(0);
  await expect(page.getByTestId("circle-updates")).toHaveCount(0);
  await expect(page.getByText(name,{exact:true})).toHaveCount(0);
  revoked = true;
  await context.setOffline(false);
  await expect(page.getByTestId("circle-empty")).toBeVisible();
  await expect(page.getByTestId("circle-update-stale-notice")).toHaveCount(0);
  await expect(page.getByText(name,{exact:true})).toHaveCount(0);
});
