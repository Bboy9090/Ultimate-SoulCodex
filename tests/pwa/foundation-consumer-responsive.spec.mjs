import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

const ACTIVE_PROFILE_KEY = "soulcodex.activeProfile.v1";
const VISUAL_EVIDENCE_DIRECTORY = path.resolve(
  "test-results/pwa/visual-evidence",
);

const routeCases = [
  { path: "/", pattern: /Soul Codex/i },
  { path: "/timeline", pattern: /Timeline|Current Phase|Personal Year/i },
  { path: "/compatibility", pattern: /Compatibility|Relationship|Match/i },
  { path: "/compatibility/compare", pattern: /Compare a person|One person\. Four signals/i },
  { path: "/pricing", pattern: /Pricing|Premium|Free/i },
  { path: "/privacy", pattern: /Privacy/i },
  { path: "/terms", pattern: /Terms/i },
  { path: "/support", pattern: /Support/i },
  { path: "/settings", pattern: /Settings|Your Codex|Account/i },
];

const chromiumViewports = [
  { name: "phone", width: 390, height: 844 },
  { name: "tablet", width: 834, height: 1194 },
  { name: "desktop", width: 1440, height: 900 },
];

function safeRouteName(routePath) {
  if (routePath === "/") return "home";
  if (routePath.startsWith("/profile/")) return "identity";
  return routePath.replace(/^\//, "").replace(/[^a-z0-9-]+/gi, "-");
}

async function captureVisualEvidence(page, browserName, viewport, routePath) {
  mkdirSync(VISUAL_EVIDENCE_DIRECTORY, { recursive: true });
  const filename = `${browserName}-${viewport.name}-${safeRouteName(routePath)}.jpg`;
  await page.screenshot({
    path: path.join(VISUAL_EVIDENCE_DIRECTORY, filename),
    fullPage: true,
    type: "jpeg",
    quality: 72,
  });
  return filename;
}

async function assertBirthFieldsFit(page, label) {
  const geometry = await page.evaluate(() => {
    const date = document.querySelector('[data-testid="input-birth-date"]');
    const time = document.querySelector('[data-testid="input-birth-time"]');
    const form = date?.closest("form");
    if (!(date instanceof HTMLInputElement) || !(time instanceof HTMLInputElement) || !form || !form.contains(time)) {
      throw new Error("Birth controls missing from onboarding form");
    }
    const bounds = form.getBoundingClientRect();
    const style = getComputedStyle(form);
    const formLeft = bounds.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft);
    const formRight = bounds.right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight);
    const a = date.getBoundingClientRect();
    const b = time.getBoundingClientRect();
    const gap = Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom);
    return {
      left: Math.min(a.left, b.left), right: Math.max(a.right, b.right),
      formLeft, formRight, gap,
      smallestTargetDimension: Math.min(a.width, a.height, b.width, b.height),
    };
  });
  expect(geometry.smallestTargetDimension, `${label}: both birth controls must be usable`).toBeGreaterThanOrEqual(24);
  expect(geometry.left, `${label}: left edge escapes form`).toBeGreaterThanOrEqual(geometry.formLeft - 1);
  expect(geometry.right, `${label}: right edge escapes form`).toBeLessThanOrEqual(geometry.formRight + 1);
  expect(geometry.gap, `${label}: birth date/time overlap or touch`).toBeGreaterThanOrEqual(8);
}

