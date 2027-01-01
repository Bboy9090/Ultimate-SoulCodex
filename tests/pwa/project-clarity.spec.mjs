import { expect, test } from "@playwright/test";

async function createProfile(page, birthTime = "11:11", birthDate = "1990-09-17") {
  await page.goto("/create", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("input-name")).toBeVisible();
  await expect(page.getByTestId("button-onboarding-next")).toBeVisible();

  await page.getByTestId("input-name").fill("Clarity Browser Test");
  await page.getByTestId("input-birth-date").fill(birthDate);
  await page.getByTestId("input-birth-time").fill(birthTime);
  await page.getByTestId("button-onboarding-next").click();
  await page.getByTestId("input-birth-location").fill("Bronx, New York");
  await page.getByTestId("button-location-lookup").click();
  await page.getByTestId("button-onboarding-next").click();
  await expect(page.getByTestId("checkbox-online-verification")).not.toBeChecked();
  await expect(page.getByTestId("button-create-profile")).toBeVisible();

  await Promise.all([
    page.waitForURL(/\/profile\/local-/),
    page.getByTestId("button-create-profile").click(),
  ]);

  return new URL(page.url()).pathname;
}

test("Project Clarity reuses one saved profile across home, identity, timeline, and compatibility", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.waitForURL(/\/create$/);
  await expect(page.getByTestId("input-name")).toBeVisible();

  await page.goto("/compatibility", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: /Compatibility starts with one saved identity\./i })).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Create profile" })).toHaveAttribute("href", "/create");

  const profilePath = await createProfile(page);

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: /Clarity Browser Test/i })).toBeVisible();

  const savedIdentityLinks = page.locator(`a[href="${profilePath}"]`);
  await expect(savedIdentityLinks.first()).toHaveAttribute("href", profilePath);

  await page.goto(profilePath, { waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL(new RegExp(`${profilePath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));

  await page.goto("/timeline", { waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL(/\/timeline$/);

  await page.goto("/compatibility", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: /Clarity Browser Test Compatibility/i })).toBeVisible();
  const explorer = page.getByRole("link", { name: /Open Compatibility map/i });
  await expect(explorer).toHaveAttribute("href", "/compatibility/explorer");

  await explorer.click();
  await expect(page).toHaveURL(/\/compatibility\/explorer$/);
  await expect(page.getByRole("heading", { name: /Clarity Browser Test Compatibility map/i })).toBeVisible();

  await page.goto("/compatibility", { waitUntil: "domcontentloaded" });
  const comparePerson = page.getByTestId("compatibility-compare-person");
  await expect(comparePerson).toHaveAttribute("href", "/compatibility/compare");
  await comparePerson.click();
  await expect(page).toHaveURL(/\/compatibility\/compare$/);
  await expect(page.getByTestId("comparison-active-identity")).toHaveText("Clarity Browser Test stays loaded.");
  await expect(page.getByText(/Clarity Browser Test stays loaded/i)).toBeVisible();
  const comparisonDisclosure = page.getByText("What this comparison uses", { exact: true });
  await comparisonDisclosure.click();
  await expect(page.getByText(/Your name, birth date, birth location, biography, Moon, Rising, and Human Design are not included/)).toBeVisible();
  await comparisonDisclosure.click();
  await expect(page.getByTestId("comparison-active-identity")).toBeVisible();

  await page.getByTestId("compatibility-person-name").fill("Comparison Person");
  await page.getByTestId("compatibility-person-sun").selectOption("Pisces");
  await page.getByTestId("compatibility-person-submit").click();

  // This PWA harness intentionally returns 503 for cloud APIs. The browser
  // contract here is graceful degradation, not a fabricated offline match.
  await expect(page.getByRole("heading", { name: "Compatibility is unavailable" })).toBeVisible();
  await expect(page.locator("body")).not.toContainText(/overall score|soulmate percentage/i);
});

test("a partial verified chart keeps its wheel, personal planet meanings and Free reading available", async ({ page, browserName }, testInfo) => {
  test.skip(process.env.SOUL_CODEX_TEST_PARTIAL_CHART !== "1", "Requires the explicit test-only verification backend fixture.");
  const runtimeErrors = [];
  page.on("pageerror", error => runtimeErrors.push(error.message));
  // The fixture is served by the harness over HTTP, including through the PWA service worker.
  await createProfile(page, "10:10");
  await page.getByRole("button", { name: "Verify complete profile systems", exact: true }).click();
  await expect(page.getByTestId("verified-natal-chart")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Unavailable locally without verified placements.", exact: true })).toHaveCount(0);
  const system = page.getByTestId("interactive-planetary-system");
  await system.getByRole("button", { name: "☿ Mercury Virgo · verified", exact: true }).click();
  const selected = system.getByTestId("planetary-system-selection");
  await expect(selected).toContainText("Mercury in Virgo");
  await expect(selected).toContainText("House 11");
  await expect(selected).toContainText("perception, language, learning");
  await expect(selected).toContainText("Try this in your life");
  for (const width of [320, 390, 768, 1365]) {
    await page.setViewportSize({ width, height: 900 });
    const geometry = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
    expect(geometry.scroll, `personal chart overflow at ${width}px`).toBeLessThanOrEqual(geometry.width + 1);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const pause = system.getByRole("button", { name: "Pause cosmic motion", exact: true });
  await pause.click();
  await expect(system.getByRole("button", { name: "Resume cosmic motion", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(system.getByRole("button", { name: /cosmic motion/ })).toHaveCount(0);
  const motionSamples = await system.locator("svg").evaluate(async svg => {
    const sample = () => [...svg.querySelectorAll("g, circle")].map(node => `${node.getAttribute("style")}:${node.getAttribute("r")}`);
    // Compare several rendered frames to prove the loops stopped, not just the label.
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
    const before = sample();
    for (let i = 0; i < 8; i++) await new Promise(requestAnimationFrame);
    return { before, after: sample() };
  });
  expect(motionSamples.after).toEqual(motionSamples.before);
  await system.locator('g[aria-label^="Moon in Virgo;"]').evaluate(node => node.focus());
  await page.keyboard.press("Enter");
  await expect(selected).toContainText("emotional needs");
  await system.getByRole("button", { name: "☉ Sun Virgo · verified", exact: true }).click();
  await expect(selected).toContainText("identity, vitality");
  await testInfo.attach("personal-chart-phone.png", { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });
  await page.getByRole("link", { name: "Open the full Free reading", exact: true }).click();
  const inspector = page.getByTestId("reading-systems-inspector");
  await expect(inspector.locator('[aria-label="Western Astrology"]')).toBeHidden();
  await inspector.getByRole("button", { name: "Explore your systems and charts", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(inspector.getByRole("button", { name: "Explore your systems and charts", exact: true })).toHaveAttribute("aria-expanded", "true");
  await expect(inspector.getByRole("region", { name: "Western Astrology", exact: true })).toBeVisible();
  await expect(inspector.getByRole("region", { name: "Western Astrology", exact: true })).toContainText("Virgo");
  const numbers = inspector.getByRole("region", { name: "Numerology", exact: true });
  await expect(numbers).toContainText("Life Path");
  await expect(inspector.getByTestId("system-result-life-path").locator("dd").first()).toHaveText("9");
  await expect(inspector.getByTestId("system-result-expression")).toContainText("Not available in this reading");
  const reflection=inspector.getByTestId("synthesis-reflection-inspector");
  await expect(reflection).toBeVisible();
  await reflection.getByRole("button",{name:"Shared themes",exact:true}).focus();
  await page.keyboard.press("Enter");
  const shared=reflection.getByTestId("synthesis-reflection");
  await expect(shared).toHaveCount(1);
  await expect(shared).toContainText("making help useful rather than limitless");
  await expect(shared).toContainText("When to set it aside");
  await shared.getByText("Inspect source receipts",{exact:true}).click();
  await expect(shared.getByText("verified · verified-source",{exact:true})).toBeVisible();
  await expect(shared.getByText("deterministic · calculated",{exact:true})).toBeVisible();
  await reflection.getByRole("button",{name:"Contrasts",exact:true}).click();
  await expect(reflection.getByText("No admitted reflection matches this filter.")).toBeVisible();
  await reflection.getByRole("button",{name:"All reflections",exact:true}).click();
  await expect(shared.first()).toBeVisible();
  await expect(inspector.getByRole("link", { name: "Open this profile's full charts and evidence" })).toHaveAttribute("href", new URL(page.url()).pathname.replace("/reading/", "/profile/"));
  const readings = page.getByRole("region", { name: "Your planetary placement readings", exact: true });
  await expect(readings).toContainText("Sun in Virgo · House 11");
  await expect(readings).toContainText("Moon in Virgo · House 11");
  await expect(readings).toContainText("Mercury in Virgo · House 11");
  await expect(readings.getByTestId("chart-house-count")).toHaveText("3");
  await expect(readings.getByTestId("chart-sign-only-count")).toHaveText("0");
  await expect(readings).toContainText("friendships, groups, collective projects");
  const planetFocus = readings.getByTestId("planetary-reading-focus");
  await expect(planetFocus.getByRole("button", {name:/Sun in Virgo/})).toHaveAttribute("aria-pressed", "true");
  await planetFocus.getByRole("button", {name:/Mercury in Virgo/}).click();
  await expect(planetFocus.getByTestId("planetary-focus-result")).toContainText("Mercury in Virgo");
  await expect(planetFocus.getByTestId("planetary-focus-result").getByRole("heading", {name:"Possible strength"})).toBeVisible();
  await expect(planetFocus.getByTestId("planetary-focus-result").getByRole("heading", {name:"Potential tension"})).toBeVisible();
  await expect(planetFocus.getByTestId("planetary-focus-result")).toContainText("One thing to try:");
  await expect(planetFocus.getByRole("button", {name:/Mercury in Virgo/})).toHaveAttribute("aria-pressed", "true");
  const observatory=planetFocus.getByTestId("personal-planet-observatory");
  await expect(observatory.locator('[data-material="mercury"]')).toHaveCount(1);
  await observatory.getByRole("button",{name:"Surface view",exact:true}).click();
  await expect(observatory.locator(".sco-personal-orbit")).toHaveAttribute("viewBox","91 91 138 138");
  await expect(observatory.getByRole("button",{name:"Surface view",exact:true})).toHaveAttribute("aria-pressed","true");
  await observatory.getByRole("button",{name:"Orbit view",exact:true}).click();
  await expect(observatory.locator(".sco-personal-orbit")).toHaveAttribute("viewBox","0 0 320 320");
  await expect(observatory.getByTestId("personal-orbit-node-mercury")).toBeVisible();
  const before=await observatory.getByTestId("personal-orbit-node-mercury").locator("circle").getAttribute("cx");
  await observatory.getByRole("button",{name:/Moon in Virgo/}).focus();
  await page.keyboard.press("Enter");
  await expect(planetFocus.getByTestId("planetary-focus-result")).toContainText("Moon in Virgo");
  await expect(observatory.locator('[data-material="moon"]')).toHaveCount(1);
  await expect(observatory.locator('[data-material="mercury"]')).toHaveCount(0);
  await expect(observatory.getByTestId("personal-orbit-node-mercury").locator("circle")).toHaveAttribute("cx",before);
  await page.emulateMedia({reducedMotion:"reduce"});
  expect(await observatory.locator(".sco-personal-core").evaluate(e=>getComputedStyle(e).animationName)).toBe("none");
  await page.emulateMedia({reducedMotion:"no-preference"});
  await observatory.getByRole("button",{name:/Mercury in Virgo/}).click();
  const fullLibrary = readings.getByTestId("planetary-full-library");
  await expect(fullLibrary).not.toHaveAttribute("open", "");
  await expect(planetFocus.getByTestId("planetary-focus-result")).toBeVisible();
  await fullLibrary.locator("summary").click();
  await expect(fullLibrary).toHaveAttribute("open", "");
  await expect(fullLibrary.getByRole("heading", {name:/Moon in Virgo/})).toBeVisible();
  for (const width of [320, 390]) {
    await page.setViewportSize({width, height:844});
    const geometry = await page.evaluate(() => ({viewport: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth}));
    expect(geometry.scroll, `expanded personal reading overflow at ${width}px`).toBeLessThanOrEqual(geometry.viewport + 1);
    await expect(planetFocus.getByTestId("planetary-focus-result")).toBeVisible();
  }
  await expect(page.getByTestId("planetary-plus-depth")).toHaveCount(0);
  await expect(page.getByTestId("diamond-saved-depth-summary")).toHaveCount(0);
  await expect(page.getByTestId("diamond-summary-currency")).toHaveCount(0);
  await expect(page.getByRole("complementary", { name: "Free and Plus placement access", exact: true })).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  if (browserName === "webkit") {
    await page.request.post("/__test/navigation-unavailable");
    const directNetwork = await page.request.get(page.url(), { headers: { Accept: "text/html" } });
    expect(directNetwork.status()).toBe(503);
  } else {
    await page.context().setOffline(true);
  }
  await page.reload();
  await page.getByText("Explore your systems and charts", { exact: true }).click();
  await expect(page.getByRole("region", { name: "Your planetary placement readings", exact: true })).toContainText("Mercury in Virgo · House 11");
  await expect(page.getByTestId("planetary-plus-depth")).toHaveCount(0);
  if (browserName === "webkit") await page.request.delete("/__test/navigation-unavailable");
  else await page.context().setOffline(false);
  await testInfo.attach("network-recovery-mode", { body: Buffer.from(browserName === "webkit" ? "WebKit: direct navigation returns 503; service worker restores saved reading. Physical Safari offline remains required." : "Chromium: strict context offline; service worker restores saved reading."), contentType: "text/plain" });
  await page.request.post("/__test/owner-access");
  await page.reload();
  await page.getByText("Explore your systems and charts", { exact: true }).click();
  const depth = page.getByTestId("planetary-plus-depth").first();
  await expect(depth).toBeVisible();
  await depth.locator("summary").click();
  await expect(depth.getByRole("heading", { name: "Relationship context", exact: true })).toBeVisible();
  await expect(depth.getByRole("heading", { name: "Decision worksheet", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Deep dive", exact: true }).click();
  const savedSummary = page.getByTestId("diamond-saved-depth-summary");
  await expect(savedSummary).toBeVisible();
  await expect(savedSummary.getByRole("heading", { name: "Your deeper reading", exact: true })).toBeVisible();
  await expect(savedSummary.getByTestId("diamond-summary-narrative")).toBeVisible();
  await expect(savedSummary.getByTestId("diamond-summary-provenance")).toBeHidden();
  await savedSummary.getByTestId("diamond-summary-receipt").locator("summary").focus();
  await page.keyboard.press("Enter");
  await expect(savedSummary.getByTestId("diamond-summary-provenance")).toBeVisible();
  await expect(savedSummary.getByTestId("diamond-summary-provenance")).toContainText("Source trail:");
  await expect(savedSummary.getByTestId("diamond-summary-provenance")).toContainText(/not proof|not a verified personal finding/);
  await expect(savedSummary.getByTestId("diamond-summary-currency")).toContainText(/Narrative generated \(UTC\):|Narrative generation time is not established/);
  await expect(savedSummary.getByTestId("diamond-summary-currency")).toContainText(/Review its source inputs|This does not establish|Source-input currency cannot be established/);
  await page.goto("/pricing");
  await expect(page.getByText("Soul Codex+ active · Complimentary lifetime owner access", { exact: true })).toBeVisible();
  expect(runtimeErrors).toEqual([]);
});

test("People birthday edits preserve the form and saved contact across reload", async ({ page }) => {
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await createProfile(page);
  await page.goto("/connections", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Name or nickname", { exact: true }).fill("Disposable Birthday QA");
  const birthday = page.getByLabel("Birthday", { exact: true });
  for (const value of ["2010-01-19", "1983-01-19", "2026-11-28", "1990-09-17"]) {
    await birthday.fill(value);
    await birthday.blur();
    await expect(birthday).toHaveValue(value);
    await expect(page.getByText("This section did not open cleanly.", { exact: true })).toHaveCount(0);
    await expect(page.getByLabel("Name or nickname", { exact: true })).toHaveValue("Disposable Birthday QA");
  }
  await page.getByText("Optional friend chart placements", { exact: true }).click();
  await expect(page.getByLabel("Friend chart sign", { exact: true })).toHaveValue("");
  await expect(page.getByLabel("Friend chart house", { exact: true })).toHaveValue("");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByTestId("people-selected-name")).toHaveText("Disposable Birthday QA");
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("people-selected-name")).toHaveText("Disposable Birthday QA");
  expect(errors).toEqual([]);
});

test("saved-person deck switches actual comparison IDs, hides unknowns and rejects removed people", async ({ page }) => {
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await createProfile(page);
  await page.goto("/connections");
  const editor = page.getByTestId("people-editor");
  const opener = page.getByRole("button", { name: "Add person", exact: true });
  await expect(page.getByTestId("people-roster")).toHaveAttribute("aria-busy", "false");
  await expect(editor).toBeVisible();
  await expect(opener).toHaveAttribute("aria-expanded", "true");
  async function addPerson(name, sign) {
    // The same action must work with the automatic empty-state editor and
    // with a populated roster. Never sample an intermediate render.
    await expect(opener).toBeEnabled();
    await opener.click();
    await expect(opener).toHaveAttribute("aria-expanded", "true");
    await expect(editor.getByLabel("Name or nickname")).toBeFocused();
    await editor.getByLabel("Name or nickname").fill(name);
    if (sign) await editor.getByLabel("Sun fallback").selectOption(sign);
    await editor.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByTestId("people-selected-name")).toHaveText(name);
    await expect(editor).toHaveCount(0);
    await expect(opener).toHaveAttribute("aria-expanded", "false");
  }
  await addPerson("Deck Cedar QA", "Virgo");
  await addPerson("Deck Maple QA", "Libra");
  await addPerson("Deck Unknown QA");
  const detail = page.getByTestId("people-selected-detail");
  await expect(detail.getByRole("link", { name: "Compare", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Next saved person" }).click();
  await expect(page.getByTestId("people-selected-name")).toHaveText("Deck Maple QA");
  await expect(detail).not.toContainText("Deck Unknown QA");
  await page.getByRole("button", { name: "Next saved person" }).click();
  await expect(page.getByTestId("people-selected-name")).toHaveText("Deck Cedar QA");
  await expect(page.getByRole("button", { name: "Next saved person" })).toBeDisabled();
  const cedarHref = await detail.getByRole("link", { name: "Compare", exact: true }).getAttribute("href");
  await detail.getByRole("link", { name: "Compare", exact: true }).click();
  const switcher = page.getByTestId("saved-comparison-switcher");
  await expect(switcher.getByTestId("saved-comparison-person")).toHaveText("Deck Cedar QA");
  const mapleLink = switcher.getByRole("link", { name: "Previous comparison: Deck Maple QA" });
  const mapleHref = await mapleLink.getAttribute("href");
  expect(mapleHref).not.toBe(cedarHref);
  await mapleLink.click();
  await expect(switcher.getByTestId("saved-comparison-person")).toHaveText("Deck Maple QA");
  await expect(switcher.getByText("Deck Cedar QA", { exact: true })).not.toBeVisible();
  await expect(switcher.getByRole("button", { name: "Previous comparison unavailable" })).toBeDisabled();
  await page.goto("/connections");
  await page.getByTestId("people-select-"+new URLSearchParams(mapleHref.split("?")[1]).get("connection")).click();
  await expect(page.getByTestId("people-selected-name")).toHaveText("Deck Maple QA");
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Remove Deck Maple QA" }).click();
  await page.goto(mapleHref);
  await expect(page.getByRole("heading", { name: "Saved person unavailable" })).toBeVisible();
  expect(errors).toEqual([]);
});

async function navigateWithinApp(page, path) {
  await page.evaluate(path => { history.pushState(null, "", path); window.dispatchEvent(new PopStateEvent("popstate")); }, path);
  await expect(page).toHaveURL(new RegExp(`${path}$`));
}

test("reading feedback remains separate across two saved profiles and reload", async ({ page }) => {
  const first = await createProfile(page);
  const firstReading = first.replace("/profile/", "/reading/");
  await navigateWithinApp(page, firstReading);
  const inspector = page.getByTestId("reading-systems-inspector");
  const openInspector = async (lifePath, profilePath) => {
    await expect(inspector.getByRole("button", { name: "Explore your systems and charts", exact: true })).toBeVisible();
    await expect(inspector.getByTestId("system-result-life-path")).toBeHidden();
    await inspector.getByRole("button", { name: "Explore your systems and charts", exact: true }).click();
    await expect(inspector.getByRole("button", { name: "Explore your systems and charts", exact: true })).toHaveAttribute("aria-expanded", "true");
    await expect(inspector.getByTestId("system-result-life-path")).toBeVisible();
    await expect(inspector.getByTestId("system-result-life-path").locator("dd").first()).toHaveText(lifePath);
    await expect(inspector.getByRole("link", { name: "Open this profile\u0027s full charts and evidence" })).toHaveAttribute("href", profilePath);
  };
  await openInspector("9", first);
  const fit = () => page.getByRole("group", { name: "Reading fit feedback", exact: true }).first();
  await fit().getByRole("button", { name: "Partly", exact: true }).click();
  await expect(fit().getByRole("button", { name: "Partly", exact: true })).toHaveAttribute("aria-pressed", "true");
  const second = await createProfile(page, "11:11", "1990-09-18");
  expect(second).not.toBe(first);
  const secondReading = second.replace("/profile/", "/reading/");
  await navigateWithinApp(page, secondReading);
  await openInspector("1", second);
  await expect(fit().getByRole("button", { name: "Partly", exact: true })).toHaveAttribute("aria-pressed", "false");
  await fit().getByRole("button", { name: "Not really", exact: true }).click();
  await navigateWithinApp(page, firstReading);
  await openInspector("9", first);
  await expect(fit().getByRole("button", { name: "Partly", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(fit().getByRole("button", { name: "Not really", exact: true })).toHaveAttribute("aria-pressed", "false");
  await navigateWithinApp(page, secondReading);
  await expect(fit().getByRole("button", { name: "Not really", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(fit().getByRole("button", { name: "Not really", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("rendered Plus does not cross logout and Free-account login in the same app runtime", async ({ page }) => {
  test.skip(process.env.SOUL_CODEX_TEST_PARTIAL_CHART !== "1", "Requires isolated HTTP identity fixture.");
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const profile = await createProfile(page);
  const reading = profile.replace("/profile/", "/reading/");
  await page.request.post("/__test/owner-access");
  await page.goto(reading, { waitUntil: "domcontentloaded" });
  await page.evaluate(() => { window.__scIsolationRun = "same-document"; });
  await expect(page.getByRole("button", { name: "Deep dive", exact: true })).toBeEnabled();
  await navigateWithinApp(page, "/settings");
  await page.getByTestId("button-logout").click();
  const form = page.getByTestId("email-account-auth");
  await form.getByLabel("Email", { exact: true }).fill("free@example.invalid");
  await form.getByLabel("Password", { exact: true }).fill("test-fixture-only-password");
  await form.getByRole("button", { name: "Sign in with email", exact: true }).click();
  await expect(page.getByText("test-free-account", { exact: true })).toBeVisible();
  await navigateWithinApp(page, reading);
  await expect(page.getByRole("button", { name: "Deep dive · Plus", exact: true })).toBeDisabled();
  expect(await page.evaluate(() => window.__scIsolationRun)).toBe("same-document");
  expect(errors).toEqual([]);
});


test("Soul Circle hides previous friend and account results, including revocation and in-flight navigation", async ({ page }) => {
  test.skip(process.env.SOUL_CODEX_TEST_PARTIAL_CHART !== "1", "Requires isolated HTTP identities and private-view fixtures.");
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await createProfile(page, "10:10");
  await page.getByRole("button", { name: "Verify complete profile systems", exact: true }).click();
  await expect(page.getByTestId("verified-natal-chart")).toBeVisible();
  await page.request.post("/__test/owner-access");
  await page.goto("/circle", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("circle-friend-qa-circle-first")).toContainText("Owner-only Cedar");
  await page.evaluate(() => { window.__circleSameDocument = true; });
  const orbit = page.getByTestId("circle-orbit");
  await expect(orbit).toBeVisible();
  await orbit.getByTestId("circle-orbit-select-qa-circle-first").click();
  const preview = orbit.getByTestId("circle-orbit-preview");
  await expect(preview.getByRole("heading")).toHaveText("Owner-only Cedar");
  const inserts = preview.getByTestId("circle-orbit-insights").locator("dt");
  await expect(inserts.first()).toBeVisible();
  expect(await inserts.count()).toBeGreaterThanOrEqual(3);
  expect(await inserts.count()).toBeLessThanOrEqual(5);
  const stepper = orbit.getByTestId("circle-friend-stepper");
  await expect(stepper.getByRole("button",{name:"Previous friend"})).toBeDisabled();
  await stepper.getByRole("button",{name:"Next friend"}).click();
  await expect(preview.getByRole("heading")).toHaveText("Owner-only Maple");
  await expect(preview).not.toContainText("Owner-only Cedar");
  await expect(stepper.getByRole("button",{name:"Next friend"})).toBeDisabled();
  await stepper.getByRole("button",{name:"Previous friend"}).click();
  await expect(preview.getByRole("heading")).toHaveText("Owner-only Cedar");
  await orbit.getByTestId("circle-orbit-select-qa-circle-second").click();
  await expect(preview.getByRole("heading")).toHaveText("Owner-only Maple");
  await expect(preview).not.toContainText("Owner-only Cedar");
  await orbit.getByTestId("circle-orbit-select-qa-circle-first").click();
  await expect(preview.getByRole("heading")).toHaveText("Owner-only Cedar");
  await preview.getByTestId("circle-orbit-open").click();
  await expect(page.getByTestId("circle-friend-name")).toHaveText("Owner-only Cedar");
  await expect(page.getByTestId("circle-theirs")).toContainText("Virgo");
  const story = page.getByTestId("circle-relationship-story");
  await expect(story).toContainText("How you might click");
  await expect(story).toContainText("Where you may clash");
  await expect(story).toContainText("Try this together");
  const cedarStory = await story.innerText();
  await expect(story.getByTestId("circle-strength-basis")).toContainText("You: Virgo · Them: Virgo");
  await expect(story.getByTestId("circle-friction-basis")).toContainText("Them: Virgo");
  const lens = page.getByTestId("circle-relationship-lens");
  const interactive = page.getByTestId("circle-interactive-comparison");
  await expect(lens).toBeHidden();
  await interactive.getByText("Explore your interactive comparison",{exact:true}).click();
  await expect(lens).toBeVisible();
  await expect(lens.getByRole("button",{name:"Emotional rhythm"})).toHaveAttribute("aria-pressed","true");
  // The active friend comparison must expose the selected theme and both perspectives to assistive technology.
  await expect(lens.getByRole("status",{name:/Emotional rhythm comparison: your .+, their .+/})).toBeVisible();
  await expect(lens.getByRole("group",{name:"Selected shared placement"})).toContainText("Virgo");
  await lens.getByText("When this reading may not fit",{exact:true}).click();
  await expect(lens.getByTestId("circle-lens-counterexample")).toContainText("shared symbolism is not a reason to expect agreement");
  // Test-only visibility override: exercise the real event handler and DOM removal.
  await page.evaluate(() => {
    Object.defineProperty(document,"visibilityState",{configurable:true,get:()=> "hidden"});
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(lens).toHaveCount(0);
  await expect(page.getByTestId("circle-theirs")).toHaveCount(0);
  await expect(story).toHaveCount(0);
  await expect(page.getByTestId("circle-strength-basis")).toHaveCount(0);
  await expect(page.getByTestId("circle-friend-name")).toHaveText("Shared view expired");
  await page.evaluate(() => {
    delete document.visibilityState;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(page.getByTestId("circle-friend-name")).toHaveText("Owner-only Cedar");
  await interactive.getByText("Explore your interactive comparison",{exact:true}).click();
  await expect(lens).toBeVisible();
  const daily = page.getByTestId("circle-daily-reflection");
  await expect(daily).toBeVisible();
  const cedarDaily = await daily.innerText();
  await daily.getByText("Why this theme?",{exact:true}).click();
  await expect(daily).toContainText("them — Virgo");
  const modes = page.getByTestId("circle-relationship-mode");
  await expect(modes.getByRole("radio",{name:"Friendship",exact:true})).toBeChecked();
  await modes.getByRole("radio",{name:"Romantic",exact:true}).check();
  await expect(story).toContainText("closeness, space");
  await expect(lens).toContainText("closeness, space");
  await modes.getByRole("radio",{name:"Family",exact:true}).check();
  await expect(story).toContainText("Respect the answer");
  await modes.getByRole("radio",{name:"Friendship",exact:true}).check();
  await expect(story).toHaveText(cedarStory, { useInnerText: true });
  const switcher = page.getByTestId("circle-friend-switcher");
  await expect(switcher.getByTestId("circle-switch-friend-qa-circle-first")).toHaveAttribute("aria-current","page");
  await switcher.locator("summary").click();
  await switcher.getByTestId("circle-switch-friend-qa-circle-second").click();
  await expect(page.getByTestId("circle-friend-name")).not.toHaveText("Owner-only Cedar");
  await expect(page.getByTestId("circle-friend-name")).toHaveText("Owner-only Maple");
  await expect(page.getByTestId("circle-theirs")).toContainText("Gemini");
  await expect(story).toContainText("feel acknowledged");
  await expect(story.getByTestId("circle-strength-basis")).toContainText("Them: Leo");
  await expect(daily).toBeVisible();
  expect(await daily.innerText()).not.toBe(cedarDaily);
  await daily.getByText("Why this theme?",{exact:true}).click();
  await expect(daily).toContainText("them — Leo");
  await expect(modes.getByRole("radio",{name:"Friendship",exact:true})).toBeChecked();
  await modes.getByRole("radio",{name:"Family",exact:true}).check();
  await expect(story).toContainText("Respect the answer");
  expect(await story.innerText()).not.toBe(cedarStory);
  await expect(switcher.getByTestId("circle-switch-friend-qa-circle-second")).toHaveAttribute("aria-current","page");
  await switcher.getByRole("link",{name:"← Previous friend",exact:true}).click();
  await expect(page.getByTestId("circle-friend-name")).toHaveText("Owner-only Cedar");
  await expect(modes.getByRole("radio",{name:"Friendship",exact:true})).toBeChecked();
  await page.request.post("/__test/circle-revoked");
  await page.getByRole("button", { name: "Refresh shared results", exact: true }).click();
  await expect(page.getByTestId("circle-friend-missing")).toBeVisible();
  await expect(daily).toHaveCount(0);
  await expect(lens).toHaveCount(0);
  await expect(page.getByTestId("circle-strength-basis")).toHaveCount(0);
  await expect(page.getByText("Owner-only Cedar", { exact: true })).toHaveCount(0);
  await navigateWithinApp(page, "/settings");
  await page.getByTestId("button-logout").click();
  await navigateWithinApp(page, "/circle");
  await expect(page.getByTestId("circle-signed-out")).toBeVisible();
  await expect(page.getByText("Owner-only Maple", { exact: true })).toHaveCount(0);
  await navigateWithinApp(page, "/settings");
  const form = page.getByTestId("email-account-auth");
  await form.getByLabel("Email", { exact: true }).fill("free@example.invalid");
  await form.getByLabel("Password", { exact: true }).fill("test-fixture-only-password");
  await form.getByRole("button", { name: "Sign in with email", exact: true }).click();
  await expect(page.getByText("test-free-account", { exact: true })).toBeVisible();
  await navigateWithinApp(page, "/circle");
  await expect(page.getByTestId("circle-friend-qa-circle-free")).toContainText("Free-only Ash");
  await expect(page.getByText("Owner-only Maple", { exact: true })).toHaveCount(0);
  await navigateWithinApp(page, "/circle/qa-circle-second");
  await expect(page.getByTestId("circle-friend-missing")).toBeVisible();
  await expect(page.getByText("Owner-only Maple", { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => window.__circleSameDocument)).toBe(true);
  expect(errors).toEqual([]);
});

test("personal Atlas opens supported placement meaning and remains usable on phones", async ({ page }) => {
  test.skip(process.env.SOUL_CODEX_TEST_PARTIAL_CHART !== "1", "Requires the explicit test-only verification backend fixture.");
  await createProfile(page, "10:10");
  await page.getByRole("button", { name: "Verify complete profile systems", exact: true }).click();
  await expect(page.getByTestId("verified-natal-chart")).toBeVisible();
  await page.goto("/systems/atlas", {waitUntil:"domcontentloaded"});
  const atlas=page.getByTestId("personal-atlas-overview");
  await expect(atlas).toBeVisible();
  await expect(atlas.getByTestId("chart-house-count")).toHaveText("3");
  await expect(atlas.getByTestId("chart-sign-only-count")).toHaveText("0");
  await atlas.getByTestId("atlas-select-mercury").focus();
  await page.keyboard.press("Enter");
  const reading=atlas.getByTestId("atlas-placement-reading");
  await expect(reading).toContainText("Mercury in Virgo");
  await expect(reading).toContainText("Possible strength");
  await expect(reading).toContainText("Potential shadow");
  await expect(reading).toContainText("Integration");
  for (const width of [320,390,768]) {
    await page.setViewportSize({width,height:844});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
  }
  await atlas.getByTestId("atlas-select-sun").click();
  await expect(reading).toContainText("Sun in Virgo");
  await expect(reading).not.toContainText("Mercury in Virgo");
});

test("Soul Circle refuses old shared fields when the roster narrows consent mid-request", async ({ page }) => {
  test.skip(process.env.SOUL_CODEX_TEST_PARTIAL_CHART !== "1", "Requires explicit isolated conflicting-HTTP-response fixture.");
  await createProfile(page, "10:10");
  await page.getByRole("button", { name: "Verify complete profile systems", exact: true }).click();
  await expect(page.getByTestId("verified-natal-chart")).toBeVisible();
  await page.request.post("/__test/owner-access");
  await page.request.post("/__test/circle-roster-reduced");

  await page.goto("/circle", { waitUntil: "domcontentloaded" });
  const orbit = page.getByTestId("circle-orbit");
  await expect(orbit).toBeVisible();
  await orbit.getByTestId("circle-orbit-select-qa-circle-first").click();
  await expect(orbit.getByTestId("circle-orbit-preview")).toContainText("Shared results could not be loaded.");
  await expect(orbit.getByTestId("circle-orbit-insights")).toHaveCount(0);

  await page.goto("/circle/qa-circle-first", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("alert").filter({ hasText: "Sharing changed while this connection was loading" })).toBeVisible();
  await expect(page.getByTestId("circle-compare")).toHaveCount(0);
  await expect(page.getByTestId("circle-theirs")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Refresh shared results", exact: true })).toBeVisible();
});

// Exercise the actual disclosure in the built reading, retaining every original
// receipt assertion and checking the warning/narrative before opening it.
async function inspectSavedReading(page, card, testInfo, label, { historical = false } = {}) {
  const disclosure = card.getByTestId("diamond-summary-receipt");
  const toggle = disclosure.locator("summary");
  const narrative = card.getByTestId("diamond-summary-narrative");
  await expect(narrative).toBeVisible();
  await expect(disclosure).not.toHaveAttribute("open", "");
  await expect(card.getByTestId("diamond-summary-input-binding")).toBeHidden();
  if (historical) {
    const warning = card.getByTestId("diamond-summary-visible-warning");
    await expect(warning).toBeVisible();
    await expect(warning).toContainText("not used in your current reading chapters");
    expect(await warning.evaluate(node => Boolean(node.compareDocumentPosition(document.querySelector('[data-testid="diamond-summary-narrative"]')) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  } else {
    await expect(card.getByTestId("diamond-summary-visible-status")).toContainText("Saved inputs and narrative match");
  }
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    expect((await toggle.boundingBox()).height).toBeGreaterThanOrEqual(44);
    const geometry = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
    expect(geometry.scroll, `Saved reading overflow at ${width}px`).toBeLessThanOrEqual(geometry.viewport + 1);
  }
  const closed = (await card.boundingBox()).height;
  await testInfo.attach(`${label}-mobile`, { body: await card.screenshot(), contentType: "image/png" });
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(disclosure).toHaveAttribute("open", "");
  const binding = card.getByTestId("diamond-summary-input-binding");
  await expect(binding).toBeVisible();
  await expect(binding).toContainText(historical ? "excluded from current reading chapters" : "saved inputs and narrative match");
  await expect(card.getByTestId("diamond-summary-provenance")).toContainText("Source trail:");
  const time = card.getByTestId("diamond-summary-currency").locator("time");
  await expect(time).toBeVisible();
  const timestamp = await time.getAttribute("datetime");
  expect(timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  expect(await time.textContent()).toMatch(/UTC|GMT/);
  expect(await time.textContent()).not.toContain(timestamp);
  await expect(card.getByTestId("diamond-summary-currency")).toContainText(timestamp);
  const opened = (await card.boundingBox()).height;
  expect(opened).toBeGreaterThan(closed);
  await testInfo.attach(`${label}-expanded-mobile`, { body: await card.screenshot(), contentType: "image/png" });
  await testInfo.attach(`${label}-height`, { body: Buffer.from(JSON.stringify({ closed, opened, saved: opened - closed })), contentType: "application/json" });
  await toggle.click();
  await expect(disclosure).not.toHaveAttribute("open", "");
  await expect(binding).toBeHidden();
  await expect(narrative).toBeVisible();
  if (historical) await expect(card.getByTestId("diamond-summary-visible-warning")).toBeVisible();
}

test("local generation receipt persists through reload and quarantines changed inputs across Identity and Reading", async ({ page }, testInfo) => {
  test.skip(process.env.SOUL_CODEX_TEST_PARTIAL_CHART !== "1", "Requires isolated Plus entitlement fixture.");
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const profilePath = await createProfile(page, "11:11");
  const id = profilePath.split("/").pop();
  const readingPath = profilePath.replace("/profile/", "/reading/");
  await page.request.post("/__test/owner-access");
  await page.goto(profilePath, { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("identity-current-depth")).toContainText("receipt matches the saved inputs and narrative");
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("identity-current-depth")).toContainText("receipt matches the saved inputs and narrative");

  await page.goto(readingPath, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Deep dive", exact: true }).click();
  const summary = page.getByTestId("diamond-saved-depth-summary");
  await inspectSavedReading(page, summary, testInfo, "local-receipt-matched");

  // Modify only the isolated browser fixture's persisted inputs. Leave timestamps
  // and old narrative intact to prove the digest, not chronology, detects the change.
  const prior = await page.evaluate(async (profileId) => {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open("soulcodex-offline", 1);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction("profiles", "readwrite");
        const store = tx.objectStore("profiles");
        let original;
        tx.oncomplete = () => resolve(original);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error ?? new Error("Fixture update aborted"));
        const request = store.get(profileId);
        request.onsuccess = () => {
          const profile = request.result;
          if (!profile?.depthInterpretation?.generationReceipt?.digest) {
            tx.abort();
            return;
          }
          original = {
            summary: profile.depthInterpretation.claritySummary.summary,
            digest: profile.depthInterpretation.generationReceipt.digest,
          };
          store.put({
            ...profile,
            birthTime: "11:12",
            dailyGuidance: "STALE SAVED GUIDANCE FIXTURE",
            archetypeData: { ...profile.archetypeData, strengths: ["STALE CACHED STRENGTH FIXTURE"] },
          });
        };
      });
    } finally {
      db.close();
    }
  }, id);
  expect(prior.digest).toMatch(/^[a-f0-9]{64}$/);
  expect(prior.summary.length).toBeGreaterThan(0);

  await page.goto(profilePath, { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("identity-historical-depth")).toBeVisible();
  await expect(page.getByTestId("identity-current-depth")).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText(/STALE SAVED GUIDANCE FIXTURE|STALE CACHED STRENGTH FIXTURE/);
  await page.getByRole("link", { name: "Review the saved reading", exact: true }).click();
  await page.getByRole("button", { name: "Deep dive", exact: true }).click();
  await expect(summary.getByRole("heading", { name: "Historical reading · review required", exact: true })).toBeVisible();
  await expect(summary).toContainText(prior.summary);
  await inspectSavedReading(page, summary, testInfo, "local-receipt-historical", { historical: true });
  await expect(page.locator("body")).not.toContainText(prior.digest);
  expect(errors).toEqual([]);
});

test("verified-chart generation receipt persists and quarantines changed Human Design evidence", async ({ page }, testInfo) => {
  test.skip(process.env.SOUL_CODEX_TEST_PARTIAL_CHART !== "1", "Requires isolated full-chart and owner-access fixtures.");
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const profilePath = await createProfile(page, "11:11");
  const id = profilePath.split("/").pop();
  const readingPath = profilePath.replace("/profile/", "/reading/");
  await page.context().addCookies([{ name: "sc-test-full-chart-receipt", value: "1", url: new URL(page.url()).origin }]);
  await page.request.post("/__test/owner-access");
  await page.goto(profilePath, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Verify complete profile systems", exact: true }).click();
  const current = page.getByTestId("identity-current-depth");
  await expect(current).toContainText("receipt matches the saved inputs and narrative");

  // Inspect the actual IndexedDB record, not a fabricated DOM receipt.
  const stored = async (mutate = false) => page.evaluate(async ({ profileId, mutate }) => {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open("soulcodex-offline", 1);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction("profiles", mutate ? "readwrite" : "readonly");
        const store = tx.objectStore("profiles");
        let snapshot;
        tx.oncomplete = () => resolve(snapshot);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error ?? new Error("Fixture update aborted"));
        const req = store.get(profileId);
        req.onsuccess = () => {
          const profile = req.result;
          if (!profile?.depthInterpretation?.generationReceipt) { tx.abort(); return; }
          snapshot = { receipt: profile.depthInterpretation.generationReceipt,
            summary: profile.depthInterpretation.claritySummary.summary,
            evidence: profile.depthInterpretation.evidence.map(entry => entry.id),
            hdProfile: profile.humanDesignData?.profile };
          // Same birth inputs and same timestamp, but different admitted HD core.
          if (mutate) store.put({ ...profile, humanDesignData: { ...profile.humanDesignData, profile: "1/3" } });
        };
      });
    } finally { db.close(); }
  }, { profileId: id, mutate });

  await expect.poll(async () => (await stored()).receipt.version).toBe(2);
  const prior = await stored();
  expect(prior.receipt.policy).toBe("foundation-local-verified-chart-v2");
  expect(prior.evidence).toContain("verified.astrology.sun");
  expect(prior.evidence).toContain("verified.human-design.core");
  expect(prior.hdProfile).toBe("2/5");
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(current).toContainText("receipt matches the saved inputs and narrative");
  expect((await stored()).receipt).toEqual(prior.receipt);

  await page.goto(readingPath, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Deep dive", exact: true }).click();
  const summary = page.getByTestId("diamond-saved-depth-summary");
  await inspectSavedReading(page, summary, testInfo, "verified-receipt-matched");
  await page.setViewportSize({ width: 1365, height: 900 });
  await testInfo.attach("verified-receipt-desktop", { body: await summary.screenshot(), contentType: "image/png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await stored(true);
  await page.goto(profilePath, { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("identity-historical-depth")).toBeVisible();
  await expect(current).toHaveCount(0);
  await page.getByRole("link", { name: "Review the saved reading", exact: true }).click();
  await page.getByRole("button", { name: "Deep dive", exact: true }).click();
  await expect(summary.getByRole("heading", { name: "Historical reading · review required", exact: true })).toBeVisible();
  await expect(summary).toContainText(prior.summary);
  await inspectSavedReading(page, summary, testInfo, "verified-receipt-historical", { historical: true });
  expect((await stored()).receipt).toEqual(prior.receipt);
  expect(errors).toEqual([]);
});

test("Diamond overview reflects admitted inputs and opens real reading destinations", async ({ page }, testInfo) => {
  test.skip(process.env.SOUL_CODEX_TEST_PARTIAL_CHART !== "1", "Requires the explicit isolated chart verification fixture.");
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const profile = await createProfile(page, "10:10");
  const biography = page.getByTestId("free-offline-diamond-clarity");
  await expect(biography.getByRole("heading",{name:"Your Biography",exact:true})).toBeVisible();
  await expect(page.getByRole("heading",{name:"Your Biography",exact:true})).toHaveCount(1);
  await expect(biography).toContainText("Life Path 9");
  await expect(page.getByTestId("soul-signature")).toBeVisible();
  expect(await biography.evaluate(node=>Boolean(node.compareDocumentPosition(document.querySelector('[data-testid="soul-signature"]')) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  await page.setViewportSize({width:390,height:844});
  await testInfo.attach("diamond-biography-phone.png",{body:await biography.screenshot(),contentType:"image/png"});
  const reading = profile.replace("/profile/", "/reading/");
  await page.goto(reading, { waitUntil: "domcontentloaded" });
  const overview = page.getByTestId("diamond-results-overview");
  await expect(overview.getByRole("heading", { name: "Your Diamond Results", exact: true })).toBeVisible();
  await expect(overview.locator("#core-synthesis-title")).toContainText("Life Path 9");
  await expect(overview.getByText("The Diamond Truth", { exact: true })).toHaveCount(0);
  const hierarchy = await overview.evaluate(root => {
    const pageTitle = root.querySelector("#clarity-reading-title");
    const core = root.querySelector("#core-synthesis-title");
    const action = root.querySelector(".scd-results-action");
    const facets = root.querySelector(".scd-results-facets");
    const nav = root.querySelector(".scd-results-nav");
    return {
      titleSize: parseFloat(getComputedStyle(pageTitle).fontSize),
      coreSize: parseFloat(getComputedStyle(core).fontSize),
      facetsBeforeAction: Boolean(facets.compareDocumentPosition(action) & Node.DOCUMENT_POSITION_FOLLOWING),
      actionBeforeNav: Boolean(action.compareDocumentPosition(nav) & Node.DOCUMENT_POSITION_FOLLOWING),
      sealOpacity: parseFloat(getComputedStyle(root.querySelector(".scd-results-seal .scd-crystal-preview")).opacity),
    };
  });
  expect(hierarchy.coreSize).toBeGreaterThan(hierarchy.titleSize);
  expect(hierarchy.facetsBeforeAction).toBe(true);
  expect(hierarchy.actionBeforeNav).toBe(true);
  expect(hierarchy.sealOpacity).toBeLessThanOrEqual(0.3);
  await expect(overview.getByTestId("diamond-core-life-path")).toContainText("9");
  await expect(overview.getByTestId("diamond-core-life-path")).toHaveAttribute("data-evidence", "calculated");
  await expect(overview.getByTestId("diamond-core-life-path")).toContainText("completion, perspective, and service beyond the self");
  await expect(overview.getByTestId("diamond-core-rising")).toContainText("Not available");
  await expect(overview.getByTestId("diamond-core-rising")).toHaveAttribute("data-evidence", "unresolved");
  await expect(overview.getByTestId("diamond-core-rising").locator(".scd-core-copy")).toHaveCount(0);
  await expect(overview.getByTestId("diamond-brief")).toBeHidden();
  await overview.getByText("Read your combined interpretation", {exact:true}).click();
  await expect(overview.getByTestId("diamond-brief")).toBeVisible();
  await overview.getByText("Read your combined interpretation", {exact:true}).click();

  const inspector = page.getByTestId("reading-systems-inspector");
  await expect(inspector.getByTestId("system-result-life-path")).toBeHidden();
  await overview.getByRole("button", { name: "Charts & systems", exact: true }).focus();
  await page.keyboard.press("Enter");
  const inspectorToggle = inspector.getByRole("button", { name: "Explore your systems and charts", exact: true });
  await expect(inspectorToggle).toBeFocused();
  await expect(inspectorToggle).toHaveAttribute("aria-expanded", "true");
  await expect(inspector.getByTestId("system-result-life-path").locator("dd").first()).toHaveText("9");
  await expect(inspector.getByTestId("system-result-expression")).toContainText("Not available in this reading");
  await inspectorToggle.click();
  await expect(inspector.getByTestId("system-result-life-path")).toBeHidden();

  await overview.getByRole("button", { name: "Explore your reading", exact: true }).click();
  await expect(page.getByRole("region", { name: "Reading depth", exact: true })).toBeFocused();
  await expect(page.getByRole("button", { name: "Deep dive · Plus", exact: true })).toBeDisabled();
  const journey = page.getByRole("region", { name: "Diamond Way chapter navigation", exact: true });
  await expect(journey.getByRole("button", { name: "Guided journey", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(journey.locator("article")).toHaveCount(1);
  const chapterChoices = journey.getByRole("navigation", { name: "Choose reading chapter", exact: true }).getByRole("button");
  await expect(chapterChoices.first()).toHaveAttribute("aria-current", "step");
  await journey.getByRole("button", { name: "Next chapter", exact: true }).click();
  await expect(chapterChoices.nth(1)).toHaveAttribute("aria-current", "step");
  await expect(journey.locator(".scj-scene")).toBeFocused();
  const sceneTop = await journey.locator(".scj-scene").evaluate(node => node.getBoundingClientRect().top);
  expect(sceneTop).toBeGreaterThanOrEqual(75);
  await expect(chapterChoices.first()).not.toHaveAttribute("aria-current", "step");
  await expect(journey.locator("article")).toHaveCount(1);
  await journey.getByRole("button", { name: "Full reading", exact: true }).click();
  expect(await journey.locator("article").count()).toBeGreaterThan(1);
  await journey.getByRole("button", { name: "Guided journey", exact: true }).click();
  await expect(journey.locator("article")).toHaveCount(1);

  await overview.getByRole("button", { name: "Evidence trace", exact: true }).click();
  const evidence = page.getByRole("region", { name: "Evidence Trace", exact: true });
  await expect(evidence.locator("summary")).toBeFocused();
  await expect(evidence.getByRole("list", { name: "Reading evidence signals", exact: true })).toBeVisible();
  await expect(evidence.getByRole("list", { name: "Reading evidence signals", exact: true })).toContainText("Life Path:");
  await evidence.locator("summary").click();

  await page.goto(profile, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Verify complete profile systems", exact: true }).click();
  await expect(page.getByTestId("verified-natal-chart")).toBeVisible();
  await page.goto(reading, { waitUntil: "domcontentloaded" });
  await expect(overview.getByTestId("diamond-core-sun")).toContainText("Virgo");
  await expect(overview.getByTestId("diamond-core-sun")).toHaveAttribute("data-evidence", "verified-source");
  await expect(overview.getByTestId("diamond-core-sun")).toContainText("Identity & direction");
  await expect(overview.getByTestId("diamond-core-sun")).toContainText("discernment, practical service");
  await expect(overview.getByTestId("diamond-core-moon")).toContainText("Emotional needs");
  const planets = overview.getByTestId("diamond-planet-brief");
  await expect(planets.getByTestId("diamond-planet-sun")).toBeHidden();
  await planets.locator("summary").click();
  await expect(planets.getByTestId("diamond-planet-sun")).toContainText("Sun · Virgo");
  await expect(planets.getByTestId("diamond-planet-sun")).toContainText("House ");
  await planets.locator("summary").click();
  const themes = overview.getByTestId("diamond-theme-highlights");
  const supportingTheme = themes.getByTestId("diamond-theme-support");
  await expect(supportingTheme).toBeHidden();
  await themes.locator(":scope > summary").click();
  await expect(supportingTheme).toBeVisible();
  await supportingTheme.locator("summary").click();
  await expect(supportingTheme).toContainText("Life Path: 9");
  await expect(supportingTheme.getByText(/Life Path: 9/)).toBeVisible();
  await themes.locator(":scope > summary").click();
  await expect(supportingTheme).toBeHidden();
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [320, 390, 768, 1365]) {
    await page.setViewportSize({ width, height: 844 });
    const geometry = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
    expect(geometry.scroll, `Diamond results overflow at ${width}px`).toBeLessThanOrEqual(geometry.viewport + 1);
    await expect(overview.getByRole("button", { name: "Explore your reading", exact: true })).toBeVisible();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await testInfo.attach("diamond-overview-phone.png", { body: await overview.screenshot(), contentType: "image/png" });
  await overview.getByRole("button", { name: "Explore your reading", exact: true }).click();
  await testInfo.attach("diamond-guided-chapter-phone.png", { body: await journey.screenshot(), contentType: "image/png" });
  await page.getByRole("button", { name: "Standard reading", exact: true }).click();
  await expect(journey.getByTestId("reading-plain-language")).toBeVisible();
  await expect(journey.getByTestId("reading-grounded-move")).toBeVisible();
  const chapterSources = journey.getByTestId("reading-chapter-sources");
  await expect(chapterSources.getByTestId("reading-chapter-source-context")).toBeHidden();
  await expect(journey.getByTestId("reading-plain-language")).not.toContainText("For context, this reading rests on");
  await chapterSources.locator("summary").click();
  await expect(chapterSources.getByTestId("reading-chapter-source-context")).toContainText("Sun: Virgo");
  await expect(chapterSources.getByTestId("reading-chapter-source-context")).toBeVisible();
  await chapterSources.locator("summary").click();
  await expect(chapterSources.getByTestId("reading-chapter-source-context")).toBeHidden();
  const examples = journey.getByText("Real-life examples, strengths and tradeoffs", { exact: true });
  await expect(journey.getByText("In real life", { exact: true })).toBeHidden();
  await testInfo.attach("diamond-standard-reading-phone.png", { body: await journey.screenshot(), contentType: "image/png" });
  await examples.click();
  await expect(journey.getByText("In real life", { exact: true })).toBeVisible();
  await examples.click();
  await expect(journey.getByText("In real life", { exact: true })).toBeHidden();
  expect(errors).toEqual([]);
});


test("conditional legacy placement cannot appear verified on Identity or Diamond after verification and reload", async ({ page }) => {
  test.skip(process.env.SOUL_CODEX_TEST_PARTIAL_CHART !== "1", "Requires explicit isolated verification fixture.");
  await page.context().addCookies([{ name: "sc-test-contradictory-placement", value: "1", url: "http://127.0.0.1:4173" }]);
  const profile = await createProfile(page, "10:10");
  const request = page.waitForResponse(response => response.url().endsWith("/api/verification/profile") && response.status() === 200);
  await page.getByRole("button", { name: "Verify complete profile systems", exact: true }).click();
  const fixture = await (await request).json();
  expect(fixture.astrologyData.sun.evidenceState).toBe("conditional");
  expect(fixture.astrologyData.sun.verificationStatus).toBe("verified");
  // Another actual admitted placement proves the verification response was applied.
  await expect(page.getByTestId("identity-core-moon")).toHaveAttribute("data-evidence", "verified-source");
  await expect(page.getByTestId("identity-core-sun")).toHaveAttribute("data-evidence", "unresolved");
  await expect(page.getByTestId("identity-core-sun")).toContainText("Not available");
  await page.goto(profile.replace("/profile/", "/reading/"), { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("diamond-core-moon")).toHaveAttribute("data-evidence", "verified-source");
  await expect(page.getByTestId("diamond-core-sun")).toHaveAttribute("data-evidence", "unresolved");
  await expect(page.getByTestId("diamond-core-sun").locator(".scd-core-copy")).toHaveCount(0);
  const planets = page.getByTestId("diamond-planet-brief");
  await planets.locator("summary").click();
  await expect(planets.getByTestId("diamond-planet-sun")).toHaveCount(0);
  const highlights = page.getByTestId("diamond-theme-highlights");
  if (await highlights.count()) await expect(highlights).not.toContainText("Sun:");
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("diamond-core-sun")).toHaveAttribute("data-evidence", "unresolved");
  await expect(page.getByTestId("diamond-core-moon")).toHaveAttribute("data-evidence", "verified-source");
});

test.describe("clustered verified planet touch controls", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  test("every clustered marker receives its own touch while retaining its admitted longitude", async ({ page }, testInfo) => {
    test.skip(process.env.SOUL_CODEX_TEST_PARTIAL_CHART !== "1", "Requires the explicit test-only verification backend fixture.");
    await createProfile(page, "10:10");
    const creationToast = page.getByText("Soul Codex created on this device", { exact: true });
    await expect(creationToast).toBeVisible();
    const dismiss = page.getByRole("button", { name: "Dismiss notification", exact: true });
    await expect(dismiss).toBeVisible();
    const dismissBounds = await dismiss.boundingBox();
    expect(dismissBounds.width).toBeGreaterThanOrEqual(44);
    expect(dismissBounds.height).toBeGreaterThanOrEqual(44);
    await page.getByRole("button", { name: "Verify complete profile systems", exact: true }).click();
    await expect(creationToast).toBeHidden();
    const system = page.getByTestId("interactive-planetary-system");
    const selected = system.getByTestId("planetary-system-selection");
    const svg = system.getByRole("group", { name: "Interactive zodiac planetary map", exact: true });
    await expect(system.getByTestId("planetary-marker-legend")).toBeVisible();
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await svg.evaluate(e => e.scrollIntoView({ block: "center", behavior: "instant" }));
      const hits = await svg.evaluate(e => [...e.querySelectorAll('[data-testid^="verified-planet-hit-target-"]')].map(node => {
        const rect = node.getBoundingClientRect();
        const id = node.getAttribute("data-testid");
        const group = node.closest('[role="button"]');
        const hit = (x, y) => document.elementFromPoint(x, y)?.closest('[role="button"]') === group;
        const cx = rect.x + rect.width / 2, cy = rect.y + rect.height / 2;
        const checks = [[0,0],[.3,0],[-.3,0],[0,.3],[0,-.3]].map(([dx,dy]) => hit(cx+rect.width*dx,cy+rect.height*dy));
        return { id, width: rect.width, height: rect.height, x:cx, y:cy, checks, longitude: Number(group.getAttribute("data-longitude")), displaced: group.getAttribute("data-marker-displaced") === "true" };
      }));
      expect(hits.map(h => h.id).sort()).toEqual(["mercury", "moon", "sun"].map(k => `verified-planet-hit-target-${k}`));
      expect(hits.some(h => h.displaced)).toBe(true);
      for (const hit of hits) {
        expect(hit.width).toBeGreaterThanOrEqual(44);
        expect(hit.height).toBeGreaterThanOrEqual(44);
        expect(hit.checks, `${width}px ${hit.id} intercepted`).toEqual([true,true,true,true,true]);
        const expectedLongitude = {
          "verified-planet-hit-target-sun": 174.429628413812,
          "verified-planet-hit-target-moon": 157.07915897482337,
          "verified-planet-hit-target-mercury": 159.59083599891835,
        };
        expect(hit.longitude).toBeCloseTo(expectedLongitude[hit.id], 8);
        if (hit.displaced) {
          const anchor = system.getByTestId(hit.id.replace("hit-target", "longitude-anchor"));
          const angle = hit.longitude * Math.PI / 180;
          expect(Number(await anchor.getAttribute("cx"))).toBeCloseTo(180 + 132 * Math.sin(angle), 6);
          expect(Number(await anchor.getAttribute("cy"))).toBeCloseTo(180 - 132 * Math.cos(angle), 6);
        }
        await page.touchscreen.tap(hit.x, hit.y);
        const key = hit.id.split("-").at(-1);
        const label = key[0].toUpperCase() + key.slice(1);
        await expect(selected.getByRole("heading", { name: `${label} in Virgo`, exact: true })).toBeVisible();
        await expect(system.getByTestId(hit.id).locator("..")).toHaveAttribute("aria-pressed", "true");
      }
      const screenshot = testInfo.outputPath(`chart-touch-${width}.png`);
      await page.screenshot({ path: screenshot });
      await testInfo.attach(`chart-touch-${width}.png`, { path: screenshot, contentType: "image/png" });
    }
  });
});

// Browser route fixtures below exercise the actual rendered form with
// controlled latency/errors. They are not live geocoder or chart evidence.
test.describe("birthplace evidence integrity", () => {
  test.use({ serviceWorkers: "block" });

  async function birthStep(page) {
    await page.goto("/create", { waitUntil: "domcontentloaded" });
    await page.getByTestId("input-name").fill("Birthplace integrity fixture");
    await page.getByTestId("input-birth-date").fill("1990-09-17");
    await page.getByTestId("input-birth-time").fill("11:11");
    await page.getByTestId("button-onboarding-next").click();
    await page.getByTestId("input-birth-location").fill("Bronx, New York");
    await page.getByTestId("button-location-lookup").click();
    await expect(page.getByTestId("birthplace-resolution-status")).toContainText("Bronx, New York, USA");
    await page.getByText("Advanced accuracy details", { exact: true }).click();
    await expect(page.getByLabel("Latitude", { exact: true })).toHaveValue("40.8448");
  }

  test("editing a resolved birthplace clears stale evidence in both persisted stores", async ({ page }) => {
    await birthStep(page);
    await page.getByTestId("input-birth-location").fill("Chicago, Illinois");
    for (const label of ["Latitude", "Longitude", "Birth-place timezone"]) {
      await expect(page.getByLabel(label, { exact: true })).toHaveValue("");
    }
    await page.getByTestId("button-onboarding-next").click();
    await expect(page.getByTestId("timezone-required-guidance")).toBeVisible();
    await expect(page.getByTestId("checkbox-online-verification")).toHaveCount(0);
    await page.getByRole("button", { name: "Continue with date only" }).click();
    await expect(page.getByTestId("checkbox-online-verification")).toBeDisabled();
    await expect(page.getByTestId("chart-input-readiness")).not.toContainText("Chart calculation inputs are ready");
    await Promise.all([page.waitForURL(/\/profile\/local-/), page.getByTestId("button-create-profile").click()]);
    const persisted = await page.evaluate(async () => {
      const active = JSON.parse(localStorage.getItem("soulcodex.activeProfile.v1"));
      const offline = await new Promise((resolve, reject) => {
        const request = indexedDB.open("soulcodex-offline", 1);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const get = db.transaction("profiles", "readonly").objectStore("profiles").get(active.id);
          get.onsuccess = () => { db.close(); resolve(get.result); };
          get.onerror = () => reject(get.error);
        };
      });
      return [active, offline];
    });
    for (const stored of persisted) {
      expect(stored.birthLocation).toBe("Chicago, Illinois");
      for (const key of ["latitude", "longitude", "timezone"]) expect([undefined, null, ""]).toContain(stored[key]);
    }
  });

  test("a conflicting city never falls back locally; online candidates require confirmation", async ({ page }) => {
    await birthStep(page);
    let requested;
    await page.route("**/api/location/resolve", async route => {
      requested = route.request().postDataJSON();
      await route.fulfill({ json: { normalizedPlace: "San Juan, Argentina", latitude: -31.5375, longitude: -68.5364, timezone: "America/Argentina/San_Juan" } });
    });
    await page.getByTestId("input-birth-location").fill("San Juan, Argentina");
    await page.getByTestId("button-location-lookup").click();
    await expect(page.getByTestId("birthplace-confirmation")).toContainText("San Juan, Argentina");
    expect(requested).toEqual({ place: "San Juan, Argentina" });
    await expect(page.getByLabel("Latitude", { exact: true })).toHaveValue("");
    await expect(page.getByTestId("button-onboarding-next")).toBeDisabled();
    await page.getByRole("button", { name: "Not the right place" }).click();
    await expect(page.getByTestId("button-onboarding-next")).toBeEnabled();
    await expect(page.getByLabel("Birth-place timezone")).toHaveValue("");
    await page.getByTestId("button-location-lookup").click();
    await page.getByRole("button", { name: "Confirm birthplace" }).click();
    await expect(page.getByLabel("Latitude", { exact: true })).toHaveValue("-31.5375");
    await expect(page.getByLabel("Birth-place timezone")).toHaveValue("America/Argentina/San_Juan");
    await page.getByTestId("button-onboarding-next").click();
    await expect(page.getByTestId("checkbox-online-verification")).toBeEnabled();
  });

  test("late location response cannot overwrite a newer qualified city or manual inputs", async ({ page }) => {
    await birthStep(page);
    let signalStarted;
    let release;
    let completed;
    const started = new Promise(resolve => { signalStarted = resolve; });
    const blocked = new Promise(resolve => { release = resolve; });
    const responseCompleted = new Promise(resolve => { completed = resolve; });
    await page.route("**/api/location/resolve", async route => {
      signalStarted();
      await blocked;
      await route.fulfill({ json: { normalizedPlace: "Glasgow, Scotland", latitude: 55.8642, longitude: -4.2518, timezone: "Europe/London" } });
      completed();
    });
    await page.getByTestId("input-birth-location").fill("Glasgow, Scotland");
    await page.getByTestId("button-location-lookup").click();
    await started;
    await expect(page.getByTestId("button-onboarding-next")).toBeDisabled();
    await page.getByTestId("input-birth-location").fill("Chicago, Illinois");
    await page.getByTestId("button-location-lookup").click();
    await expect(page.getByLabel("Latitude", { exact: true })).toHaveValue("41.8781");
    await page.getByLabel("Latitude", { exact: true }).fill("41.8800");
    release();
    await responseCompleted;
    // Wait for the received response and subsequent React rendering.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await expect(page.getByTestId("birthplace-confirmation")).toHaveCount(0);
    await expect(page.getByLabel("Latitude", { exact: true })).toHaveValue("41.8800");
    await expect(page.getByLabel("Birth-place timezone")).toHaveValue("America/Chicago");
    await expect(page.getByTestId("input-birth-location")).toHaveValue("Chicago, Illinois, USA");
  });

  test("failed lookup leaves coordinates unavailable and permits partial creation", async ({ page }) => {
    await birthStep(page);
    await page.route("**/api/location/resolve", route => route.fulfill({ status: 503, json: { message: "Test-only provider unavailable" } }));
    await page.getByTestId("input-birth-location").fill("San Juan, Argentina");
    await page.getByTestId("button-location-lookup").click();
    await expect(page.getByTestId("birthplace-resolution-status")).toContainText("Location lookup unavailable");
    await expect(page.getByLabel("Latitude", { exact: true })).toHaveValue("");
    await expect(page.getByLabel("Longitude", { exact: true })).toHaveValue("");
    await expect(page.getByLabel("Birth-place timezone", { exact: true })).toHaveValue("");
    await page.getByTestId("button-onboarding-next").click();
    await expect(page.getByTestId("timezone-required-guidance")).toBeVisible();
    await expect(page.getByTestId("checkbox-online-verification")).toHaveCount(0);
    await page.getByRole("button", { name: "Continue with date only" }).click();
    await expect(page.getByTestId("checkbox-online-verification")).toBeDisabled();
    await expect(page.getByTestId("button-create-profile")).toBeEnabled();
  });
});
