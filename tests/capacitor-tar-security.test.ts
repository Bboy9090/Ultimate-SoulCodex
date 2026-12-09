import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { create, extract } from "tar";

const pkg = JSON.parse(readFileSync("package.json", "utf8")) as {
  overrides?: { "@capacitor/cli"?: { tar?: string } };
};
const lock = JSON.parse(readFileSync("package-lock.json", "utf8")) as {
  packages: Record<string, { version?: string; integrity?: string; resolved?: string; engines?: Record<string, string> }>;
};

function atLeast815(value: string): boolean {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(value);
  if (!match) return false;
  const [major, minor, patch] = match.slice(1).map(Number);
  return major > 8 || (major === 8 && (minor > 1 || (minor === 1 && patch >= 5)));
}

test("Capacitor's archived template dependency uses an integrity-pinned patched tar", () => {
  const selected = pkg.overrides?.["@capacitor/cli"]?.tar;
  const resolved = lock.packages["node_modules/tar"];
  assert.ok(selected, "Capacitor CLI needs an explicit security override while it specifies tar 7");
  assert.ok(resolved?.version, "patched tar must be recorded in the committed lockfile");
  assert.equal(selected, resolved.version, "npm ci must resolve the same exact audited override");
  assert.ok(atLeast815(resolved.version), "tar 7 and early tar 8 are disallowed by the current full-tree audit");
  assert.match(resolved.integrity ?? "", /^sha512-[A-Za-z0-9+/]+=*$/, "lockfile requires official tarball SRI");
  assert.equal(resolved.resolved, `https://registry.npmjs.org/tar/-/tar-${resolved.version}.tgz`);
  for (const [path, entry] of Object.entries(lock.packages)) {
    if (path.endsWith("node_modules/tar")) {
      assert.ok(entry.version && atLeast815(entry.version), `vulnerable tar dependency: ${path}`);
    }
  }
});

test("Capacitor's tar create/extract file API still functions on Node 22", async () => {
  const root = await mkdtemp(join(tmpdir(), "soulcodex-capacitor-tar-"));
  try {
    const input = join(root, "input");
    const output = join(root, "output");
    const archive = join(root, "fixture.tar.gz");
    await mkdir(input);
    await mkdir(output);
    await writeFile(join(input, "readme.txt"), "evidence-safe archive fixture\n", "utf8");
    await create({ file: archive, cwd: input, gzip: true }, ["readme.txt"]);
    await extract({ file: archive, cwd: output });
    assert.equal(await readFile(join(output, "readme.txt"), "utf8"), "evidence-safe archive fixture\n");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
