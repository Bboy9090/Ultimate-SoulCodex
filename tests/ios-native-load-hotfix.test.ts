import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";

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

// Independent readiness probe: these are isolated DOM fixtures, not native runtime proof.
const readinessSource = swift.split('let readinessSource = """')[1].split('"""')[0];

function readinessProbe(options: {
  boot?: string;
  module?: string;
  path?: string;
  visibility?: string;
  shell?: boolean;
  error?: boolean;
  status?: boolean;
  heading?: boolean;
  input?: boolean;
  action?: boolean;
  homeAction?: boolean;
  disabled?: boolean;
  hidden?: boolean;
  zero?: boolean;
} = {}) {
  const state = { boot: "ready", module: "loaded", path: "/create", visibility: "visible",
    shell: false, error: false, status: false, heading: true, input: true,
    action: true, homeAction: false, disabled: false, hidden: false, zero: false, ...options };
  const parent = {
    parentElement: null,
    get hidden() { return state.hidden; },
    getAttribute: () => null,
  };
  const element = {
    parentElement: parent, hidden: false,
    get disabled() { return state.disabled; },
    getAttribute: () => null,
    getBoundingClientRect: () => ({ width: state.zero ? 0 : 200, height: 44 }),
  };
  const main = {
    getAttribute: (key: string) => key === "role" && state.status ? "status" : null,
    querySelector: (selector: string) => {
      const elements: Record<string, typeof element | null> = {
        "h1": state.heading ? element : null,
        'form [data-testid="input-name"]': state.input ? element : null,
        'form [data-testid="button-onboarding-next"]': state.action ? element : null,
        "a.sc-button-primary[href]": state.homeAction ? element : null,
      };
      return elements[selector] ?? null;
    },
  };
  const messages: string[] = [];
  const jobs: Array<() => void> = [];
  const enqueue = (job: () => void) => jobs.push(job);
  runInNewContext(readinessSource, {
    document: {
      get visibilityState() { return state.visibility; },
      documentElement: { dataset: {
        get soulcodexBoot() { return state.boot; },
        get soulcodexModule() { return state.module; },
      } },
      getElementById: (id: string) =>
        (id === "soulcodex-boot-shell" && state.shell) ||
        (id === "soulcodex-boot-retry" && state.error) ? {} : null,
      querySelector: (selector: string) => selector === "#main-content main" ? main : null,
    },
    window: {
      location: { get pathname() { return state.path; } },
      webkit: { messageHandlers: { soulCodexApplicationReady: {
        postMessage: (value: string) => messages.push(value),
      } } },
    },
    getComputedStyle: () => ({ display: "block", visibility: "visible", opacity: "1" }),
    requestAnimationFrame: enqueue, setTimeout: enqueue,
  });
  return { state, messages, jobs, tick: () => jobs.shift()?.() };
}

test("native opening cover and HTML loading or error shell never count as application ready", () => {
  for (const opts of [
    { boot: "pending" }, { module: "bootstrap" }, { module: "failed" },
    { shell: true }, { error: true }, { status: true }, { heading: false },
    { action: false }, { input: false }, { disabled: true }, { hidden: true },
    { zero: true }, { visibility: "hidden" }, { path: "/diagnostics" },
  ]) {
    const p = readinessProbe(opts);
    for (let i = 0; i < 70; i++) p.tick();
    assert.deepEqual(p.messages, [], JSON.stringify(opts));
    assert.equal(p.jobs.length, 0, "polling must remain bounded");
  }
});

test("main-frame application readiness waits for two frames and actual onboarding controls", () => {
  const p = readinessProbe({ boot: "pending", action: false });
  p.tick(); p.tick();
  assert.deepEqual(p.messages, []);
  p.state.boot = "ready"; p.state.action = true;
  p.tick();
  assert.deepEqual(p.messages, ["onboarding"]);
  assert.equal(p.jobs.length, 0);
});

test("returning home readiness requires an actual primary action, not a heading alone", () => {
  const p = readinessProbe({ path: "/", homeAction: false });
  p.tick(); p.tick();
  assert.deepEqual(p.messages, []);
  p.state.homeAction = true; p.tick();
  assert.deepEqual(p.messages, ["home"]);
  assert.equal(p.jobs.length, 0);
});

