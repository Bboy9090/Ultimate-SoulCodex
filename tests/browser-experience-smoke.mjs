import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import puppeteer from "puppeteer-core";

const base = (process.env.SOUL_CODEX_SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/+$/, "");
const chrome = process.env.CHROME_BIN || execFileSync("sh", ["-c", "command -v google-chrome || command -v chromium"], { encoding: "utf8" }).trim();
const report = { base, routes: [], interactions: [], pageErrors: [], failedChunks: [], elapsedMs: 0 };
const start = Date.now();
let browser;

async function visiblePage(page, pathname) {
  const response = await page.goto(base + pathname, { waitUntil: "domcontentloaded", timeout: 25000 });
  assert.ok(
    response && [200, 304].includes(response.status()),
    pathname + " returned an unexpected HTTP response: " + response?.status(),
  );
  await page.waitForFunction(
    () => {
      const heading = document.querySelector("h1");
      return Boolean(heading?.textContent?.trim()) &&
        !document.body.textContent?.includes("This section did not open cleanly.");
    },
    { timeout: 18000 },
  );
  const state = await page.evaluate(() => ({
    heading: document.querySelector("h1")?.textContent?.trim() || "",
    routeRecovery: document.body.textContent?.includes("This section did not open cleanly.") ?? false,
    opening: document.body.textContent?.includes("Opening…") ?? false,
  }));
  assert.equal(state.routeRecovery, false, pathname + " fell into route error recovery");
  assert.equal(state.opening, false, pathname + " never left the opening screen");
  // The app intentionally imports People and Tools during idle time. A hard
  // navigation before those actual imports settle cancels their requests and
  // invalidates strict chunk-delivery evidence. Require real completion,
  // never sleep for an assumed duration or exempt ERR_ABORTED.
  await page.waitForFunction(() => {
    const status = document.querySelector("[data-primary-route-preload]")?.getAttribute("data-primary-route-preload");
    return status === "ready" || status === "failed";
  }, { timeout: 25000 });
  const preload = await page.$eval("[data-primary-route-preload]", (root) => root.getAttribute("data-primary-route-preload"));
  assert.equal(preload, "ready", pathname + " primary route preload failed");
  report.routes.push({ pathname, heading: state.heading, preload });
}

