import { expect, test } from "@playwright/test";

test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

test("planetarium preserves the evidence reticle and touch geometry across motion modes", async ({ page }, testInfo) => {
  test.skip(process.env.SOUL_CODEX_TEST_PARTIAL_CHART !== "1", "Requires the explicit test-only chart-verification backend fixture; not live astronomy.");
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/create", { waitUntil: "domcontentloaded" });
  await page.getByTestId("input-name").fill("Planetarium browser fixture");
  await page.getByTestId("input-birth-date").fill("1990-09-17");
  await page.getByTestId("input-birth-time").fill("10:10");
  await page.getByTestId("button-onboarding-next").click();
  await page.getByTestId("input-birth-location").fill("Bronx, New York");
  await page.getByTestId("button-location-lookup").click();
  await page.getByTestId("button-onboarding-next").click();
  await Promise.all([page.waitForURL(/\/profile\/local-/), page.getByTestId("button-create-profile").click()]);
  await page.getByRole("button", { name: "Verify complete profile systems", exact: true }).click();
  const system = page.getByTestId("interactive-planetary-system");
  const stage = system.getByTestId("planetarium-stage");
  const sky = system.getByRole("group", { name: "Interactive zodiac planetary map", exact: true });
  const focus = system.getByTestId("planetary-system-selection");
  const starLayer = stage.locator(".sco-planetarium-far-stars");
  await expect.poll(() => starLayer.evaluate(e => e.namespaceURI)).toBe("http://www.w3.org/1999/xhtml");
  const beacon = stage.locator(".sco-planetarium-beacon");
  const [sun, moon, mercury] = ["sun", "moon", "mercury"].map(key => system.getByTestId(`verified-planet-hit-target-${key}`));
  await mercury.waitFor({state:"visible"});
  await stage.scrollIntoViewIfNeeded();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  async function setMotion(mode) {
    // The same versioned preference and event written by Settings; no
    // production entitlement or chart-evidence injection.
    await page.evaluate(mode => {
      localStorage.setItem("soulcodex.cosmic-motion.v1", mode);
      document.documentElement.dataset.cosmicMotion = mode;
      window.dispatchEvent(new CustomEvent("soulcodex:cosmic-motion-changed", { detail: mode }));
    }, mode);
  }
  const centers = async () => Promise.all([sun,moon,mercury].map(node => node.evaluate(e => [e.getAttribute("cx"),e.getAttribute("cy"),e.getAttribute("r")])));
  const coordinates = await centers();

  await setMotion("full");
  await expect(stage).toHaveAttribute("data-motion-state", "full");
  await expect.poll(() => starLayer.evaluate(e => getComputedStyle(e).animationName)).toBe("sco-planetarium-spin");
  await expect.poll(async () => {
    return await starLayer.evaluate(async e => {
      const matrices = [getComputedStyle(e).transform];
      for (let i = 0; i < 2; i++) {
        await new Promise(resolve => setTimeout(resolve, 350));
        matrices.push(getComputedStyle(e).transform);
      }
      return matrices.every(matrix => matrix !== "none") && new Set(matrices).size === 3;
    });
  }, { message: "actual HTML compositor matrices must change" }).toBe(true);
  expect(await centers()).toEqual(coordinates);

  await setMotion("ambient");
  await expect(stage).toHaveAttribute("data-motion-state","ambient");
  await expect.poll(() => starLayer.evaluate(e => getComputedStyle(e).animationName)).toBe("none");
  await expect.poll(() => beacon.evaluate(e => getComputedStyle(e).animationName)).toBe("sco-planetarium-breathe");

  await setMotion("still");
  await expect(stage).toHaveAttribute("data-motion-state","suppressed");
  expect(await beacon.evaluate(e => getComputedStyle(e).animationName)).toBe("none");
  await expect(system.getByRole("button", { name:/cosmic motion/i })).toHaveCount(0);
  expect(await centers()).toEqual(coordinates);

  await setMotion("full");
  await page.emulateMedia({ reducedMotion:"reduce" });
  await expect(stage).toHaveAttribute("data-motion-state","suppressed");
  expect(await starLayer.evaluate(e => getComputedStyle(e).animationName)).toBe("none");
  expect(await centers()).toEqual(coordinates);
  await page.emulateMedia({ reducedMotion:"no-preference" });

  await page.evaluate(() => window.scrollTo(0,0));
  await expect(stage).toHaveAttribute("data-motion-state","offscreen");
  expect(await starLayer.evaluate(e => getComputedStyle(e).animationName)).toBe("none");
  await stage.scrollIntoViewIfNeeded();
  await expect(stage).toHaveAttribute("data-motion-state","full");
  await system.getByRole("button",{name:"Pause cosmic motion",exact:true}).click();
  await expect(stage).toHaveAttribute("data-motion-state","paused");
  expect(await starLayer.evaluate(e => getComputedStyle(e).animationName)).toBe("none");
  await system.getByRole("button",{name:"Resume cosmic motion",exact:true}).click();

  await setMotion("still");
  for (const width of [320,390]) {
    await page.setViewportSize({ width,height:844 });
    await sky.evaluate(e => e.scrollIntoView({block:"center",behavior:"instant"}));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
    const hit = await mercury.boundingBox();
    expect(hit.width).toBeGreaterThanOrEqual(44);
    expect(hit.height).toBeGreaterThanOrEqual(44);
    await page.touchscreen.tap(hit.x + hit.width / 2, hit.y + hit.height / 2);
    await expect(focus).toContainText("Mercury in Virgo");
    const active = system.getByTestId("planetarium-active-longitude").locator("line");
    const longitude = Number(await mercury.locator("..").getAttribute("data-longitude"));
    expect(longitude).toBeCloseTo(159.59083599891835,8);
    const a = longitude * Math.PI / 180;
    expect(Number(await active.getAttribute("x2"))).toBeCloseTo(180+132*Math.sin(a),6);
    expect(Number(await active.getAttribute("y2"))).toBeCloseTo(180-132*Math.cos(a),6);
    expect(await centers()).toEqual(coordinates);
    const screenshot = testInfo.outputPath(`Planetarium_${width}_Selected.png`);
    await stage.screenshot({path:screenshot});
    await testInfo.attach(`planetarium-${width}.png`, {path:screenshot, contentType:"image/png"});
  }
  expect(errors).toEqual([]);
});

