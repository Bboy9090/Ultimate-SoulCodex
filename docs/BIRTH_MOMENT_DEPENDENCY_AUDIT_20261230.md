# Birth Moment branch dependency audit follow-up

Exact source e9bf97b75b4a0313629f143b32cb73bd0c25a132 (PR #780).
Wave 3 Diamond run 52865221311 succeeded; Accessibility 52865221319
(job 163656623634) and Device Security 52865221308 (job 163656624113)
failed the unchanged moderate-or-higher production dependency audit.
Earlier assertions passed. Existing package-lock blob dff370395dab824c4eac6594c74485df1669e969 contains ws 8.23.1 and
is identical to current main 4f6103f0371914b11dd09a14e1a28b33c763d719.
Search of PRs for ws security did not locate an active overlapping repair.
Root manifest permits ^8.18.0; compatible patched 8.23.4 was installed
from the npm registry in an isolated harness. No forced upgrade, no
manifest range change, no audit-threshold change, no feature edits.
Only the ws lock entry version, tarball URL and integrity changed, copied
from npm's resolved package record. The old/new other metadata and
entire remaining lock tree were checked for equality.

## Evidence

- Exact root and four workspace manifests/lock recovered from GitHub
  (not full source checkout); baseline `npm audit --package-lock-only --omit=dev --audit-level=moderate --json`
  exit 1, one high finding in ws. Patched lockfile same command exit 0,
  0 production findings. Full `npm audit --package-lock-only --audit-level=high --json`
  exit 0, zero high/critical, one low and six moderate development-tree
  findings remain. Node v24.24.0/npm 11.21.3 used for local lock audit.
- Independent npm-installed ws 8.23.4 harness audit exit 0; local
  Node 22.24.0 loopback WebSocket send/receive/close round-trip passed.
  This is not an end-to-end Soul Codex server/runtime qualification.
- Patched lock SHA-256: 4367656065cabd82107bbc8e7684b3109b10daf288897783a108decd281219f6.
  Git blob: 6256de56f227fa57ed74b977ef47ef4a66be3e49.
- Fresh exact-head CI must run with actual project npm ci/build/tests;
  no release, merge, deployment, billing or store action. Rollback is
  reverting the isolated repair, but doing so reopens the security gate.
  Main and unrelated release lanes are not modified.
