import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { readFile } from "node:fs/promises";

test("native store builds cannot register the browser PWA service worker", async () => {
  const source = await readFile("client/src/lib/registerServiceWorker.ts", "utf8");
  const nativeGuard = source.indexOf("Capacitor.isNativePlatform()");
  const registerCall = source.indexOf("navigator.serviceWorker\n      .register");

  assert.ok(nativeGuard >= 0, "native platform guard is missing");
  assert.ok(registerCall > nativeGuard, "service worker register path must occur after the native early-return guard");
  assert.match(source, /getRegistrations\(\)/);
  assert.match(source, /registration\.unregister\(\)/);
  assert.match(source, /key\.startsWith\("soulcodex-shell-"\)/);
  assert.match(source, /return;\s*}\s*\n\s*if \(!\("serviceWorker" in navigator\)\)/);
  assert.match(source, /document\.readyState === "complete"/);
  assert.match(source, /window\.addEventListener\("load", callback, \{ once: true \}\)/);
  assert.match(source, /whenWindowLoaded\(\(\) => \{/);
});

test("iOS hotfix metadata is a fresh App Store version/build", async () => {
  const [plist, project] = await Promise.all([
    readFile("ios/App/App/Info.plist", "utf8"),
    readFile("ios/App/App.xcodeproj/project.pbxproj", "utf8"),
  ]);

  assert.match(plist, /<key>CFBundleShortVersionString<\/key>\s*<string>4\.1\.3<\/string>/);
  assert.match(plist, /<key>CFBundleVersion<\/key>\s*<string>4000017<\/string>/);
  assert.match(project, /MARKETING_VERSION = 4\.1\.3;/);
  assert.match(project, /CURRENT_PROJECT_VERSION = 4000017;/);
  assert.match(project, /PRODUCT_BUNDLE_IDENTIFIER = app\.soulcodex\.ios;/);
});


test("pre-paint dialogs are scheme-independent and restored after React mounts", async () => {
  const [html, main] = await Promise.all([
    readFile("client/index.html", "utf8"),
    readFile("client/src/appEntry.tsx", "utf8"),
  ]);

  assert.doesNotMatch(html, /location\.protocol === "capacitor:"/);
  assert.match(html, /window\.__SOULCODEX_NATIVE_DIALOGS__ = \{/);
  assert.match(html, /window\.alert = function \(\) \{\};/);
  assert.match(html, /window\.confirm = function \(\) \{ return false; \};/);
  assert.match(html, /window\.prompt = function \(\) \{ return null; \};/);
  assert.match(main, /window\.alert = nativeDialogs\.alert/);
  assert.match(main, /window\.confirm = nativeDialogs\.confirm/);
  assert.match(main, /window\.prompt = nativeDialogs\.prompt/);
});


test("tiny bootstrap dynamically loads the React application before the heavy graph", async () => {
  const source = await readFile("client/src/main.tsx", "utf8");
  assert.doesNotMatch(source, /from "react"/);
  assert.doesNotMatch(source, /from "\.\/App"/);
  assert.match(source, /import\("\.\/appEntry"\)/);
  assert.match(source, /soulcodexModule = "bootstrap"/);
  assert.match(source, /app-module-load/);
});

test("secondary routes are lazy so home first paint does not evaluate the whole product", async () => {
  const source = await readFile("client/src/App.tsx", "utf8");
  assert.match(source, /lazyRoute\(\(\) => import\("\.\/pages\/offline-profile"\), "offline-profile"\)/);
  assert.match(source, /lazyRoute\(\(\) => import\("\.\/pages\/AstrologyAtlasPage"\), "astrology-atlas"\)/);
  assert.match(source, /lazyRoute\(\(\) => import\("\.\/pages\/CompatibilityRoute"\), "compatibility"\)/);
  assert.match(source, /route_chunk_timeout/);
  assert.match(source, /<Suspense fallback=/);
});


test("legacy P12 input is normalized without exporting legacy encryption or logging its password", async () => {
  const workflow = await readFile(".github/workflows/ios-4.0.2-native-load-hotfix.yml", "utf8");
  assert.match(workflow, /umask 077/);
  assert.equal((workflow.match(/openssl pkcs12 -legacy -in "\$P12" -passin env:IOS_CERTIFICATE_PASSWORD/g) || []).length, 2);
  assert.match(workflow, /openssl pkcs12 -export -in "\$LEAF" -inkey "\$KEY" -out "\$MODERN_P12" -passout env:IOS_CERTIFICATE_PASSWORD/);
  assert.match(workflow, /rm -f "\$KEY"/);
  assert.doesNotMatch(workflow, /pkcs12 -export -legacy/);
});

const swift = readFileSync("ios/App/App/SoulCodexBridgeViewController.swift", "utf8");
const source = swift.split('let source = """')[1].split('"""')[0];

function probe(text: string, height: number, channel = true) {
  const root = { innerText: text, getBoundingClientRect: () => ({ height }) };
  const messages: string[] = [];
  const jobs: Array<() => void> = [];
  const enqueue = (fn: () => void) => jobs.push(fn);
  runInNewContext(source, {
    document: { getElementById: (id: string) => id === "root" ? root : null },
    window: { webkit: { messageHandlers: channel ? {
      soulCodexDocumentPaint: { postMessage: (value: string) => messages.push(value) },
    } : {} } },
    requestAnimationFrame: enqueue, setTimeout: enqueue,
  });
  return { root, messages, jobs, tick: () => jobs.shift()?.() };
}

test("native cover hands off only after two frames and a non-empty layout", () => {
  const p = probe("Opening your Codex", 650);
  p.tick();
  assert.deepEqual(p.messages, []);
  p.tick();
  assert.deepEqual(p.messages, ["paint"]);
  assert.equal(p.jobs.length, 0);
});

test("late content and the existing error UI remain reachable", () => {
  const p = probe(" ", 650);
  p.tick(); p.tick();
  assert.deepEqual(p.messages, []);
  p.root.innerText = "Unable to open. Try again.";
  p.tick();
  assert.deepEqual(p.messages, ["paint"]);
});

test("zero layout cannot signal success and polling is bounded", () => {
  const p = probe("Opening", 0);
  for (let i = 0; i < 70; i++) p.tick();
  assert.deepEqual(p.messages, []);
  assert.equal(p.jobs.length, 0);
  assert.equal(probe("Already mounted", 600, false).jobs.length, 0);
  assert.match(swift, /afterDelay: 12/);
  assert.match(swift, /self\?\.loadWebView\(\)/);
  assert.match(swift, /forMainFrameOnly: true, in: \.defaultClient/);
});
