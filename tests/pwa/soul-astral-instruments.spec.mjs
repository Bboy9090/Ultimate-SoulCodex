import {expect,test} from "@playwright/test";
import {mkdirSync} from "node:fs";
test("evidence selection and calendar exploration expose only supplied values",async({page},info)=>{
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.setContent('<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#07060b;color:#f5efe6;font-family:system-ui"><div id="candidate-root"></div></body></html>');
 await page.addStyleTag({path:"client/src/theme/soul-astral-instruments.css"});
 await page.addScriptTag({path:process.env.SOUL_ASTRAL_BUNDLE});
 const journey=page.getByRole("region",{name:"Diamond Way chapter navigation"});
 const folio=journey.getByTestId("diamond-editorial-heading");
 await expect(folio).toBeVisible();
 await expect(folio.getByRole("heading",{name:"Explore your story"})).toBeVisible();
 await expect(folio.getByRole("button",{name:"Full reading"})).toHaveAttribute("aria-pressed","true");
 const folioStyle=await folio.evaluate(el=>({background:getComputedStyle(el).backgroundColor,header:getComputedStyle(el.querySelector("h2")).color}));
 expect(folioStyle.header).toBe("rgb(27, 48, 64)");
 await expect(journey.getByRole("heading",{name:"Pattern content fixture"})).toBeVisible();
 await expect(journey.getByRole("heading",{name:"Gift content fixture"})).toBeVisible();
 await journey.getByRole("button",{name:"Guided journey"}).click();
 await expect(journey.getByRole("heading",{name:"Gift content fixture"})).toHaveCount(0);
 await journey.getByRole("button",{name:"Next chapter"}).click();
 await expect(journey.getByRole("heading",{name:"Gift content fixture"})).toBeVisible();
 await expect(journey.getByRole("heading",{name:"Pattern content fixture"})).toHaveCount(0);
 await expect(journey.getByRole("button",{name:"Next chapter"})).toBeDisabled();
 await journey.getByRole("button",{name:"Previous chapter"}).click();
 await expect(journey.getByRole("heading",{name:"Pattern content fixture"})).toBeVisible();
 const atlas=page.getByRole("region",{name:"Interactive evidence constellation"});
 await expect(atlas.getByRole("heading",{name:"Sun sign"})).toBeVisible();
 await atlas.getByTestId("evidence-node-1").click();
 await expect(atlas.getByRole("heading",{name:"Life Path"})).toBeVisible();
 await expect(atlas.getByText("Fixture arithmetic")).toBeVisible();
 await expect(atlas.getByText("Fixture astronomy")).toHaveCount(0);
 const calendar=page.getByRole("region",{name:"Explore calendar numerology cycle"}).filter({hasText:"2026"});
 await expect(calendar.getByRole("heading",{name:"Fixture phase 11"})).toBeVisible();
 await calendar.getByTestId("cycle-node-1").click();
 await expect(calendar.getByRole("heading",{name:"Fixture phase 1"})).toBeVisible();
 await expect(calendar.getByText("Personal Month 5",{exact:true})).toBeVisible();
 await calendar.getByRole("button",{name:"Return to current month"}).click();
 await expect(calendar.getByRole("heading",{name:"Fixture phase 11"})).toBeVisible();
 const map=page.getByRole("region",{name:"Circle constellation map"});
 await expect(map.getByRole("button")).toHaveCount(12);
 const bounds=await map.locator(".scj-node").evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}}));
 for(const r of bounds)expect(r.w>=44&&r.h>=44).toBe(true);
 // Circular targets must not overlap: center distance at least sum of radii.
 for(let i=0;i<bounds.length;i++)for(let j=i+1;j<bounds.length;j++){const a=bounds[i],b=bounds[j];expect(Math.hypot(a.x+a.w/2-b.x-b.w/2,a.y+a.h/2-b.y-b.h/2)).toBeGreaterThanOrEqual((a.w+b.w)/2-.5);}
 await map.getByRole("button",{name:"Select connection 11 on map"}).click();
 await expect(map.getByRole("button",{name:"Select connection 11 on map"})).toHaveAttribute("aria-pressed","true");
 await page.emulateMedia({reducedMotion:"reduce"});
 expect(await page.locator(".sca-seal-turn").evaluate(e=>getComputedStyle(e).animationName)).toBe("none");
 expect(await page.locator(".scj-scene").evaluate(e=>getComputedStyle(e).animationName)).toBe("none");
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 mkdirSync("artifacts/soul-astral",{recursive:true});
 await page.screenshot({path:"artifacts/soul-astral/"+info.project.name+".png",fullPage:true,animations:"disabled"});
 expect(errors).toEqual([]);
});

