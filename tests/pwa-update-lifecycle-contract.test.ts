import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const generatorUrl = new URL("../scripts/generate-pwa-service-worker.mjs", import.meta.url);
const registrationUrl = new URL("../client/src/lib/registerServiceWorker.ts", import.meta.url);

test("service worker update lifecycle avoids forced mid-session takeover", async () => {
  const [generator, registration] = await Promise.all([
    readFile(generatorUrl, "utf8"),
    readFile(registrationUrl, "utf8"),
  ]);

  const installBlock = generator.match(/self\.addEventListener\("install"[\s\S]*?\n\}\);/)?.[0] ?? "";
  assert.match(installBlock, /cache\.addAll\(PRECACHE_URLS\)/);
  assert.doesNotMatch(installBlock, /self\.skipWaiting\(\)/);
  assert.match(generator, /const previousShell = shellKeys\.filter\(\(key\) => key !== CACHE_NAME\)\.slice\(-1\)/);
  assert.match(generator, /const keep = new Set\(\[CACHE_NAME, \.\.\.previousShell\]\)/);
  assert.match(generator, /if \(event\.data\?\.type === "SKIP_WAITING"\) self\.skipWaiting\(\)/);

  assert.match(registration, /registration\.waiting\?\.postMessage\(\{ type: "SKIP_WAITING" \}\)/);
  assert.match(registration, /document\.visibilityState === "hidden"/);
  assert.match(registration, /registration\.addEventListener\("updatefound"/);
  assert.match(registration, /installing\.state !== "installed"/);
});

test("native shells continue to remove browser service-worker residue", async () => {
  const registration = await readFile(registrationUrl, "utf8");
  assert.match(registration, /Capacitor\.isNativePlatform\(\)/);
  assert.match(registration, /registration\.unregister\(\)/);
  assert.match(registration, /key\.startsWith\("soulcodex-shell-"\)/);
});

import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import vm from "node:vm";