function observeChunks(page, viewport) {
  const isChunk = (url) => new URL(url).origin === new URL(base).origin && /\.(?:js|css)(?:[?#]|$)/.test(url);
  page.on("pageerror", (error) => report.pageErrors.push(String(error.message)));
  page.on("requestfailed", (request) => {
    if (isChunk(request.url())) {
      report.failedChunks.push({ viewport, url: request.url(), failure: request.failure()?.errorText });
    }
  });
  page.on("response", (response) => {
    if (isChunk(response.url()) && response.status() >= 400) {
      report.failedChunks.push({ viewport, url: response.url(), failure: "HTTP " + response.status() });
    }
  });
}

async function run() {
  browser = await puppeteer.launch({
    headless: true,
    executablePath: chrome,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const context = await browser.createBrowserContext();
  const desktop = await context.newPage();
  await desktop.setViewport({ width: 1280, height: 850 });
  observeChunks(desktop, "desktop");

  for (const route of [
    "/", "/connections", "/people", "/tools", "/systems",
    "/systems/atlas", "/timeline", "/compatibility", "/pricing",
    "/settings", "/diagnostics",
  ]) {
    await visiblePage(desktop, route);
  }

  await visiblePage(desktop, "/systems");
  await desktop.waitForSelector('[data-testid="planetary-educational-preview"]', { timeout: 12000 });
  const clickedVenus = await desktop.evaluate(() => {
    const root = document.querySelector('[data-testid="planetary-educational-preview"]');
    const button = [...(root?.querySelectorAll("button") || [])]
      .find((item) => item.textContent?.includes("Venus"));
    if (!button) return false;
    button.click();
    return true;
  });
  assert.ok(clickedVenus, "Venus was not selectable in the educational planetary explorer");
  await desktop.waitForFunction(
    () => document.querySelector('[data-testid="planetary-preview-selection"]')?.textContent?.includes("Values and connection"),
    { timeout: 6000 },
  );
  report.interactions.push("anonymous planetary preview: Venus selected");

  await visiblePage(desktop, "/");
  const peopleLink = await desktop.$('[data-testid="link-people"]');
  assert.ok(peopleLink, "desktop People navigation missing");
  await peopleLink.click();
  await desktop.waitForFunction(
    () => location.pathname === "/connections" &&
      document.querySelector("h1")?.textContent?.includes("Your people."),
    { timeout: 18000 },
  );
  report.interactions.push("desktop People navigation completed");

  await desktop.waitForSelector('[data-testid="people-editor"] input[required]', {visible:true});
  await desktop.type("input[required]", "Smoke Tester Only");
  const selects = await desktop.$$("select");
  assert.ok(selects.length >= 2, "People form has no Sun fallback selection");
  await selects[1].select("Virgo");
  const clickedSave = await desktop.evaluate(() => {
    const button = [...document.querySelectorAll('button[type="submit"]')]
      .find((item) => item.textContent?.includes("Save"));
    if (!button) return false;
    button.click();
    return true;
  });
  assert.ok(clickedSave, "People Save button missing");
  await desktop.waitForFunction(
    () => document.body.textContent?.includes("Smoke Tester Only"),
    { timeout: 8000 },
  );
  await visiblePage(desktop, "/connections");
  await desktop.waitForFunction(
    () => document.body.textContent?.includes("Smoke Tester Only"),
    { timeout: 8000 },
  );
  report.interactions.push("People save and reopen persisted in isolated browser storage");

  // The populated roster is friend-first. Save a second contact through the
  // real editor, then prove switching/filtering removes the prior detail and
  // keeps unknown chart data from producing a comparison link.
  assert.equal(await desktop.$('[data-testid="people-editor"]'), null, "populated roster should not expose the editor");
  await desktop.evaluate(() => [...document.querySelectorAll("button")].find(b => b.textContent?.trim() === "Add person").click());
  await desktop.waitForSelector('[data-testid="people-editor"] input[required]', {visible:true});
  await desktop.type('[data-testid="people-editor"] input[required]', "Unknown QA Person");
  await desktop.click('[data-testid="people-editor"] button[type="submit"]');
  await desktop.waitForFunction(() => document.querySelector('[data-testid="people-selected-name"]')?.textContent === "Unknown QA Person");
  assert.equal(await desktop.$('[data-testid="people-selected-detail"] a[href^="/compatibility/compare?"]'), null, "unknown chart exposed comparison");
  await desktop.click('button[aria-label="Next saved person"]');
  await desktop.waitForFunction(() => document.querySelector('[data-testid="people-selected-name"]')?.textContent === "Smoke Tester Only");
  assert.equal(await desktop.$eval('[data-testid="people-selected-detail"]', el => el.textContent.includes("Unknown QA Person")), false);
  const searchInput = await desktop.$('input[placeholder="Name, relationship, or Sun sign"]');
  await searchInput.type("No match 987654");
  await desktop.waitForFunction(() => !document.querySelector('[data-testid="people-selected-detail"]'));
  await desktop.evaluate(() => [...document.querySelectorAll("button")].find(b => b.textContent?.trim() === "Clear search").click());
  await desktop.waitForFunction(() => document.querySelector('[data-testid="people-selected-name"]')?.textContent === "Smoke Tester Only");
  report.interactions.push("People focused roster: second save, unknown gate, switch, search isolation and clear");
  const compare = await desktop.$('a[href^="/compatibility/compare?"]');
  assert.ok(compare, "saved People entry with Sun sign has no Compare navigation");
  await compare.click();
  await desktop.waitForFunction(
    () => location.pathname === "/compatibility/compare" && Boolean(document.querySelector("h1")),
    { timeout: 18000 },
  );
  report.interactions.push("People to Compare deep link completed");

  const mobile = await context.newPage();
  await mobile.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  observeChunks(mobile, "mobile");
  await visiblePage(mobile, "/");
  await mobile.click('[data-testid="button-menu"]');
  await mobile.waitForSelector('[data-testid="link-people-mobile"]', { visible: true, timeout: 6000 });
  // Radix Sheet can expose a visible link while its slide-in transform still
  // places the element outside the viewport. Click only once it is hittable.
  await mobile.waitForFunction(() => {
    const link = document.querySelector('[data-testid="link-people-mobile"]');
    const rect = link?.getBoundingClientRect();
    if (!rect || rect.width < 20 || rect.height < 20 ||
        rect.left < 0 || rect.right > innerWidth ||
        rect.top < 0 || rect.bottom > innerHeight) return false;
    const target = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return target === link || Boolean(target && link?.contains(target));
  }, { timeout: 8000 });
  await mobile.click('[data-testid="link-people-mobile"]');
  await mobile.waitForFunction(
    () => location.pathname === "/connections" &&
      document.querySelector("h1")?.textContent?.includes("Your people."),
    { timeout: 18000 },
  );
  report.interactions.push("mobile People menu navigation completed");

  // Create a fresh date-only profile using the real UI and existing local
  // persistence. Do not request online verification or use a real person's data.
  await visiblePage(mobile, "/create");
  await mobile.click('[data-testid="button-onboarding-next"]');
  await mobile.waitForFunction(() => document.querySelector('[data-testid="input-name"]')?.getAttribute("aria-invalid") === "true");
  await mobile.type('[data-testid="input-name"]', "QA Mobile Fixture");
  await mobile.$eval('[data-testid="input-birth-date"]', input => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(input, "1990-09-17");
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await mobile.click('[data-testid="button-onboarding-next"]');
  await mobile.waitForFunction(() => {
    const heading = document.querySelector(".sc-onboarding-step-title");
    return heading?.textContent?.includes("Step 2 of 3") && document.activeElement === heading &&
      heading.getBoundingClientRect().top >= 74;
  });
  await mobile.click('[data-testid="button-onboarding-next"]');
  await mobile.waitForFunction(() => {
    const heading = document.querySelector(".sc-onboarding-step-title");
    return heading?.textContent?.includes("Step 3 of 3") && document.activeElement === heading;
  });
  assert.equal(await mobile.$eval('[data-testid="checkbox-online-verification"]', e => e.checked), false);
  await mobile.click('[data-testid="button-create-profile"]');
  await mobile.waitForFunction(() => location.pathname.startsWith("/profile/local-") && document.querySelector("h1")?.textContent?.includes("QA Mobile Fixture"), { timeout: 18000 });
  assert.equal(await mobile.$('[data-testid="mobile-quick-navigation"]'), null, "Profile has a separate fixed reading launcher");
  report.interactions.push("onboarding focuses each new step; date-only profile created without online verification");

  await visiblePage(mobile, "/");
  await mobile.waitForSelector('[data-testid="mobile-quick-navigation"]', { visible: true });
  for (const [label, path] of [["today", "/timeline"], ["people", "/connections"], ["reading", "/reading/local-"], ["home", "/"]]) {
    const selector = `[data-testid="dock-${label}"]`;
    const target = await mobile.$eval(selector, e => {
      const r = e.getBoundingClientRect();
      const hit = document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
      return { width:r.width, height:r.height, hittable:Boolean(hit && e.contains(hit)) };
    });
    assert.ok(target.width >= 44 && target.height >= 44 && target.hittable, label + " dock target unavailable");
    await mobile.tap(selector);
    await mobile.waitForFunction((path, label) => (path === "/" ? location.pathname === "/" : location.pathname.startsWith(path)) &&
      document.querySelector(`[data-testid="dock-${label}"]`)?.getAttribute("aria-current") === "page", {}, path,label);
  }
  await mobile.tap('[data-testid="dock-reading"]');
  await mobile.waitForSelector('[role="progressbar"][aria-label="Chapter position"]');
  const progress = '[role="progressbar"][aria-label="Chapter position"]';
  assert.equal(await mobile.$eval(progress, e=>e.getAttribute("aria-valuenow")), "1");
  const next = await mobile.waitForSelector('.scj-step-controls button:last-child');
  await next.click();
  await mobile.waitForFunction(selector=>document.querySelector(selector)?.getAttribute("aria-valuenow")==="2",{},progress);
  const locked = await mobile.$eval('button[disabled][aria-describedby]', e=>Boolean(document.getElementById(e.getAttribute("aria-describedby"))?.textContent?.includes("Plus")));
  assert.equal(locked,true,"locked depth control has no accessible explanation");
  await mobile.setViewport({width:320,height:740,isMobile:true,hasTouch:true});
  assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),true,"320px reading overflows");
  report.interactions.push("touch dock navigates four real destinations; chapter position updates; locked Plus explains why; 320px has no overflow");


  assert.deepEqual(report.pageErrors, [], "Browser JavaScript exception(s) occurred");
  assert.deepEqual(report.failedChunks, [], "Same-origin JavaScript/CSS chunk(s) failed");
  await mkdir("artifacts", { recursive: true });
  await desktop.screenshot({ path: "artifacts/soulcodex-people-compare.png", fullPage: false });
  return true;
}

let success = false;
try {
  success = await run();
} catch (error) {
  report.failure = String(error?.stack || error);
  console.error(report.failure);
} finally {
  report.elapsedMs = Date.now() - start;
  await mkdir("artifacts", { recursive: true });
  await writeFile("artifacts/soulcodex-browser-experience-smoke.json", JSON.stringify(report, null, 2) + "\n");
  if (browser) await browser.close();
  console.log(JSON.stringify({ success, routes: report.routes.length, interactions: report.interactions, pageErrors: report.pageErrors, failedChunks: report.failedChunks, elapsedMs: report.elapsedMs, failure: report.failure }, null, 2));
}
if (!success) process.exitCode = 1;
