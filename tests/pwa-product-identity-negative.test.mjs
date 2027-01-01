import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, cp, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

// Requires the exact candidate production build. Mutate isolated copies only;
// the verified real artifacts must remain unaltered.
const root = process.cwd();
const script = resolve(root, 'scripts/validate-pwa-output.mjs');
const files = ['manifest.webmanifest', 'manifest.json', 'index.html', 'sw.js'];
function check(cwd) {
  return spawnSync(process.execPath, [script], { cwd, encoding: 'utf8' });
}

test('actual built PWA passes the identity and existing precache gate', () => {
  const result = check(root);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Validated PWA manifest/);
});
for (const [label, file, change, reason] of [
  ['retired install name', 'manifest.webmanifest', raw => JSON.stringify({...JSON.parse(raw), name:'Ultimate SoulCodex'}), /PWA manifest name is incorrect/],
  ['retired alternate short name', 'manifest.json', raw => JSON.stringify({...JSON.parse(raw), short_name:'SoulCodex'}), /Alternate PWA manifest identity is incorrect/],
  ['retired built HTML title', 'index.html', raw => raw.replace('<title>Soul Codex</title>', '<title>Ultimate SoulCodex</title>'), /Built HTML title is incorrect/],
]) {
  test(`built identity gate rejects ${label}`, async () => {
    const scratch = await mkdtemp(join(tmpdir(), 'soul-identity-fixture-'));
    try {
      const dest = join(scratch, 'dist/public');
      await mkdir(dest, { recursive: true });
      for (const input of files) await cp(join(root, 'dist/public', input), join(dest, input));
      const path = join(dest, file);
      const original = await readFile(path, 'utf8');
      const mutated = change(original);
      assert.notEqual(mutated, original, 'negative fixture must actually change built data');
      await writeFile(path, mutated);
      const result = check(scratch);
      assert.notEqual(result.status, 0, 'validator accepted corrupted identity');
      assert.match(result.stderr, reason);
    } finally {
      await rm(scratch, { recursive: true, force: true });
    }
  });
}
