import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { test, expect } from "@playwright/test";

// Diagnostic only: independent of the application, its state, consent handlers,
// service worker and history parser. These bytes are a disclosed synthetic fixture.
const FIXTURE = '{"fixture":"local-file-probe","unicode":"é"}\n';
const PATH = "/__ascension_native_file_probe__.html";
const HTML = '<!doctype html><html><body><label for="f">Local fixture</label><input id="f" type="file" accept="application/json"></body></html>';

async function readMatrix(page) {
  return page.evaluate(async (expected) => {
    const file = document.querySelector('input[type="file"]').files[0];
    const synthetic = new Blob([expected], { type:"application/json" });
    function fileReader(blob) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error || new Error("FileReader error"));
        reader.onabort = () => reject(new Error("FileReader aborted"));
        reader.readAsText(blob, "UTF-8");
      });
    }
    async function observe(read) {
      let timer;
      try {
        const value = await Promise.race([read(), new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error("Read timed out")), 4000);
        })]);
        return { ok: value === expected, exactBytes: value === expected, characters: typeof value === "string" ? value.length : null };
      } catch (error) {
        return { ok:false, name:error?.name || "Error", message:String(error?.message || error) };
      } finally { clearTimeout(timer); }
    }
    async function inspect(blob) {
      if (!blob) return { missing:true };
      return {
        size:blob.size,
        fileReader:await observe(() => fileReader(blob)),
        blobText:await observe(() => blob.text()),
        arrayBuffer:await observe(async () => new TextDecoder("utf-8", { fatal:true }).decode(await blob.arrayBuffer())),
      };
    }
    return { online:navigator.onLine, native:await inspect(file), synthetic:await inspect(synthetic) };
  }, FIXTURE);
}

test("bare native-file read matrix distinguishes local reads from HTTP availability", async ({page,context}, testInfo) => {
  const filePath = testInfo.outputPath("native-file-probe.json");
  await mkdir(dirname(filePath), { recursive:true });
  await writeFile(filePath, FIXTURE, "utf8");
  // Fulfill only a local minimal HTML fixture at the application's origin. No app
  // script, worker, remote origin or history code is loaded in this context.
  await page.route(`**${PATH}`, route => route.fulfill({ status:200, contentType:"text/html", body:HTML }), { times:1 });
  await page.goto(PATH);
  const input = page.getByLabel("Local fixture");
  await expect(input).toBeVisible();
  const reports=[];
  let denied=0;
  const denyHTTP=async route => { denied++; await route.abort("internetdisconnected"); };
  async function phase(name) {
    const http=await page.evaluate(async (label) => {
      try {
        const response=await fetch(`/manifest.webmanifest?nativeProbe=${encodeURIComponent(label)}`, { cache:"no-store" });
        return { ok:response.ok, status:response.status };
      } catch(error) { return { ok:false, name:error?.name || "Error", message:String(error?.message || error) }; }
    }, name);
    await input.setInputFiles(filePath);
    reports.push({ phase:name, http, ...(await readMatrix(page)) });
    // Clear only after all three native reads and all three controls have settled.
    await input.setInputFiles([]);
  }
  try {
    await phase("normal");
    await context.route(/^https?:\/\//, denyHTTP);
    await phase("http-denied");
    await context.unroute(/^https?:\/\//, denyHTTP);
    await context.setOffline(true);
    await phase("emulated-offline");
    await context.setOffline(false);
    await phase("recovered");
  } finally {
    await context.setOffline(false);
    await context.unroute(/^https?:\/\//, denyHTTP);
    const receipt={ browser:testInfo.project.name, fixtureBytes:Buffer.byteLength(FIXTURE), deniedHttpRequests:denied, reports };
    const json=JSON.stringify(receipt,null,2);
    await testInfo.attach("native-file-read-matrix", { body:json, contentType:"application/json" });
    console.log(`NATIVE_FILE_MATRIX ${JSON.stringify(receipt)}`);
  }
  // Never turn the measurement into a green gate if a local read failed. Soft
  // assertions preserve every phase's evidence even when one or more are red.
  expect(reports.map(report=>report.phase)).toEqual(["normal","http-denied","emulated-offline","recovered"]);
  expect(denied, "HTTP deny control actually intercepted a request").toBeGreaterThan(0);
  for (const [index,report] of reports.entries()) {
    expect.soft(report.http.ok, `${report.phase}: HTTP control`).toBe(index===0 || index===3);
    for (const kind of ["native","synthetic"]) {
      expect.soft(report[kind].size, `${report.phase}: ${kind} byte size`).toBe(Buffer.byteLength(FIXTURE));
      for (const method of ["fileReader","blobText","arrayBuffer"]) {
        expect.soft(report[kind][method]?.ok, `${report.phase}: ${kind} ${method} returned exact fixture`).toBe(true);
      }
    }
  }
});
