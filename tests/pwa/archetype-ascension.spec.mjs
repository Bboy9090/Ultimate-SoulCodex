import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { test, expect } from "@playwright/test";

async function answerQuestion(panel, index, label) {
  // Require the exact next question and total before interacting. A skipped,
  // repeated, or remounted question fails rather than yielding a false result.
  await expect(panel.getByText(new RegExp(`^Question ${index + 1} of 28 · `))).toBeVisible();
  const radio = panel.getByRole("group").getByRole("radio", {name: label, exact: true});
  await radio.check();
  await expect(radio).toBeChecked();
  await expect(panel.getByText(`Question ${index + 1} of 28 · ${index + 1} answered`, {exact: true})).toBeVisible();
  const next = panel.getByRole("button", {name: index === 27 ? "Reveal current expression" : "Next", exact: true});
  await expect(next).toBeEnabled();
  await next.click();
  if(index < 27) await expect(panel.getByText(`Question ${index + 2} of 28 · ${index + 1} answered`, {exact: true})).toBeVisible();
}
test("private assessment computes creature from recent responses and clears safely", async ({ page, context }, testInfo) => {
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
    await answerQuestion(panel, i, reverse ? "Never or almost never" : "Almost every time");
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
  await expect(panel.getByRole("button",{name:"Add this check-in to private timeline"})).toBeEnabled();
  await expect(panel.getByLabel("Import timeline JSON")).toBeDisabled();
  // Real regular files, not synthetic in-memory FilePayloads: exercise the
  // same native file chooser/read boundary a user uses, including offline WebKit.
  const invalidPath=testInfo.outputPath("invalid-history.json");
  const oversizedPath=testInfo.outputPath("oversized-history.json");
  const historyPath=testInfo.outputPath("exported-history.json");
  await mkdir(dirname(invalidPath),{recursive:true});
  await writeFile(invalidPath,"{}");
  await writeFile(oversizedPath,Buffer.alloc(96_001,32));
  await writeFile(historyPath,bytes);
  const consent=panel.getByRole("checkbox",{name:/I confirm this private history file/});
  const input=panel.getByLabel("Import timeline JSON");
  for(const [path,message] of [[invalidPath,"Unsupported history file."],[oversizedPath,"History file too large."],[invalidPath,"Unsupported history file."]]){
    await consent.check();
    await expect(input).toBeEnabled();
    await input.setInputFiles(path);
    await expect(panel).toContainText(message);
    await expect(panel.getByRole("button",{name:"Export private timeline"})).toHaveCount(0);
    await expect(input).toBeDisabled();
    await expect(consent).not.toBeChecked();
  }
  await consent.check();
  await input.setInputFiles(historyPath);
  await expect(panel).toContainText("Imported self-reported history");
  await expect(panel.getByRole("button",{name:"Export private timeline"})).toBeVisible();
  expect(await page.evaluate(()=>Object.entries(localStorage))).toEqual(before);
  await panel.getByRole("button",{name:"Clear timeline"}).click();
  await panel.getByRole("button",{name:"Clear and retake"}).click();
  await expect(panel.getByRole("button",{name:"Next",exact:true})).toBeDisabled();
  for(let i=0;i<28;i++){
    await answerQuestion(panel, i, "No opportunity / cannot judge");
  }
  await expect(panel.getByRole("heading",{name:"Not enough evidence",exact:true})).toBeVisible();
  await expect(panel.getByTestId("ascension-result")).toContainText("0 of 28");
});