/** Execute the actual generated worker against isolated fault-injection fixtures. */
test("real generated service worker preserves good navigation and asset responses when cache maintenance fails", async () => {
  const dir = await mkdtemp(join(tmpdir(), "sc-worker-fault-"));
  try {
    const output = join(dir, "dist", "public");
    await mkdir(output, { recursive: true });
    for (const file of ["index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png"]) {
      await writeFile(join(output, file), "isolated worker test fixture");
    }
    execFileSync(process.execPath, [fileURLToPath(generatorUrl)], { cwd: dir });
    const source = await readFile(join(output, "sw.js"), "utf8");
    let cacheReadFails = false, cacheWriteFails = true, networkFails = false;
    let cached: Response | null = null;
    const warnings: string[] = [];
    const events = new Map<string, (event: any) => void>();
    const scope = "https://example.invalid/";
    const vmContext = vm.createContext({
      self: { registration: { scope }, location: { origin: new URL(scope).origin },
        addEventListener: (name: string, fn: (event: any) => void) => events.set(name, fn) },
      caches: {
        match: async () => { if (cacheReadFails) throw new Error("fixture read rejected"); return cached?.clone(); },
        open: async () => ({ put: async () => { if (cacheWriteFails) throw new Error("fixture write rejected"); } }),
      },
      fetch: async () => { if (networkFails) throw new Error("fixture offline"); return new Response("actual fixture network bytes", { status: 200 }); },
      console: { warn: (message: string) => warnings.push(message) },
      Response, URL, setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms).unref(), clearTimeout,
    });
    vm.runInContext(source, vmContext);
    function request(mode: string, destination: string, path: string) {
      let response: Promise<Response> | undefined;
      events.get("fetch")!({ request: { method: "GET", mode, destination, url: scope + path }, respondWith: (value: Promise<Response>) => { response = value; } });
      return response;
    }
    const nav = await request("navigate", "document", "profile/local-fixture")!;
    assert.equal(nav.status, 200, "cache write failure must not turn a good network navigation into a 503");
    assert.equal(await nav.text(), "actual fixture network bytes");
    cacheReadFails = true;
    const asset = await request("cors", "script", "assets/fixture.js")!;
    assert.equal(asset.status, 200, "cache access failure must not suppress a usable network resource");
    assert.equal(await asset.text(), "actual fixture network bytes");
    assert.ok(warnings.length >= 2, "cache unavailability is not hidden");
    networkFails = true; cacheReadFails = false; cacheWriteFails = false;
    cached = new Response("previously cached shell", { status: 200 });
    assert.equal(await (await request("navigate", "document", "profile/local-fixture")!).text(), "previously cached shell");
    cached = null;
    assert.equal((await request("navigate", "document", "profile/local-fixture")!).status, 503);
    assert.equal(request("cors", "", "api/private"), undefined, "private API traffic must bypass the shell cache");
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test("8K cinematic art is packaged, version-bound and fetched only on demand, never in the offline shell install", async () => {
  const dir = await mkdtemp(join(tmpdir(), "sc-worker-cinema-"));
  try {
    const output = join(dir, "dist", "public");
    const assets = join(output, "assets");
    await mkdir(assets, { recursive: true });
    for (const file of ["index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png"]) {
      await writeFile(join(output, file), "isolated shell fixture");
    }
    const optional = "cosmic-vista-8k-abc_123.webp";
    const fallback = "cosmic-vista-abc_123.webp";
    await writeFile(join(assets, optional), "isolated optional image fixture v1");
    await writeFile(join(assets, fallback), "isolated fallback image fixture");
    await writeFile(join(assets, "arbitrary-large-8k-abc.webp"), "unrelated fixture");
    const generate = () => execFileSync(process.execPath, [fileURLToPath(generatorUrl)], { cwd: dir });
    generate();
    const source = await readFile(join(output, "sw.js"), "utf8");
    const events = new Map<string, (event: any) => void>();
    const installed: string[] = [];
    const fetches: string[] = [];
    const stored: string[] = [];
    const scope = "https://example.invalid/";
    vm.runInContext(source, vm.createContext({
      self: { registration: { scope }, location: { origin: new URL(scope).origin },
        addEventListener: (name: string, fn: (event: any) => void) => events.set(name, fn) },
      caches: {
        match: async () => undefined,
        open: async () => ({ addAll: async (urls: string[]) => installed.push(...urls),
          put: async (request: { url: string }) => stored.push(request.url) }),
      },
      fetch: async (request: { url: string }) => { fetches.push(request.url); return new Response("actual fixture image bytes"); },
      console, Response, URL, setTimeout, clearTimeout,
    }));
    let install: Promise<unknown> | undefined;
    events.get("install")!({ waitUntil: (promise: Promise<unknown>) => { install = promise; } });
    await install;
    assert.ok(installed.includes(`${scope}assets/${fallback}`), "offline fallback must remain available");
    assert.ok(installed.includes(`${scope}assets/arbitrary-large-8k-abc.webp`), "unrelated assets must not be silently excluded");
    assert.ok(!installed.includes(`${scope}assets/${optional}`), "8K bytes must not be prefetched");
    assert.deepEqual(fetches, []);
    const url = `${scope}assets/${optional}`;
    let response: Promise<Response> | undefined;
    events.get("fetch")!({ request: { method: "GET", mode: "cors", destination: "image", url },
      respondWith: (promise: Promise<Response>) => { response = promise; } });
    assert.ok(response, "explicit high-resolution image requests must still work");
    assert.equal(await (await response).text(), "actual fixture image bytes");
    assert.deepEqual(fetches, [url]);
    assert.deepEqual(stored, [url]);
    // Optional asset changes still alter the full payload version; they do not
    // silently reuse a version established with different packaged bytes.
    await writeFile(join(assets, optional), "isolated optional image fixture v2");
    generate();
    const successor = await readFile(join(output, "sw.js"), "utf8");
    assert.notEqual(successor.match(/const CACHE_NAME = CACHE_PREFIX \+ (.*);/)?.[1],
      source.match(/const CACHE_NAME = CACHE_PREFIX \+ (.*);/)?.[1]);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
