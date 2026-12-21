import { expect, test } from "@playwright/test";

const destinations = [
  {
    label: "People",
    href: "/connections",
    ready: (page) => page.getByRole("heading", { name: /Your people\. Their consent\./i }),
  },
  {
    label: "Tools",
    href: "/tools",
    ready: (page) => page.getByRole("heading", { name: /Useful prompts without fake certainty/i }),
  },
  {
    label: "Systems",
    href: "/systems",
    ready: (page) => page.getByTestId("planetary-educational-preview"),
  },
];

async function assertNoOverflow(page, label) {
  const geometry = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
    body: document.body.scrollWidth,
  }));
  expect(geometry.document, `${label}: document overflow`).toBeLessThanOrEqual(geometry.viewport + 1);
  expect(geometry.body, `${label}: body overflow`).toBeLessThanOrEqual(geometry.viewport + 1);
}

test("Navigation and planetary browser acceptance: clickable routes, alias, and keyboard controls", async ({ page }, testInfo) => {
  const runtimeErrors = [];
  const timings = [];
  page.on("pageerror", (error) => runtimeErrors.push(error.message));

  for (const viewport of [
    { name: "desktop", width: 1365, height: 850 },
    { name: "mobile", width: 390, height: 844 },
    { name: "tablet", width: 820, height: 1180 },
  ]) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });

    for (const destination of destinations) {
      await page.goto("/", { waitUntil: "domcontentloaded" });
      const start = Date.now();
      if (viewport.width < 1280) {
        await page.getByTestId("button-menu").click();
        // A real pointer click must wait for the Radix drawer to finish sliding in.
        await page.getByTestId(`link-${destination.label.toLowerCase()}-mobile`).click();
      } else {
        await page.getByTestId(`link-${destination.label.toLowerCase()}`).click();
      }

      await expect(page).toHaveURL(new RegExp(`${destination.href}$`));
      await expect(destination.ready(page)).toBeVisible();
      await expect(page.locator("body")).not.toContainText(/404 Page Not Found/i);
      await assertNoOverflow(page, `${viewport.name} ${destination.label}`);
      timings.push({ viewport: viewport.name, route: destination.href, readyMs: Date.now() - start });
    }

    // Old bookmarks must still reach the new Connections page.
    await page.goto("/people", { waitUntil: "domcontentloaded" });
    await expect(destinations[0].ready(page)).toBeVisible();
    await assertNoOverflow(page, `${viewport.name} /people`);

    await page.goto("/systems", { waitUntil: "domcontentloaded" });
    const explorer = page.getByTestId("planetary-educational-preview");
    await expect(explorer).toBeVisible();
    await expect(explorer).toContainText(/not a personal chart/i);
    // Interactive SVG controls must be exposed in the accessibility tree, not hidden by role="img".
    const planetGroup = explorer.getByRole("group", { name: "Interactive ring of ten selectable planetary symbols" });
    await expect(planetGroup).toBeVisible();
    await expect(planetGroup.getByRole("button", { name: "Explore Venus" })).toBeVisible();
    await expect(planetGroup.getByRole("button", { name: "Explore Moon" })).toBeVisible();
    await expect(page.getByTestId("planetary-preview-selection")).toContainText("Sun");

    // Click the transparent outer band, outside the smaller painted planet.
    // The earlier source-only contract could pass without proving this touch behavior.
    const venusHit = page.getByTestId("planetary-hit-target-venus");
    const hitBounds = await venusHit.boundingBox();
    expect(hitBounds, "SVG planetary hit area must have a real browser bounding box").not.toBeNull();
    expect(hitBounds.width, "Planetary hit area should be finger-sized").toBeGreaterThanOrEqual(44);
    await venusHit.click({ position: { x: 3, y: hitBounds.height / 2 } });
    await expect(page.getByTestId("planetary-preview-selection")).toContainText("Values and connection");

    await page.locator('g[aria-label="Explore Moon"]').click();
    await expect(page.locator('g[aria-label="Explore Moon"]')).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("planetary-preview-selection")).toContainText("Emotional needs");

    // SVG groups are focusable with tabIndex, but not HTMLElements; focus through the DOM.
    await page.evaluate(() => document.querySelector('g[aria-label="Explore Mars"]').focus());
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("planetary-preview-selection")).toContainText("Action");
    await expect(page.locator('g[aria-label="Explore Mars"]')).toHaveAttribute("aria-pressed", "true");

    await page.emulateMedia({ reducedMotion: "reduce" });
    expect(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(true);
    await explorer.locator("button").filter({ hasText: /Saturn/i }).click();
    await expect(page.getByTestId("planetary-preview-selection")).toContainText("Structure");
    await page.emulateMedia({ reducedMotion: "no-preference" });
  }

  expect(runtimeErrors, "Uncaught browser exceptions in the navigation/planetary journey").toEqual([]);
  await testInfo.attach("navigation-timings.json", {
    body: Buffer.from(JSON.stringify({ timings, runtimeErrors }, null, 2)),
    contentType: "application/json",
  });
});


