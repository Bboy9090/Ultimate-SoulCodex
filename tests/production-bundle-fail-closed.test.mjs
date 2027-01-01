import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);

async function availablePort() {
  const probe = createServer();
  await new Promise((resolve, reject) => {
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", resolve);
  });
  try {
    return probe.address().port;
  } finally {
    await new Promise((resolve, reject) => probe.close((err) => err ? reject(err) : resolve()));
  }
}

test("built production bundle serves the shell but refuses database-free readiness", { timeout: 35_000 }, async () => {
  const home = await mkdtemp(join(tmpdir(), "soul-codex-built-runtime-"));
  let child;
  let exited;
  let output = "";
  try {
    // Fully isolated environment, never source developer .env or provider secrets.
    const dotenv = join(home, "empty.env");
    await writeFile(dotenv, "");
    const port = await availablePort();
    const fixtureSha = "local-bundle-smoke-fixture";
    const env = {
      PATH: process.env.PATH,
      ...(process.platform === "win32" ? { SystemRoot: process.env.SystemRoot } : {}),
      HOME: home,
      USERPROFILE: home,
      DOTENV_CONFIG_PATH: dotenv,
      NODE_ENV: "production",
      PORT: String(port),
      SESSION_SECRET: "isolated-bundle-smoke-test-fixture-only",
      SOUL_CODEX_RELEASE_SHA: fixtureSha,
      SOUL_CODEX_RELEASE_VERSION: "4.1.3",
    };
    const preflight = spawnSync(process.execPath, ["scripts/ensure-public-share-schema.mjs"], {
      cwd: root, env, encoding: "utf8", timeout: 10_000,
    });
    assert.equal(preflight.status, 0, preflight.error?.message ?? preflight.stderr);
    assert.match(preflight.stdout, /DATABASE_URL is not configured/);

    child = spawn(process.execPath, ["dist/index.js"], {
      cwd: root, env, stdio: ["ignore", "pipe", "pipe"],
    });
    for (const stream of [child.stdout, child.stderr]) {
      stream.on("data", (chunk) => { output = (output + chunk).slice(-32_768); });
    }
    let launchError;
    child.on("error", (error) => { launchError = error; });
    exited = new Promise((resolve) => child.once("close", resolve));
    const get = (path) => fetch(`http://127.0.0.1:${port}${path}`, { signal: AbortSignal.timeout(2_000) });
    let health;
    for (let attempt = 0; attempt < 40; attempt++) {
      if (launchError) throw launchError;
      if (child.exitCode !== null) assert.fail(`Built server exited: ${output}`);
      try { health = await get("/health"); break; } catch { await delay(250); }
    }
    assert.ok(health, `Built server did not become reachable: ${output}`);
    assert.equal(health.status, 200);
    const identity = await health.json();
    assert.equal(identity.releaseSha, fixtureSha);
    assert.equal(identity.apiContract, "foundation-v4");
    assert.equal(identity.persistence.mode, "memory");
    assert.equal(identity.persistence.durableFeaturesAvailable, false);

    const ready = await get("/ready");
    assert.equal(ready.status, 503);
    const readiness = await ready.json();
    assert.equal(readiness.status, "not_ready");
    assert.equal(readiness.persistence.ready, false);
    assert.equal(readiness.persistence.durable, false);

    const shell = await get("/");
    assert.equal(shell.status, 200);
    assert.match(shell.headers.get("content-type"), /text\/html/);
    assert.match(await shell.text(), /Soul Codex/);
    const manifest = await get("/manifest.webmanifest");
    assert.equal(manifest.status, 200);
    assert.equal((await manifest.json()).name, "Soul Codex");
    const missing = await get("/api/review-bundle-smoke-nonexistent");
    assert.equal(missing.status, 404);
    assert.match(missing.headers.get("content-type"), /json/);
    assert.match(missing.headers.get("cache-control"), /no-store/);
    assert.equal((await missing.json()).message, "Route not found");
  } finally {
    if (child && child.exitCode === null && child.signalCode === null) {
      child.kill("SIGTERM");
      await Promise.race([exited, delay(2_000)]);
      if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL");
      await exited;
    }
    await rm(home, { recursive: true, force: true });
  }
});