async function createLocalProfile(page) {
  const profileUploadRequests = [];
  const requestListener = (request) => {
    const url = new URL(request.url());
    if (request.method() === "POST" && url.pathname === "/api/profiles") {
      profileUploadRequests.push(url.pathname);
    }
  };
  page.on("request", requestListener);

  try {
    await page.goto("/create", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("input-name")).toBeVisible();
    await expect(page.getByTestId("button-onboarding-next")).toBeVisible();
    await page.getByTestId("input-name").fill("Responsive Journey Test");
    const originalViewport = page.viewportSize();
    expect(originalViewport).not.toBeNull();
    const date = page.getByTestId("input-birth-date");
    const time = page.getByTestId("input-birth-time");
    try {
      for (const width of [320, 390, 820, 834, 1440]) {
        await page.setViewportSize({ width, height: width < 640 ? 844 : 1180 });
        await date.fill("");
        await time.fill("");
        await assertBirthFieldsFit(page, `${width}px empty`);
        await date.fill("1990-09-17");
        await time.fill("11:11");
        await expect(date).toHaveValue("1990-09-17");
        await expect(time).toHaveValue("11:11");
        await assertBirthFieldsFit(page, `${width}px filled`);
      }
    } finally {
      await page.setViewportSize(originalViewport);
    }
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

    await expect(
      page.getByRole("heading", { name: "Responsive Journey Test" }),
    ).toBeVisible();

    expect(
      profileUploadRequests,
      "local-first profile creation uploaded to /api/profiles without explicit verification consent",
    ).toEqual([]);

    const profile = await page.evaluate((key) => {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    }, ACTIVE_PROFILE_KEY);

    expect(profile?.id).toMatch(/^local-/);
    return `/profile/${profile.id}`;
  } finally {
    page.off("request", requestListener);
  }
}

async function assertNoHorizontalOverflow(page, label) {
  const geometry = await page.evaluate(() => ({
    documentWidth: document.documentElement.scrollWidth,
    viewportWidth: document.documentElement.clientWidth,
    bodyWidth: document.body.scrollWidth,
  }));

  expect(
    geometry.documentWidth,
    `${label}: document creates horizontal scrolling`,
  ).toBeLessThanOrEqual(geometry.viewportWidth + 1);
  expect(
    geometry.bodyWidth,
    `${label}: body creates horizontal scrolling`,
  ).toBeLessThanOrEqual(geometry.viewportWidth + 1);
}

async function assertPrimaryNavigation(page, viewportWidth, routeLabel) {
  await expect(
    page.getByTestId("link-home"),
    `${routeLabel}: shared Home navigation is missing`,
  ).toBeVisible();

  // The current production navigation uses its compact menu below Tailwind xl.
  // Prove every primary destination is actually reachable in that menu, not
  // merely that its icon is visible. Desktop retains the direct-link contract.
  if (viewportWidth < 1280) {
    const menu = page.getByTestId("button-menu");
    await expect(menu, `${routeLabel}: mobile menu button is missing`).toBeVisible();
    // A loading shell can be replaced between visibility and geometry reads.
    // Require both dimensions on the same live button; an absent, detached,
    // or undersized button still fails within the existing assertion budget.
    await expect.poll(async () => {
      const box = await menu.boundingBox({ timeout: 20_000 });
      return Math.min(box?.width ?? 0, box?.height ?? 0);
    }, { message: `${routeLabel}: compact menu target is smaller than 24x24`, timeout: 20_000 }).toBeGreaterThanOrEqual(24);
    await expect(page.getByTestId("link-identity")).toBeHidden();
    await menu.click();
    const drawer = page.getByRole("dialog", { name: "Soul Codex navigation" });
    await expect(drawer).toBeVisible();
    for (const id of ["link-identity-mobile", "link-timeline-mobile", "link-compatibility-mobile", "button-create-profile-mobile"]) {
      await expect(drawer.getByTestId(id), `${routeLabel}: compact destination ${id} is missing`).toBeVisible();
    }
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(menu).toBeFocused();
  } else {
    await expect(page.getByTestId("link-identity")).toBeVisible();
    await expect(page.getByTestId("link-timeline")).toBeVisible();
    await expect(page.getByTestId("link-compatibility")).toBeVisible();
    await expect(page.getByTestId("button-create-profile-nav")).toBeVisible();
    await expect(page.getByTestId("button-menu")).toBeHidden();
  }
}

