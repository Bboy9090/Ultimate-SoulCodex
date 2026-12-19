import { readFile } from "node:fs/promises";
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
  for(let i=0;i<28;i++){
    const reverse=[1,4,7,10,13,16,19,22,25].includes(i);
    await panel.getByRole("radio",{name:reverse?"Never or almost never":"Almost every time",exact:true}).check();
    await panel.getByRole("button",{name:i===27?"Reveal current expression":"Next",exact:true}).click();
  }
  const result=panel.getByTestId("ascension-result");
  await expect(result.getByRole("heading",{name:"Phoenix",exact:true})).toBeVisible();
  await expect(result).toContainText("28 of 28");
  await panel.getByLabel("Symbolic zodiac family (optional)").selectOption("Capricorn");
  await expect(result.getByRole("heading",{name:"Earth Dragon",exact:true})).toBeVisible();
  await panel.getByLabel("Symbolic zodiac family (optional)").selectOption("");
  await expect(result.getByRole("heading",{name:"Embodiment — animal not selected",exact:true})).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(await page.evaluate(()=>Object.entries(localStorage))).toEqual(before);
  await panel.getByRole("button",{name:"Add this check-in to private timeline"}).click();
  await expect(panel.getByRole("button",{name:"Export private timeline"})).toBeVisible();
  await expect(panel).toContainText("Suggested next voluntary check-in:");
  const [download]=await Promise.all([page.waitForEvent("download"),panel.getByRole("button",{name:"Export private timeline"}).click()]);
  const file=await download.path();
  const bytes=await readFile(file);
  const parsed=JSON.parse(bytes.toString());
  expect(parsed.entries).toHaveLength(1);
  expect(parsed.entries[0].stage).toBe("Embodiment");
  expect(parsed.entries[0]).not.toHaveProperty("answers");
  expect(parsed.entries[0]).not.toHaveProperty("profileId");
  await panel.getByRole("button",{name:"Clear timeline"}).click();
  await expect(panel.getByRole("button",{name:"Export private timeline"})).toHaveCount(0);
  await expect(panel.getByLabel("Import timeline JSON")).toBeDisabled();
  await panel.getByRole("checkbox",{name:/I confirm this private history file/}).check();
  await panel.getByLabel("Import timeline JSON").setInputFiles({name:"history.json",mimeType:"application/json",buffer:bytes});
  await expect(panel).toContainText("Imported self-reported history");
  await expect(panel.getByRole("button",{name:"Export private timeline"})).toBeVisible();
  await panel.getByRole("button",{name:"Clear timeline"}).click();
  await panel.getByRole("button",{name:"Clear and retake"}).click();
  await expect(panel.getByRole("button",{name:"Next",exact:true})).toBeDisabled();
  for(let i=0;i<28;i++){
    await panel.getByRole("radio",{name:"No opportunity / cannot judge",exact:true}).check();
    await panel.getByRole("button",{name:i===27?"Reveal current expression":"Next",exact:true}).click();
  }
  await expect(panel.getByRole("heading",{name:"Not enough evidence",exact:true})).toBeVisible();
  await expect(panel.getByTestId("ascension-result")).toContainText("0 of 28");
});