test("Navigation and planetary browser acceptance: saved Identity keeps personal planetary evidence honest", async ({ page }, testInfo) => {
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  // This is an isolated disposable browser profile; verification remains opt-in.
  await page.goto("/create", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("input-name")).toBeVisible();
  await page.getByTestId("input-name").fill("Planetary Smoke Profile");
  await page.getByTestId("input-birth-date").fill("1990-09-17");
  // Unknown birth time is intentional: never guess Rising, houses, or degrees.
  await page.getByTestId("button-onboarding-next").click();
  await page.getByTestId("input-birth-location").fill("Bronx, New York");
  await page.getByTestId("button-location-lookup").click();
  await page.getByTestId("button-onboarding-next").click();
  await expect(page.getByTestId("checkbox-online-verification")).not.toBeChecked();
  await expect(page.getByTestId("button-create-profile")).toBeEnabled();

  await Promise.all([
    page.waitForURL(/\/profile\/local-/),
    page.getByTestId("button-create-profile").click(),
  ]);
  await expect(page.getByRole("heading", { name: "Planetary Smoke Profile" })).toBeVisible();

  const personalChart = page.getByTestId("interactive-planetary-system");
  await expect(personalChart).toBeVisible();
  await expect(personalChart).toContainText("No evidence-qualified planetary placement is available yet");
  await expect(personalChart.locator('g[role="button"]')).toHaveCount(0);
  await expect(personalChart).toContainText("0 supported placements");
  await assertNoOverflow(page, "saved Identity planetary system");

  // Switching tabs must preserve the same evidence boundary and not hang.
  await page.getByTestId("link-people").click();
  await expect(destinations[0].ready(page)).toBeVisible();
  await page.getByTestId("link-systems").click();
  await expect(page).toHaveURL(/\/systems$/);
  const systemsChart = page.getByTestId("interactive-planetary-system");
  await expect(systemsChart).toBeVisible();
  await expect(systemsChart).toContainText("No evidence-qualified planetary placement is available yet");
  await assertNoOverflow(page, "saved Systems planetary system");

  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("interactive-planetary-system")).toBeVisible();
  await expect(page.getByTestId("interactive-planetary-system")).toContainText("0 supported placements");
  // Tablet portrait must keep Settings reachable with the longer saved-profile nav.
  await page.setViewportSize({ width: 820, height: 1180 });
  await expect(page.getByTestId("button-menu")).toBeVisible();
  await page.getByTestId("button-menu").click();
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.getByRole("heading", { name: /Your Codex, under your control/ })).toBeVisible();
  await assertNoOverflow(page, "tablet saved-profile Settings access");
  await expect(page.getByTestId("cosmic-atmosphere")).toHaveAttribute("data-realm","neutral");
  await expect(page.getByRole("dialog",{name:"Soul Codex navigation"})).toHaveCount(0);
  await page.getByTestId("link-home").click();
  const gateway=page.getByTestId("omniverse-gateway");
  await expect(gateway).toBeVisible();
  await expect(gateway.getByRole("link")).toHaveCount(6);
  await expect(gateway.getByTestId("realm-link-reading")).toHaveAttribute("href",/\/reading\/local-/);
  const readingPortal = gateway.getByRole("link", { name: "Reading", exact: true });
  await expect(readingPortal).toBeVisible();
  await expect(readingPortal.locator(".sco-realm-title")).toHaveText("Inner Cosmos");
  const hierarchy = await readingPortal.evaluate(node => ({
    label: parseFloat(getComputedStyle(node.querySelector("strong")).fontSize),
    realm: parseFloat(getComputedStyle(node.querySelector(".sco-realm-title")).fontSize),
    art: parseFloat(getComputedStyle(node.querySelector("svg")).opacity),
  }));
  expect(hierarchy.label).toBeGreaterThan(hierarchy.realm);
  expect(hierarchy.art).toBeLessThanOrEqual(.3);
  await page.setViewportSize({width:320,height:700});
  await assertNoOverflow(page,"Omniverse gateway at 320px");
  await gateway.getByTestId("realm-link-systems").focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/systems$/);
  await expect(page.getByTestId("cosmic-atmosphere")).toHaveAttribute("data-realm","systems");
  await expect(page.getByTestId("interactive-planetary-system")).toBeVisible();
  await expect(page.locator(".sc-cosmic-route")).toHaveAttribute("data-realm","systems");
  await page.emulateMedia({reducedMotion:"reduce"});
  expect(await page.locator(".sc-cosmic-horizon").evaluate(e=>getComputedStyle(e).animationName)).toBe("none");
  await page.goBack();
  await expect(gateway).toBeVisible();
  await expect(page.getByTestId("cosmic-atmosphere")).toHaveAttribute("data-realm","home");
  await gateway.getByTestId("realm-link-connection").click();
  await expect(page).toHaveURL(/\/connections$/);
  await expect(page.getByTestId("cosmic-atmosphere")).toHaveAttribute("data-realm","connection");
  await expect(destinations[0].ready(page)).toBeVisible();
  await assertNoOverflow(page,"connection dimension at 320px");
  await testInfo.attach("omniverse-connection-mobile.png",{body:await page.screenshot({animations:"disabled"}),contentType:"image/png"});
  expect(pageErrors).toEqual([]);
  await testInfo.attach("profiled-planetary-journey.json", {
    body: Buffer.from(JSON.stringify({ noBirthTime: true, verifiedDegreesDrawn: 0, pageErrors }, null, 2)),
    contentType: "application/json",
  });
});