test.describe("cinematic backdrop responsive delivery", () => {
  test.use({ hasTouch: false, viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, serviceWorkers: "block" });
  test("phone-sized display decodes the compact art and never requests the optional 8K asset", async ({ page }, testInfo) => {
    const ultraRequests=[];
    page.on("request",request=>{ if(request.url().includes("cosmic-vista-8k-")) ultraRequests.push(request.url()); });
    await page.goto("/settings",{waitUntil:"domcontentloaded"});
    const base=page.getByTestId("cinematic-vista-image");
    await expect.poll(()=>base.evaluate(async image=>{try{await image.decode();return [image.naturalWidth,image.naturalHeight];}catch{return null;}})).toEqual([1920,1080]);
    await expect(page.getByTestId("cosmic-vista")).toHaveAttribute("data-quality","cinematic");
    await expect(page.getByTestId("cinematic-ultra-image")).toHaveCount(0);
    expect(ultraRequests).toEqual([]);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
    await testInfo.attach("Cosmic_Vista_Phone.png",{body:await page.screenshot(),contentType:"image/png"});
  });

  test("large display decodes native 8K and retains compact art when high asset is unavailable", async ({page},testInfo)=>{
    // Actual optional large-image decode on a desktop-sized viewport. The
    // screenshot is a software viewport capture, not proof of physical 8K.
    await page.setViewportSize({width:3200,height:1600});
    await page.goto("/settings",{waitUntil:"domcontentloaded"});
    const ultra=page.getByTestId("cinematic-ultra-image");
    await expect.poll(()=>ultra.evaluate(async image=>{
      try{await image.decode();return [image.naturalWidth,image.naturalHeight];}catch{return null;}
    })).toEqual([7680,4320]);
    await expect(page.getByTestId("cosmic-vista")).toHaveAttribute("data-quality","ultra");
    await expect(page.getByTestId("cinematic-vista-image")).toHaveAttribute("data-ready","true");
    await testInfo.attach("Cosmic_Optional8K_Wide.png",{body:await page.screenshot(),contentType:"image/png"});
    await page.setViewportSize({width:390,height:844});
    await expect(ultra).toHaveCount(0);
    await expect(page.getByTestId("cosmic-vista")).toHaveAttribute("data-quality","cinematic");

    await page.route("**/assets/cosmic-vista-8k-*.webp", route=>route.abort());
    await page.setViewportSize({width:3200,height:1600});
    await page.reload({waitUntil:"domcontentloaded"});
    await expect.poll(()=>page.getByTestId("cinematic-ultra-image").evaluate(image=>image.complete&&image.naturalWidth===0)).toBe(true);
    await expect(page.getByTestId("cosmic-vista")).toHaveAttribute("data-quality","cinematic");
    await expect(page.getByTestId("cinematic-vista-image")).toHaveAttribute("data-ready","true");
    await expect(page.getByRole("radiogroup",{name:"Celestial motion intensity"})).toBeVisible();
  });

  test("reduced-data preference suppresses optional high art even at wide display size", async({page})=>{
    // Network Information is unavailable in some browsers. This explicit
    // test fixture sets a read-only simulated OS/browser saver flag; it does
    // not intercept any chart data or production request.
    await page.addInitScript(()=>{
      Object.defineProperty(navigator,"connection",{configurable:true,value:{
        saveData:true, addEventListener(){},removeEventListener(){}
      }});
    });
    const requests=[];
    page.on("request",r=>{if(r.url().includes("cosmic-vista-8k-"))requests.push(r.url());});
    await page.setViewportSize({width:3200,height:1600});
    await page.goto("/settings",{waitUntil:"domcontentloaded"});
    await expect(page.getByTestId("cosmic-vista")).toHaveAttribute("data-quality","cinematic");
    await expect(page.getByTestId("cinematic-ultra-image")).toHaveCount(0);
    expect(requests).toEqual([]);
  });
});
