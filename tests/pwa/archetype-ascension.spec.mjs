import { readFile } from "node:fs/promises";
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
  // The narrower draft intentionally does not expose the unqualified native-file
  // route. The strict file-picker regression and independent WebKit diagnostic
  // remain in #783, at 778f1e0; this acceptance proves the supported paste scope.
  await expect(panel.locator('input[type="file"]')).toHaveCount(0);
  await expect(panel).toContainText("Direct file selection is not available here.");
  const consent=panel.getByRole("checkbox",{name:/I confirm this private history is mine/});
  const input=panel.getByLabel("Paste private timeline JSON");
  const commit=panel.getByRole("button",{name:"Import pasted history",exact:true});
  await expect(input).toBeDisabled();
  await expect(commit).toBeDisabled();
  for(const [value,message] of [["{}","Unsupported history file."],[" ".repeat(96_001),"History file too large."],["é".repeat(48_001),"History file too large."],["{}","Unsupported history file."]]){
    await consent.check();
    await expect(input).toBeEnabled();
    await input.fill(value);
    await commit.click();
    await expect(panel).toContainText(message);
    await expect(panel.getByRole("button",{name:"Export private timeline"})).toHaveCount(0);
    await expect(input).toHaveValue("");
    await expect(input).toBeDisabled();
    await expect(consent).not.toBeChecked();
  }
  await consent.check();
  // These are the exact bytes from this actual download, not a canned result.
  await input.fill(bytes.toString("utf8"));
  await commit.click();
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

// Separate acceptance test: a native browser file read failure cannot mask or
// skip the user-mediated, consent-bound local paste alternative.
test("private history paste is consent-bound, offline and rejects invalid records", async ({ page, context })=>{
  await page.goto("/tools");
  const panel=page.getByTestId("archetype-ascension");
  await expect(panel).toBeVisible();
  const before=await page.evaluate(()=>Object.entries(localStorage));
  await context.setOffline(true);
  await expect(panel.locator('input[type="file"]')).toHaveCount(0);
  const consent=panel.getByRole("checkbox",{name:/I confirm this private history is mine/});
  const input=panel.getByLabel("Paste private timeline JSON");
  const commit=panel.getByRole("button",{name:"Import pasted history",exact:true});
  await expect(input).toBeDisabled();
  await expect(commit).toBeDisabled();
  await consent.check();
  await input.fill("discard on consent revocation");
  await consent.uncheck();
  await expect(input).toHaveValue("");
  await expect(input).toBeDisabled();
  await expect(commit).toBeDisabled();
  await expect(panel.getByRole("button",{name:"Export private timeline"})).toHaveCount(0);
  await consent.check();
  await input.fill("{}");
  await commit.click();
  await expect(panel).toContainText("Unsupported history file.");
  await expect(input).toHaveValue("");
  await expect(consent).not.toBeChecked();
  await expect(commit).toBeDisabled();
  await expect(panel.getByRole("button",{name:"Export private timeline"})).toHaveCount(0);
  // Synthetic fixture, not a real user or independent evidence of the rubric.
  const fixture={format:"SOUL-ASCENSION-HISTORY-v1",entries:[{assessedAt:"2025-01-01T00:00:00.000Z",version:"SOUL-ASCENSION-v2",sign:"Scorpio",status:"stage",stage:"Embodiment",contexts:["Relationships","Responsibilities","Personal life","Emotional life"].map(label=>({label,stage:"Embodiment"}))}]};
  await consent.check();
  await input.fill(JSON.stringify(fixture));
  await commit.click();
  await expect(panel).toContainText("Imported self-reported history");
  await expect(panel.getByRole("button",{name:"Export private timeline"})).toBeVisible();
  await expect(panel).toContainText("Phoenix");
  expect(await page.evaluate(()=>Object.entries(localStorage))).toEqual(before);
  await panel.getByRole("button",{name:"Clear timeline",exact:true}).click();
  await expect(panel.getByRole("button",{name:"Export private timeline"})).toHaveCount(0);
  await expect(consent).not.toBeChecked();
  await expect(input).toHaveValue("");
  await expect(commit).toBeDisabled();
});