test("Navigation and planetary browser acceptance: 320px and 375px touch precision", async ({ page }) => {
  for (const width of [320, 375]) {
    await page.setViewportSize({ width, height: 812 });
    await page.goto("/systems", { waitUntil: "domcontentloaded" });
    const explorer = page.getByTestId("planetary-educational-preview");
    await expect(explorer).toBeVisible();
    const target = page.getByTestId("planetary-hit-target-neptune");
    const bounds = await target.boundingBox();
    expect(bounds, `planetary hit target at ${width}px`).not.toBeNull();
    expect(bounds.width, `minimum finger target at ${width}px`).toBeGreaterThanOrEqual(44);
    await target.click({ position: { x: 3, y: bounds.height / 2 } });
    await expect(page.getByTestId("planetary-preview-selection")).toContainText("Imagination");
    await expect(page.locator('g[aria-label="Explore Neptune"]')).toHaveAttribute("aria-pressed", "true");
    await assertNoOverflow(page, `narrow planetary preview ${width}px`);
  }
});


test("Navigation and planetary browser acceptance: cosmic motion preference and accessible routes", async ({ page }) => {
  const exceptions = [];
  page.on("pageerror", error => exceptions.push(error.message));
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 820, height: 1180 },
    { width: 1365, height: 850 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/settings", { waitUntil: "domcontentloaded" });
    const atmosphere = page.getByTestId("cosmic-atmosphere");
    await expect(atmosphere).toHaveCount(1);
    const vista = page.getByTestId("cosmic-vista");
    // Decode the actual production CSS asset, not a screenshot or a placeholder.
    await expect.poll(() => vista.evaluate(async node => {
      const css = getComputedStyle(node).backgroundImage;
      const url = css.match(/url\(["']?([^"')]+)["']?\)/)?.[1];
      if (!url) return null;
      const image = new Image(); image.src = url;
      try { await image.decode(); return [image.naturalWidth, image.naturalHeight]; } catch { return null; }
    })).toEqual([1672,941]);
    await expect(page.getByRole("radiogroup", { name: "Celestial motion intensity" })).toBeVisible();
    const initialMode = await page.evaluate(() => localStorage.getItem("soulcodex.cosmic-motion.v1"));
    if (initialMode === null) {
      await expect(page.getByTestId("cosmic-motion-ambient")).toHaveAttribute("aria-checked", "true");
    }
    for (const mode of ["still", "full", "ambient"]) {
      await page.getByTestId(`cosmic-motion-${mode}`).click();
      await expect(page.getByTestId(`cosmic-motion-${mode}`)).toHaveAttribute("aria-checked", "true");
      await expect.poll(() => page.evaluate(() => document.documentElement.dataset.cosmicMotion)).toBe(mode);
      await expect.poll(() => page.evaluate(() => localStorage.getItem("soulcodex.cosmic-motion.v1"))).toBe(mode);
      await assertNoOverflow(page, `cosmic motion ${mode} / ${viewport.width}`);
    }
    if (viewport.width === 1365) {
      await page.getByTestId("cosmic-motion-full").click();
      await page.mouse.move(1300, 30);
      await expect.poll(() => vista.evaluate(node => {const m = new DOMMatrix(getComputedStyle(node).transform); return Math.abs(m.m41)+Math.abs(m.m42);})).toBeGreaterThan(1);
      await expect(vista).toHaveCSS("pointer-events", "none");
      await page.getByTestId("cosmic-motion-ambient").click();
      await expect(vista).toHaveCSS("transform", "none");
      await expect.poll(() => atmosphere.evaluate(node => node.style.getPropertyValue("--cosmic-vista-x"))).toBe("");
    }
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("cosmic-motion-ambient")).toHaveAttribute("aria-checked", "true");
    await page.getByTestId("cosmic-motion-still").click();
    await expect.poll(() => page.evaluate(() => {
      const target = document.querySelector(".sc-cosmic-stars--near");
      return target ? getComputedStyle(target).transform : "missing";
    })).toBe("none");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.getByTestId("cosmic-motion-full").click();
    await expect(vista).toHaveCSS("transform", "none");
    await expect(vista).toHaveCSS("animation-name", "none");
    await expect.poll(() => page.evaluate(() => {
      const route = document.querySelector(".sc-cosmic-route");
      return route ? getComputedStyle(route).animationName : "missing";
    })).toBe("none");
    await page.emulateMedia({ reducedMotion: "no-preference" });
  }
  expect(exceptions).toEqual([]);
});