test("signature uses admitted core signals, changes with profile and withholds ambiguous or invalid values",async({page},info)=>{
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.setContent('<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#07060b;color:#f5efe6;font-family:system-ui"><div id="candidate-root"></div></body></html>');
 await page.addStyleTag({path:"client/src/theme/soul-astral-instruments.css"});
 await page.addScriptTag({path:process.env.SOUL_ASTRAL_BUNDLE});
 const sig=page.getByRole("region",{name:"Personal Soul Signature"});
 await expect(sig.getByText("2 of 4 core inputs available")).toBeVisible();
 await expect(sig.getByTestId("signature-facet-sun")).toHaveAttribute("data-value","Virgo");
 await expect(sig.getByTestId("signature-facet-moon")).toHaveAttribute("data-value","unavailable");
 const mesh=sig.getByTestId("soul-crystal-mesh");
 await expect(mesh).toHaveAttribute("data-view","front");
 const getPoints=()=>mesh.locator("polygon").evaluateAll(nodes=>nodes.map(n=>n.getAttribute("points")));
 const front=await getPoints();
 await sig.getByRole("button",{name:"Quarter",exact:true}).focus();
 await page.keyboard.press("Enter");
 await expect(mesh).toHaveAttribute("data-view","quarter");
 expect(await getPoints()).not.toEqual(front);
 await sig.getByRole("button",{name:"Reverse",exact:true}).click();
 await expect(mesh).toHaveAttribute("data-view","reverse");
 expect(await getPoints()).not.toEqual(front);
 await sig.getByRole("button",{name:"Front",exact:true}).click();
 expect(await getPoints()).toEqual(front);
 const sunBefore=await mesh.locator('[data-facet="sun"]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute("points")));
 expect(sunBefore.length).toBeGreaterThan(0);
 await sig.getByRole("button",{name:"Life Path 9"}).click();
 await expect(sig.getByRole("heading",{name:"9",exact:true})).toBeVisible();
 await expect(sig.getByText("Fixture arithmetic")).toBeVisible();
 await sig.getByRole("button",{name:"Moon Unavailable"}).click();
 await expect(sig.getByRole("heading",{name:"Not established"})).toBeVisible();
 await page.getByRole("button",{name:"Fixture change sign"}).click();
 await expect(sig.getByTestId("signature-facet-sun")).toHaveAttribute("data-value","Aries");
 expect(await mesh.locator('[data-facet="sun"]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute("points")))).not.toEqual(sunBefore);
 await sig.getByRole("button",{name:"Sun Aries"}).click();
 await expect(sig.getByRole("heading",{name:"Aries",exact:true})).toBeVisible();
 mkdirSync("artifacts/soul-astral",{recursive:true});
 await sig.screenshot({path:"artifacts/soul-astral/"+info.project.name+"-signature.png",animations:"disabled"});
 await page.getByRole("button",{name:"Fixture duplicate sign"}).click();
 await expect(sig.getByTestId("signature-facet-sun")).toHaveAttribute("data-value","unavailable");
 await page.getByRole("button",{name:"Fixture invalid inputs"}).click();
 await expect(sig.getByText("0 of 4 core inputs available")).toBeVisible();
 await expect(mesh.locator('[data-cut-state="admitted"]')).toHaveCount(0);
 await expect(sig.getByTestId("signature-facet-life-path")).toHaveAttribute("data-value","unavailable");
 await page.evaluate(()=>document.documentElement.dataset.cosmicMotion="still");
 expect(await sig.locator(".scs-orbits").evaluate(e=>getComputedStyle(e).animationName)).toBe("none");
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect(errors).toEqual([]);
});
test("Omniverse number atlas preserves access, master numbers and finite accessible motion",async({page},info)=>{
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.setContent('<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#07060b;color:#f5efe6;font-family:system-ui"><div id="candidate-root"></div></body></html>');
 await page.addStyleTag({path:"client/src/theme/soul-astral-instruments.css"});
 await page.addScriptTag({path:process.env.SOUL_ASTRAL_BUNDLE});
 const atlas=page.getByTestId("numerology-constellation");
 await expect(atlas.getByTestId("numerology-reduction")).toContainText("2016");
 await expect(atlas.getByRole("heading",{name:"Life Path · 9"})).toBeVisible();
 const pulse=atlas.getByTestId("omniverse-selection-pulse");
 await expect(pulse).toHaveCount(1);
 await page.evaluate(()=>{document.querySelector('[data-testid="numerology-constellation"] [data-testid="omniverse-selection-pulse"]').setAttribute("data-fixture-marker","old")});
 await atlas.getByRole("button",{name:"8 Birthday"}).focus();
 await page.keyboard.press("Enter");
 await expect(atlas.getByRole("heading",{name:"Birthday · 8"})).toBeVisible();
 await expect(atlas.getByTestId("numerology-reduction")).toContainText("17");
 await expect(pulse).not.toHaveAttribute("data-fixture-marker","old");
 await atlas.getByRole("button",{name:/Expression · Plus/}).click();
 await expect(atlas.getByRole("heading",{name:"Expression",exact:true})).toBeVisible();
 await expect(atlas.getByText("Name-based values require Soul Codex+ and a supported full birth name.")).toBeVisible();
 await expect(atlas.getByRole("button",{name:/11 Expression/})).toHaveCount(0);
 await expect(atlas.getByTestId("numerology-reduction")).toHaveCount(0);
 const calendar=page.getByRole("region",{name:"Explore calendar numerology cycle"}).filter({hasText:"2027"});
 await expect(calendar.getByText("Personal Month 22",{exact:true})).toBeVisible();
 const secondCalendar=page.getByRole("region",{name:"Explore calendar numerology cycle"}).filter({hasText:"2028"});
 await expect(secondCalendar.getByText("Personal Month 33",{exact:true})).toBeVisible();
 await secondCalendar.getByTestId("cycle-node-1").click();
 await expect(secondCalendar.getByText("Personal Month 5",{exact:true})).toBeVisible();
 await page.emulateMedia({reducedMotion:"reduce"});
 expect(await pulse.evaluate(e=>getComputedStyle(e).animationName)).toBe("none");
 await page.emulateMedia({reducedMotion:"no-preference"});
 await page.evaluate(()=>document.documentElement.dataset.cosmicMotion="still");
 expect(await pulse.evaluate(e=>getComputedStyle(e).animationName)).toBe("none");
 for(const width of [320,390,768]){
  await page.setViewportSize({width,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }
 mkdirSync("artifacts/soul-astral",{recursive:true});
 await atlas.screenshot({path:"artifacts/soul-astral/"+info.project.name+"-omniverse-number-atlas.png",animations:"disabled"});
 expect(errors).toEqual([]);
});

test("tradition exploration is interactive, clearly educational, and responsive",async({page},info)=>{
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.setContent('<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#07060b;color:#f5efe6;font-family:system-ui"><div id="candidate-root"></div></body></html>');
 await page.addStyleTag({path:"client/src/theme/soul-astral-instruments.css"});
 await page.addScriptTag({path:process.env.SOUL_ASTRAL_BUNDLE});
 const observer=page.getByTestId("omniverse-traditions");
 await expect(observer.getByRole("heading",{name:"Ashwini"})).toBeVisible();
 await observer.getByRole("button",{name:"27 Revati"}).click();
 await expect(observer.getByRole("heading",{name:"Revati"})).toBeVisible();
 await observer.getByRole("button",{name:"Chinese calendar",exact:true}).click();
 await expect(observer.getByRole("heading",{name:"Fire Horse"})).toBeVisible();
 await observer.getByRole("button",{name:"2026-02-16"}).click();
 await expect(observer.getByRole("heading",{name:"Wood Snake"})).toBeVisible();
 await observer.getByRole("button",{name:"I Ching",exact:true}).click();
 await observer.getByRole("button",{name:"Kan · Water"}).click();
 await expect(observer.getByRole("heading",{name:"Kan · Water"})).toBeVisible();
 await observer.getByRole("button",{name:"Gene Keys",exact:true}).click();
 await expect(observer.getByText("Personal sequences remain unavailable.",{exact:false})).toBeVisible();
 const sig=page.getByTestId("soul-signature");
 const sunMesh=sig.getByTestId("soul-crystal-mesh").locator('[data-facet="sun"]');
 const admittedSun=await sunMesh.evaluateAll(nodes=>nodes.map(n=>n.getAttribute("points")));
 expect(admittedSun.length).toBeGreaterThan(0);
 await expect(sig.getByTestId("signature-facet-sun")).toHaveAttribute("data-value","Virgo");
 await expect(sig.locator('[data-facet="moon"][data-cut-state="admitted"]')).toHaveCount(0);
 await page.getByRole("button",{name:"Fixture change sign"}).click();
 await expect(sig.getByTestId("signature-facet-sun")).toHaveAttribute("data-value","Aries");
 expect(await sunMesh.evaluateAll(nodes=>nodes.map(n=>n.getAttribute("points")))).not.toEqual(admittedSun);
 await page.getByRole("button",{name:"Fixture duplicate sign"}).click();
 await expect(sig.getByTestId("signature-facet-sun")).toHaveAttribute("data-value","unavailable");
 await expect(sig.locator('[data-facet="sun"][data-cut-state="admitted"]')).toHaveCount(0);
 await observer.getByRole("button",{name:"Vedic sky"}).click();
 await page.emulateMedia({reducedMotion:"reduce"});
 expect(await observer.getByTestId("omniverse-selection-pulse").evaluate(e=>getComputedStyle(e).animationName)).toBe("none");
 for(const width of [320,390,768]){
  await page.setViewportSize({width,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }
 mkdirSync("artifacts/soul-astral",{recursive:true});
 await observer.screenshot({path:"artifacts/soul-astral/"+info.project.name+"-traditions.png",animations:"disabled"});
 expect(errors).toEqual([]);
});

test("expanded tradition atlas supports actual transformations, date arithmetic and keyboard controls",async({page},info)=>{
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.setContent('<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#07060b;color:#f5efe6;font-family:system-ui"><div id="candidate-root"></div></body></html>');
 await page.addStyleTag({path:"client/src/theme/soul-astral-instruments.css"});
 await page.addScriptTag({path:process.env.SOUL_ASTRAL_BUNDLE});
 const observer=page.getByTestId("omniverse-traditions");
 const conversion=observer.getByTestId("vedic-reference-conversion");
 await conversion.getByRole("button",{name:"2000-01-01 · Moon"}).click();
 await expect(conversion).toContainText("199.470553°");
 await expect(conversion).toContainText("Libra");
 await observer.getByRole("button",{name:"Chinese calendar",exact:true}).click();
 for(const [date,element] of [["2018-02-15","Fire"],["2018-02-16","Earth"],["2026-02-16","Wood"],["2026-02-17","Fire"]]){
  await observer.getByRole("button",{name:date,exact:true}).click();
  await expect(observer.locator("[data-element-material]")).toHaveCount(1);
  await expect(observer.locator("[data-element-material]")).toHaveAttribute("data-element-material",element);
 }
 const day=observer.getByTestId("sexagenary-day-explorer");
 await expect(day).toContainText("Jia-Zi");
 await day.getByLabel("Gregorian calendar date (1901–2100)").fill("2000-01-01");
 await expect(day).toContainText("Wu-Wu");
 await day.getByLabel("Gregorian calendar date (1901–2100)").fill("");
 await expect(day).toContainText("Enter a valid date");
 await observer.getByRole("button",{name:"I Ching",exact:true}).click();
 const hex=observer.getByTestId("hexagram-observatory");
 await expect(hex.getByRole("group",{name:"Select hexagram"}).getByRole("button")).toHaveCount(64);
 await expect(hex.getByTestId("hexagram-result")).toHaveText("1 · 乾");
 await hex.getByRole("button",{name:"Line 1 · Yang",exact:true}).focus();
 await page.keyboard.press("Enter");
 await expect(hex.getByTestId("hexagram-result")).toHaveText("44 · 姤");
 for(let i=2;i<=6;i++)await hex.getByRole("button",{name:"Line "+i+" · Yang",exact:true}).click();
 await expect(hex.getByTestId("hexagram-result")).toHaveText("2 · 坤");
 await hex.getByRole("button",{name:"Reset line selection"}).click();
 await expect(hex.getByTestId("hexagram-result")).toHaveText("1 · 乾");
 await hex.getByRole("button",{name:"Hexagram 64 未濟",exact:true}).click();
 await expect(hex.getByTestId("hexagram-result")).toHaveText("64 · 未濟");
 await page.emulateMedia({reducedMotion:"reduce"});
 expect(await hex.getByTestId("omniverse-selection-pulse").evaluate(e=>getComputedStyle(e).animationName)).toBe("none");
 for(const width of [320,390,768]){
  await page.setViewportSize({width,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }
 mkdirSync("artifacts/soul-astral",{recursive:true});
 await hex.screenshot({path:"artifacts/soul-astral/"+info.project.name+"-hexagram-observatory.png",animations:"disabled"});
 expect(errors).toEqual([]);
});

test("Four Pillars workbench renders engine outputs, explicit clock choices and withheld boundaries",async({page},info)=>{
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.setContent('<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#07060b;color:#f5efe6;font-family:system-ui"><div id="candidate-root"></div></body></html>');
 await page.addStyleTag({path:"client/src/theme/soul-astral-instruments.css"});
 await page.addScriptTag({path:process.env.SOUL_ASTRAL_BUNDLE});
 const workbench=page.getByTestId("four-pillars-workbench");
 const atlas=workbench.getByTestId("four-pillars-observatory");
 const cases=workbench.getByRole("group",{name:"Four Pillars reference case"});
 const clocks=workbench.getByRole("group",{name:"Four Pillars clock"});
 const rollovers=workbench.getByRole("group",{name:"Four Pillars rollover"});
 for(const [key,value] of [["year","己卯"],["month","丁丑"],["day","甲子"],["hour","庚午"]]){
  await expect(atlas.getByTestId("pillar-"+key)).toContainText(value);
 }
 await expect(atlas.getByTestId("pillar-day-master")).toHaveText("Jia · Yang Wood");
 const counts=atlas.getByTestId("pillar-element-counts");
 await expect(counts).toBeVisible();
 expect(await counts.locator(".sco-element-count strong").allTextContents()).toEqual(["2","2","2","1","1"]);
 await atlas.getByTestId("pillar-hour").focus();
 await page.keyboard.press("Enter");
 await expect(atlas.getByTestId("pillar-hour")).toHaveAttribute("aria-pressed","true");
 await expect(atlas.getByRole("heading",{name:"庚午 · Geng–Wu"})).toBeVisible();
 await cases.getByRole("button",{name:/Li Chun/}).click();
 await expect(atlas.getByTestId("pillar-year")).toContainText("Unresolved");
 await expect(atlas.getByTestId("pillar-month")).toContainText("Unresolved");
 await expect(atlas.getByTestId("pillar-day")).toContainText("戊戌");
 await expect(atlas.getByTestId("pillar-counts-unresolved")).toBeVisible();
 await expect(counts).toHaveCount(0);
 await cases.getByRole("button",{name:/late Zi hour/}).click();
 await expect(atlas.getByTestId("pillar-day")).toContainText("甲子");
 await rollovers.getByRole("button",{name:"zi-hour",exact:true}).click();
 await expect(atlas.getByTestId("pillar-day")).toContainText("乙丑");
 await expect(atlas.getByTestId("pillar-hour")).toContainText("丙子");
 await rollovers.getByRole("button",{name:"midnight",exact:true}).click();
 await cases.getByRole("button",{name:/New York clock change/}).click();
 await expect(atlas.getByTestId("pillar-hour")).toContainText("Yin");
 await clocks.getByRole("button",{name:"apparent-solar",exact:true}).click();
 await expect(atlas.getByTestId("pillar-hour")).toContainText("Chou");
 await atlas.getByText("Calculation conventions and limitations",{exact:true}).click();
 await expect(atlas.getByText("BAZI-APPARENT-SOLAR-JIE-CANDIDATE-v1",{exact:true})).toBeVisible();
 await expect(atlas.getByText(/Apparent local time:/)).toBeVisible();
 await page.emulateMedia({reducedMotion:"reduce"});
 expect(await atlas.getByTestId("omniverse-selection-pulse").evaluate(e=>getComputedStyle(e).animationName)).toBe("none");
 for(const width of [320,390,768]){
  await page.setViewportSize({width,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }
 mkdirSync("artifacts/soul-astral",{recursive:true});
 await atlas.screenshot({path:"artifacts/soul-astral/"+info.project.name+"-four-pillars.png",animations:"disabled"});
 expect(errors).toEqual([]);
});

test("BodyGraph topology exposes both activation layers and refuses inconsistent inventory",async({page},info)=>{
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.setContent('<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#07060b;color:#f5efe6;font-family:system-ui"><div id="candidate-root"></div></body></html>');
 await page.addStyleTag({path:"client/src/theme/soul-astral-instruments.css"});
 await page.addScriptTag({path:process.env.SOUL_ASTRAL_BUNDLE});
 const fixture=page.getByTestId("hd-fixture"),atlas=fixture.getByTestId("bodygraph-constellation");
 await expect(atlas.locator('[data-testid^="hd-channel-"]')).toHaveCount(36);
 await expect(atlas.locator('[data-testid^="hd-center-"]')).toHaveCount(9);
 await expect(atlas.locator('[data-defined="true"]')).toHaveCount(1);
 const channel=atlas.getByTestId("hd-channel-1-8");
 await expect(channel).toHaveAttribute("data-defined","true");
 await expect(channel.locator("path").nth(0)).toHaveAttribute("stroke","#f1d6a1");
 await expect(channel.locator("path").nth(1)).toHaveAttribute("stroke","#dd86bc");
 await atlas.getByRole("button",{name:"Personality",exact:true}).click();
 await expect(channel.locator("path").nth(1)).toHaveAttribute("stroke","#64748e");
 await atlas.getByRole("button",{name:"Design",exact:true}).click();
 await expect(channel.locator("path").nth(0)).toHaveAttribute("stroke","#64748e");
 await expect(channel).toHaveAttribute("data-defined","true");
 await atlas.getByRole("button",{name:"Both layers",exact:true}).click();
 const centers=atlas.getByRole("group",{name:"Inspect center"});
 const gates=atlas.getByRole("group",{name:"Inspect gate"});
 const seen=new Set();
 for(const button of await centers.getByRole("button").all()){
  await button.click();
  for(const label of await gates.getByRole("button").allTextContents())seen.add(label.match(/Gate (\d+)/)?.[1]);
 }
 expect(seen.size).toBe(64);
 await centers.getByRole("button",{name:/^G\s*defined$/}).focus();
 await page.keyboard.press("Enter");
 await gates.getByRole("button",{name:/^Gate 1\s*conscious$/}).click();
 await expect(atlas.getByRole("heading",{name:"The Creative"})).toBeVisible();
 await page.emulateMedia({reducedMotion:"reduce"});
 expect(await atlas.getByTestId("omniverse-selection-pulse").evaluate(e=>getComputedStyle(e).animationName)).toBe("none");
 for(const width of [320,390,768]){
  await page.setViewportSize({width,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }
 mkdirSync("artifacts/soul-astral",{recursive:true});
 await atlas.screenshot({path:"artifacts/soul-astral/"+info.project.name+"-bodygraph.png",animations:"disabled"});
 await fixture.getByRole("button",{name:"Introduce inconsistent gate inventory"}).click();
 await expect(atlas).toHaveCount(0);
 await expect(fixture.getByRole("status")).toContainText("BodyGraph withheld");
 await fixture.getByRole("button",{name:"Restore coherent fixture"}).click();
 await expect(atlas).toBeVisible();
 expect(errors).toEqual([]);
});

test("paired crystal presentation stays categorical and drops narrowed comparison facets",async({page},info)=>{
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.setContent('<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#07060b;color:#f5efe6;font-family:system-ui"><div id="candidate-root"></div></body></html>');
 await page.addStyleTag({path:"client/src/theme/soul-astral-instruments.css"});
 await page.addScriptTag({path:process.env.SOUL_ASTRAL_BUNDLE});
 const fixture=page.getByTestId("crystal-pair-fixture"),scene=fixture.getByTestId("connection-crystal-scene");
 await expect(scene).toContainText("2 of 4 comparison themes available");
 await expect(scene.getByTestId("connection-crystal-yours")).toHaveCount(1);
 await expect(scene.getByTestId("connection-crystal-theirs")).toHaveCount(1);
 await expect(scene.getByTestId("connection-crystal-bridge")).toHaveCount(1);
 await scene.getByRole("button",{name:"Individual view"}).focus();
 await page.keyboard.press("Enter");
 await expect(scene.locator("svg[data-view]")).toHaveAttribute("data-view","separate");
 await expect(scene.getByTestId("connection-crystal-bridge")).toHaveCount(0);
 await scene.getByRole("button",{name:"Connection view"}).click();
 await expect(scene.getByTestId("connection-crystal-bridge")).toHaveCount(1);
 await fixture.getByRole("button",{name:"Fixture select Mercury"}).click();
 await expect(scene.locator('[data-slot="mercury"][data-admitted="true"]').first()).toBeVisible();
 await fixture.getByRole("button",{name:"Fixture narrow comparison"}).click();
 await expect(scene).toContainText("1 of 4 comparison themes available");
 await expect(scene.locator('[data-slot="mercury"][data-admitted="true"]')).toHaveCount(0);
 await fixture.getByRole("button",{name:"Fixture remove comparison"}).click();
 await expect(scene).toHaveCount(0);
 await fixture.getByRole("button",{name:"Fixture restore comparison"}).click();
 await expect(scene).toContainText("2 of 4 comparison themes available");
 await page.emulateMedia({reducedMotion:"reduce"});
 expect(await scene.getByTestId("omniverse-selection-pulse").evaluate(e=>getComputedStyle(e).animationName)).toBe("none");
 for(const width of [320,390,768]){
  await page.setViewportSize({width,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }
 mkdirSync("artifacts/soul-astral",{recursive:true});
 await scene.screenshot({path:"artifacts/soul-astral/"+info.project.name+"-connection-crystals.png",animations:"disabled"});
 expect(errors).toEqual([]);
});

test("optional WebGL crystal draws real pixels or explicitly restores SVG on unavailable context",async({page},info)=>{
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.setContent('<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#07060b;color:#f5efe6;font-family:system-ui"><div id="candidate-root"></div></body></html>');
 await page.addStyleTag({path:"client/src/theme/soul-astral-instruments.css"});
 await page.addScriptTag({path:process.env.SOUL_ASTRAL_BUNDLE});
 const sig=page.getByTestId("soul-signature"),status=sig.getByTestId("crystal-render-status"),mesh=sig.getByTestId("soul-crystal-mesh"),canvas=sig.getByTestId("soul-crystal-webgl");
 await expect(status).toHaveText("SVG artwork active");
 await expect(canvas).toHaveCount(0);
 const supported=await page.evaluate(()=>{try{return !!document.createElement("canvas").getContext("webgl")}catch{return false}});
 await sig.getByRole("button",{name:"WebGL preview",exact:true}).click();
 if(info.project.name==="chromium-desktop")expect(supported,"Chromium software WebGL fixture must be available").toBe(true);
 if(supported){
  await expect(status).toContainText("WebGL preview active");
  await expect(mesh).toBeHidden();
  await expect(canvas).toBeVisible();
  const read=()=>canvas.evaluate(c=>{
   const gl=c.getContext("webgl");
   if(!gl)throw Error("Missing actual rendering context");
   const pixels=new Uint8Array(c.width*c.height*4);
   gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   let hash=2166136261,visible=0;
   for(let i=0;i<pixels.length;i++){hash=Math.imul(hash^pixels[i],16777619);if(i%4===3&&pixels[i]>0)visible++;}
   return {hash,visible,error:gl.getError(),width:c.width,height:c.height};
  });
  const first=await read();
  expect(first.error).toBe(0);expect(first.visible).toBeGreaterThan(1000);expect(first.width).toBe(540);expect(first.height).toBe(540);
  await sig.getByRole("button",{name:"Quarter",exact:true}).click();
  const second=await read();expect(second.error).toBe(0);expect(second.visible).toBeGreaterThan(1000);expect(second.hash).not.toBe(first.hash);
  await page.getByRole("button",{name:"Fixture change sign"}).click();
  const third=await read();expect(third.error).toBe(0);expect(third.hash).not.toBe(second.hash);
  mkdirSync("artifacts/soul-astral",{recursive:true});
  await sig.screenshot({path:"artifacts/soul-astral/"+info.project.name+"-webgl-crystal.png",animations:"disabled"});
  const lost=await canvas.evaluate(c=>{const ext=c.getContext("webgl")?.getExtension("WEBGL_lose_context");if(!ext)return false;ext.loseContext();return true});
  if(info.project.name==="chromium-desktop")expect(lost,"Chromium context loss test must execute").toBe(true);
  if(lost){await expect(status).toContainText("WebGL context lost");await expect(mesh).toBeVisible();await expect(canvas).toBeHidden();}
 }else{
  await expect(status).toContainText("WebGL unavailable");
  await expect(mesh).toBeVisible();
  await expect(canvas).toBeHidden();
 }
 await sig.getByRole("button",{name:"SVG artwork",exact:true}).click();
 await expect(status).toHaveText("SVG artwork active");
 await expect(canvas).toHaveCount(0);
 await expect(mesh).toBeVisible();
 expect(errors).toEqual([]);
});

test("forced unavailable WebGL context never conceals the working SVG",async({page})=>{
 await page.setContent('<html><body><div id="candidate-root"></div></body></html>');
 await page.evaluate(()=>{
  const original=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(type,...args){return type==="webgl"?null:original.call(this,type,...args)};
 });
 await page.addStyleTag({path:"client/src/theme/soul-astral-instruments.css"});
 await page.addScriptTag({path:process.env.SOUL_ASTRAL_BUNDLE});
 const sig=page.getByTestId("soul-signature");
 await sig.getByRole("button",{name:"WebGL preview",exact:true}).click();
 await expect(sig.getByTestId("crystal-render-status")).toHaveText("WebGL unavailable; SVG artwork restored");
 await expect(sig.getByTestId("soul-crystal-mesh")).toBeVisible();
 await expect(sig.getByTestId("soul-crystal-webgl")).toBeHidden();
 await sig.getByRole("button",{name:"Reverse",exact:true}).click();
 await expect(sig.getByTestId("soul-crystal-mesh")).toHaveAttribute("data-view","reverse");
});

test("WebGL preview reuses linked program and buffer across camera and category changes",async({page},info)=>{
 await page.setContent('<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="candidate-root"></div></body></html>');
 // Count real WebGL operations, not simulated draws. Test instrumentation only.
 await page.evaluate(()=>{
  const counters={createProgram:0,createBuffer:0,deleteProgram:0,deleteBuffer:0,drawArrays:0,bufferData:0,bufferSubData:0};
  window.__crystalCounters=counters;
  for(const key of Object.keys(counters)){
   const original=WebGLRenderingContext.prototype[key];
   WebGLRenderingContext.prototype[key]=function(...args){counters[key]++;return original.apply(this,args);};
  }
 });
 await page.addStyleTag({path:"client/src/theme/soul-astral-instruments.css"});
 await page.addScriptTag({path:process.env.SOUL_ASTRAL_BUNDLE});
 const sig=page.getByTestId("soul-signature"),status=sig.getByTestId("crystal-render-status");
 const read=()=>page.evaluate(()=>({...window.__crystalCounters}));
 await sig.getByRole("button",{name:"WebGL preview",exact:true}).click();
 const supported=(await status.textContent()).includes("WebGL preview active");
 if(info.project.name==="chromium-desktop")expect(supported).toBe(true);
 if(!supported){await expect(status).toContainText("SVG artwork restored");return;}
 const initial=await read();expect(initial.createProgram).toBe(1);expect(initial.createBuffer).toBe(1);expect(initial.drawArrays).toBe(1);
 for(const angle of ["Quarter","Reverse","Front"])await sig.getByRole("button",{name:angle,exact:true}).click();
 await page.getByRole("button",{name:"Fixture change sign"}).click();
 const after=await read();
 expect(after.createProgram).toBe(1);expect(after.createBuffer).toBe(1);expect(after.drawArrays).toBe(5);
 expect(after.bufferData).toBe(1);expect(after.bufferSubData).toBe(4);
 await sig.getByRole("button",{name:"SVG artwork",exact:true}).click();
 const released=await read();expect(released.deleteProgram).toBe(1);expect(released.deleteBuffer).toBe(1);
 await expect(sig.getByTestId("soul-crystal-webgl")).toHaveCount(0);
});
