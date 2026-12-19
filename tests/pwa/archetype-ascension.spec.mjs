import { test, expect } from "@playwright/test";

test("private assessment computes creature from recent responses and clears safely", async ({ page, context }) => {
  await page.setViewportSize({width:320,height:800});
  await page.goto("/tools");
  const panel = page.getByTestId("archetype-ascension");
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("button",{name:"Next",exact:true})).toBeDisabled();
  await panel.getByLabel("Symbolic zodiac family (optional)").selectOption("Scorpio");
  await expect(panel).toContainText("Scorpion");
  await expect(panel).toContainText("Phoenix");
  const before = await page.evaluate(()=>Object.entries(localStorage));
  await context.setOffline(true);
  for(let i=0;i<21;i++){
    const reverse=[1,4,7,10,13,16,19].includes(i);
    await panel.getByRole("radio",{name:reverse?"Never or almost never":"Almost every time",exact:true}).check();
    await panel.getByRole("button",{name:i===20?"Reveal current expression":"Next",exact:true}).click();
  }
  const result=panel.getByTestId("ascension-result");
  await expect(result.getByRole("heading",{name:"Phoenix",exact:true})).toBeVisible();
  await expect(result).toContainText("21 of 21");
  await panel.getByLabel("Symbolic zodiac family (optional)").selectOption("Capricorn");
  await expect(result.getByRole("heading",{name:"Earth Dragon",exact:true})).toBeVisible();
  await panel.getByLabel("Symbolic zodiac family (optional)").selectOption("");
  await expect(result.getByRole("heading",{name:"Embodiment — animal not selected",exact:true})).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(await page.evaluate(()=>Object.entries(localStorage))).toEqual(before);
  await panel.getByRole("button",{name:"Clear and retake"}).click();
  await expect(panel.getByRole("button",{name:"Next",exact:true})).toBeDisabled();
  for(let i=0;i<21;i++){
    await panel.getByRole("radio",{name:"No opportunity / cannot judge",exact:true}).check();
    await panel.getByRole("button",{name:i===20?"Reveal current expression":"Next",exact:true}).click();
  }
  await expect(panel.getByRole("heading",{name:"Not enough evidence",exact:true})).toBeVisible();
  await expect(panel.getByTestId("ascension-result")).toContainText("0 of 21");
});