test("Navigation and planetary browser acceptance: cosmic shared-chart orbit responsive controls", async ({ page }) => {
  const keys = ["sun", "moon", "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"];
  const signs = ["Virgo", "Cancer", "Libra", "Leo", "Aries", "Sagittarius", "Capricorn", "Aquarius", "Pisces", "Scorpio"];
  await page.addInitScript(({ keys, signs }) => {
    const stamp = "2026-11-01T00:00:00.000Z";
    const sourceInstant = "1990-09-17T15:11:00.000Z";
    const zodiac = ["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"];
    // Explicit synthetic chart: all ten positions lie inside their declared
    // Equal House sector, with a common receipt and exact Aries Rising anchor.
    const evidence = { source: "browser-fixture", engine: "browser-fixture", calculatedAt: stamp, inputTimestamp: sourceInstant };
    const planets = Object.fromEntries(keys.map((key, i) => [key, {
      sign: signs[i], longitude: zodiac.indexOf(signs[i])*30+15, verificationStatus: "verified", provenance: evidence,
    }]));
    const planetaryHouses = Object.fromEntries(keys.map((key, i) => [key, zodiac.indexOf(signs[i])+1]));
    const houses = zodiac.map((sign, i) => ({
      house: i+1, sign, longitude:i*30, degree:0, verificationStatus:"verified",
      policyId:"ASTRO-EQUAL-HOUSE-v1", evidenceArtifactId:"synthetic-orbit-house-fixture",
    }));
    const rising = {sign:"Aries",longitude:0,verificationStatus:"verified",provenance:evidence};
    localStorage.setItem("soulcodex.activeProfile.v1", JSON.stringify({
      id: "browser-fixture", schemaVersion: 1, birthDate: "1990-09-17", name: "Test Profile",
      birthTime: "11:11", birthTimeStatus: "known", timezone: "America/New_York",
      birthLocation: "Bronx, New York", latitude: "40.7", longitude: "-73.9",
      // This is a synthetic browser geometry fixture, but its persisted
      // verification evidence MUST bind to its declared birth inputs.
      birthEvidenceInput: { version: 1, birthDate: "1990-09-17", timezone: "America/New_York",
        mode: "known", utc: sourceInstant, latitude: 40.7, longitude: -73.9 },
      astrologyData: { houseSystem: "equal", houses, planetaryHouses, planets, rising },
    }));
    localStorage.setItem("soulcodex.connections.v1", JSON.stringify({
      version: 1, connections: [{
        id: "test-friend", name: "Test Friend", sunSign: "Leo", relationship: "friend",
        createdAt: stamp, updatedAt: stamp,
        placements: keys.map((key, i) => ({ key, sign: signs[(i + 1) % 10], house: i + 1 })),
      }],
    }));
  }, { keys, signs });
  for (const width of [375, 390, 820, 1365]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/compatibility/compare?connection=test-friend", { waitUntil: "domcontentloaded" });
    const orbit = page.getByTestId("cosmic-comparison-orbit");
    await expect(orbit).toBeVisible();
    const conversation = page.getByTestId("friend-conversation-lab");
    await expect(conversation).toBeVisible();
    await expect(conversation.locator("article")).toHaveCount(2);
    await expect(conversation).toContainText("overwhelmed");
    await expect(conversation).toContainText("crossed wire");
    await expect(page.getByTestId("friend-conversation-plus-boundary")).toBeVisible();
    if (width < 640) {
      await expect(orbit.locator(".sc-orbit-mobile-option")).toHaveCount(10);
      await expect(orbit.locator(".sc-orbit-stage")).toBeHidden();
      await orbit.locator(".sc-orbit-mobile-option").nth(4).click();
      await expect(orbit.locator(".sc-orbit-inspector")).toContainText("Mars");
    } else {
      await expect(orbit.locator(".sc-orbit-mobile-picker")).toBeHidden();
      await expect(orbit.locator(".sc-orbit-stage button")).toHaveCount(10);
      await orbit.locator(".sc-orbit-stage button").nth(3).click();
      await expect(orbit.locator(".sc-orbit-inspector")).toContainText("Venus");
    }
    await assertNoOverflow(page, "populated orbit " + width);
  }
});