test("native release workflow requires app readiness in addition to both actual screenshots", async () => {
  const workflow = await readFile(".github/workflows/ios-4.0.2-native-load-hotfix.yml", "utf8");
  assert.match(swift, /guard superview == nil, let route = pendingReadyRoute else/);
  assert.match(swift, /SOULCODEX_NATIVE_APPLICATION_READY route=%@/);
  assert.match(workflow, /SIMULATOR_APPLICATION_NOT_READY_AT_FIRST_PAINT/);
  assert.match(workflow, /SIMULATOR_READINESS_LOG_UNAVAILABLE/);
  assert.match(workflow, /time\.sleep\(12\)/);
  assert.match(workflow, /if bright < 80/);
  assert.match(workflow, /verify-first-paint\.swift" ios-4\.1\.0-launch\.png/);
  assert.match(workflow, /verify-first-paint\.swift" ios-ready-application\.png/);
  assert.match(workflow, /simulator-readiness\.txt/);
  assert.match(workflow, /needs: simulator-launch/);
});


test("native production payloads must prove the exact startup preload graph before packaging", async () => {
  const [store, native] = await Promise.all([
    readFile(".github/workflows/store-4.0.0-release.yml", "utf8"),
    readFile(".github/workflows/ios-4.0.2-native-load-hotfix.yml", "utf8"),
  ]);
  const command = "node --experimental-vm-modules scripts/verify-native-entry-preload.mjs dist/public";
  assert.equal(store.split(command).length - 1, 3);
  assert.equal(native.split(command).length - 1, 2);
  assert.ok(store.indexOf(command) < store.indexOf("Generate release receipt"));
  assert.ok(native.indexOf(command) < native.indexOf("Build simulator app"));
  assert.ok(native.lastIndexOf(command) < native.indexOf("Resolve Swift packages"));
});

test("simulator screenshot failures retain independent diagnostics and remain fail-closed", async () => {
  const workflow = await readFile(".github/workflows/ios-4.0.2-native-load-hotfix.yml", "utf8");
  const start = workflow.indexOf('          screenshot = pathlib.Path("ios-4.1.0-launch.png")');
  const end = workflow.indexOf("\n          PY", start);
  assert.ok(start >= 0 && end > start);
  const block = workflow.slice(start, end).split("\n").map(line => line.slice(10)).join("\n");
  // Execute only the actual source evidence gate under isolated, synthetic command/path fixtures.
  // These outcomes are not simulator acceptance.
  const fixture = String.raw`
import re,types,contextlib,io,sys
source=sys.stdin.read()
code=compile(source,"candidate-bounded-probe","exec")
def case(name,shot_mode="ok",runtime="ready",readyshot="ok",expected=None):
    files={}; calls=[]
    class Path:
        def __init__(self,p): self.p=p
        def __str__(self): return self.p
        def exists(self): return self.p in files
        def stat(self): return types.SimpleNamespace(st_size=len(files[self.p]))
        def write_text(self,t,encoding): files[self.p]=t
    def run(args,timeout=30,check=True):
        if "screenshot" in args:
            p=args[-1]; mode=shot_mode if p=="ios-4.1.0-launch.png" else readyshot
            calls.append(p)
            if mode in ("ok","timeout_with_png"): files[p]="P"*15000
            if mode in ("timeout","timeout_with_png"): raise SystemExit("COMMAND_TIMEOUT")
            if mode=="nonzero": raise SystemExit("COMMAND_FAILED(1)")
            return types.SimpleNamespace(returncode=0)
        assert "log" in args and timeout==45 and not check
        calls.append("runtime")
        if runtime=="timeout": raise SystemExit("COMMAND_TIMEOUT")
        value={"ready":"SOULCODEX_NATIVE_APPLICATION_READY route=onboarding",
               "fatal":"fatal error", "blank":"Making the view blank because of a JS prompt before the first paint",
               "no_ready":"Launching", "nonzero":"unavailable"}[runtime]
        return types.SimpleNamespace(stdout=value,stderr="",returncode=1 if runtime=="nonzero" else 0)
    log=io.StringIO()
    err=None
    with contextlib.redirect_stdout(log):
        try: exec(code,{"pathlib":types.SimpleNamespace(Path=Path),"re":re,"run":run,"udid":"fixture"})
        except SystemExit as e: err=str(e)
    assert err==expected,(name,err,expected)
    assert calls[:2]==["ios-4.1.0-launch.png","runtime"],(name,calls)
    assert "ios-4.1.0-runtime.log" in files,(name,files)
    if not expected: assert "passed." in log.getvalue() and "ios-ready-application.png" in files
    else: assert "passed." not in log.getvalue()
    if shot_mode!="ok":
        assert "INITIAL_SCREENSHOT_GATE_FAILED" in log.getvalue()
    print("PASS",name,err or "all existing evidence gates passed",calls)
for x in [
 {"name":"positive"},
 {"name":"timeout with complete PNG","shot_mode":"timeout_with_png","expected":"INITIAL_SCREENSHOT_GATE_FAILED: COMMAND_TIMEOUT"},
 {"name":"timeout without PNG","shot_mode":"timeout","expected":"INITIAL_SCREENSHOT_GATE_FAILED: COMMAND_TIMEOUT"},
 {"name":"nonzero screenshot","shot_mode":"nonzero","expected":"INITIAL_SCREENSHOT_GATE_FAILED: COMMAND_FAILED(1)"},
 {"name":"missing screenshot","shot_mode":"missing","expected":"INITIAL_SCREENSHOT_GATE_FAILED: SIMULATOR_SCREENSHOT_MISSING_OR_EMPTY"},
 {"name":"fatal after screenshot failure","shot_mode":"timeout","runtime":"fatal","expected":"FATAL_NATIVE_LAUNCH_SIGNATURE_DETECTED"},
 {"name":"runtime timeout","runtime":"timeout","expected":"SIMULATOR_READINESS_LOG_UNAVAILABLE"},
 {"name":"runtime nonzero","runtime":"nonzero","expected":"SIMULATOR_READINESS_LOG_UNAVAILABLE"},
 {"name":"missing readiness","runtime":"no_ready","expected":"SIMULATOR_APPLICATION_NOT_READY_AT_FIRST_PAINT"},
 {"name":"unrecovered blank","runtime":"blank","expected":"WEBVIEW_PREPAINT_BLANK_DID_NOT_RECOVER"},
 {"name":"missing ready screenshot","readyshot":"missing","expected":"SIMULATOR_READY_SCREENSHOT_MISSING_OR_EMPTY"}
]: case(**x)
`;
  const result = spawnSync("python3", ["-B", "-c", fixture], { input: block, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr || result.stdout || result.error?.message);
  assert.equal((result.stdout.match(/^PASS /gm) || []).length, 11, result.stdout);
});