async function assertRoute(page, routePath, pattern, viewport) {
  await page.goto(routePath, { waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL(
    new RegExp(`${routePath === "/" ? "/$" : routePath}$`),
  );
  await expect(page.locator("body")).toContainText(pattern);
  if (routePath === "/compatibility") {
    // The generic body regex also matches "Loading Compatibility" and nav
    // labels. Require the actual saved-profile result before geometry checks.
    await expect(page.getByRole("heading", { level: 1, name: "Responsive Journey Test Compatibility", exact: true })).toBeVisible();
  }
  await expect(page.locator("body")).not.toContainText(/404 Page Not Found/i);
  await assertPrimaryNavigation(
    page,
    viewport.width,
    `${viewport.name} ${routePath}`,
  );
  await assertNoHorizontalOverflow(page, `${viewport.name} ${routePath}`);
}

async function assertMobileMenuJourney(page, profilePath) {
  await page.goto(profilePath, { waitUntil: "domcontentloaded" });
  await page.getByTestId("button-menu").click();
  await expect(page.getByTestId("link-identity-mobile")).toBeVisible();
  await expect(page.getByTestId("link-timeline-mobile")).toBeVisible();
  await expect(page.getByTestId("link-compatibility-mobile")).toBeVisible();
  await expect(page.getByTestId("button-create-profile-mobile")).toBeVisible();

  await page.getByTestId("link-timeline-mobile").click();
  await expect(page).toHaveURL(/\/timeline$/);
  await expect(page.locator("body")).toContainText(
    /Timeline|Current Phase|Personal Year/i,
  );
}

test("Foundation consumer journey is readable and navigable at common web widths", async (
  { page, browserName },
  testInfo,
) => {
  const criticalConsoleErrors = [];
  const pageErrors = [];
  const capturedEvidence = [];

  mkdirSync(VISUAL_EVIDENCE_DIRECTORY, { recursive: true });

  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const text = message.text();
    if (
      /Uncaught|ReferenceError|Cannot read properties|is not a function|Maximum update depth/i.test(
        text,
      )
    ) {
      criticalConsoleErrors.push(text);
    }
  });

  const viewports =
    browserName === "chromium"
      ? chromiumViewports
      : [{ name: "webkit-iphone", width: 390, height: 844 }];

  await page.setViewportSize(viewports[0]);
  const profilePath = await createLocalProfile(page);

  for (const viewport of viewports) {
    await test.step(`${viewport.name} responsive journey`, async () => {
      await page.setViewportSize({
        width: viewport.width,
        height: viewport.height,
      });

      await test.step(`${viewport.name} ${profilePath}`, async () => {
        await assertRoute(
          page,
          profilePath,
          /Responsive Journey Test/i,
          viewport,
        );
        const file = await captureVisualEvidence(
          page,
          browserName,
          viewport,
          profilePath,
        );
        capturedEvidence.push({
          browserName,
          viewport: viewport.name,
          route: profilePath,
          file,
        });
      });

      for (const route of routeCases) {
        await test.step(`${viewport.name} ${route.path}`, async () => {
          await assertRoute(page, route.path, route.pattern, viewport);
          const file = await captureVisualEvidence(
            page,
            browserName,
            viewport,
            route.path,
          );
          capturedEvidence.push({
            browserName,
            viewport: viewport.name,
            route: route.path,
            file,
          });
        });
      }

      if (viewport.width < 1280) {
        await test.step(`${viewport.name} mobile menu journey`, async () => {
          await assertMobileMenuJourney(page, profilePath);
          await assertNoHorizontalOverflow(page, `${viewport.name} mobile menu`);
        });
      }
    });
  }

  const summary = {
    browserName,
    viewports: viewports.map(({ name, width, height }) => ({
      name,
      width,
      height,
    })),
    routes: [profilePath, ...routeCases.map(({ path: routePath }) => routePath)],
    capturedEvidence,
    pageErrors,
    criticalConsoleErrors,
  };

  writeFileSync(
    path.join(VISUAL_EVIDENCE_DIRECTORY, `${browserName}-summary.json`),
    JSON.stringify(summary, null, 2),
  );

  await testInfo.attach("responsive-qa-summary", {
    body: JSON.stringify(summary, null, 2),
    contentType: "application/json",
  });

  expect(pageErrors, "uncaught page errors detected").toEqual([]);
  expect(
    criticalConsoleErrors,
    "critical browser console errors detected",
  ).toEqual([]);
});