test("Omniverse procedural surfaces follow all ten educational planet selections",async({page},testInfo)=>{
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto("/systems",{waitUntil:"domcontentloaded"});
 const explorer=page.getByTestId("planetary-educational-preview");
 const group=explorer.getByRole("group",{name:"Interactive ring of ten selectable planetary symbols"});
 for(const key of ["sun","moon","mercury","venus","mars","jupiter","saturn","uranus","neptune","pluto"]){
  const label=key[0].toUpperCase()+key.slice(1);
  await group.getByRole("button",{name:"Explore "+label,exact:true}).click();
  await expect(explorer.locator(".sco-material")).toHaveCount(1);
  await expect(explorer.locator(".sco-material")).toHaveAttribute("data-material",key);
  await expect(explorer.getByTestId("planetary-preview-selection")).toContainText(label);
  await expect(explorer.getByTestId("celestial-material-pattern")).toHaveCount(1);
 }
 await group.getByRole("button",{name:"Explore Saturn",exact:true}).click();
 await page.emulateMedia({reducedMotion:"reduce"});
 expect(await explorer.locator(".sco-planet-core").evaluate(e=>getComputedStyle(e).animationName)).toBe("none");
 await assertNoOverflow(page,"procedural Saturn mobile");
 await testInfo.attach("omniverse-saturn-mobile.png",{body:await explorer.screenshot({animations:"disabled"}),contentType:"image/png"});
 expect(errors).toEqual([]);
});

test("Navigation and planetary browser acceptance: Celestial motion responds to radio keys and updates other open tabs", async ({ page }) => {
  await page.goto("/settings", { waitUntil: "domcontentloaded" });
  const group = page.getByRole("radiogroup", { name: "Celestial motion intensity" });
  const ambient = page.getByTestId("cosmic-motion-ambient");
  const still = page.getByTestId("cosmic-motion-still");
  const full = page.getByTestId("cosmic-motion-full");
  await expect(group.locator('[role="radio"][tabindex="0"]')).toHaveCount(1);
  await ambient.focus();
  await page.keyboard.press("ArrowRight");
  await expect(still).toBeFocused();
  await expect(still).toHaveAttribute("aria-checked", "true");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("soulcodex.cosmic-motion.v1"))).toBe("still");
  await page.keyboard.press("ArrowRight");
  await expect(full).toBeFocused();
  await expect(full).toHaveAttribute("aria-checked", "true");
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.cosmicMotion)).toBe("full");
  const other = await page.context().newPage();
  try {
    await other.goto("/settings", { waitUntil: "domcontentloaded" });
    await expect(other.getByTestId("cosmic-motion-full")).toHaveAttribute("aria-checked", "true");
    await other.getByTestId("cosmic-motion-still").click();
    await expect(still).toHaveAttribute("aria-checked", "true");
    await expect(group.locator('[role="radio"][tabindex="0"]')).toHaveCount(1);
    await expect.poll(() => page.evaluate(() => document.documentElement.dataset.cosmicMotion)).toBe("still");
    await expect(page.getByTestId("cosmic-vista")).toHaveCSS("animation-name", "none");
    await expect(page.getByTestId("cosmic-vista")).toHaveCSS("transform", "none");
  } finally { await other.close(); }
});
