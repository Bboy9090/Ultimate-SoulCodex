# Development dependency qualification — 2026-12-31

Base: qualified review candidate `29ad500022ef0aee3dde7b537850439260bfe293` (#785). This independent stacked review does not change product behavior, native SDK/CLI direct pins, provider credentials, deployment configuration, or production entitlement logic. Source preflight: root repository policy, integrity rules, existing review branches, and the actual lockfile were examined. This is a draft, not release approval.

## Exact change and rationale

The refreshed original audit reported 10 development-tree findings (9 moderate, 1 low) and zero production findings. An isolated non-forced lockfile resolution reduced them to six. Updating two existing override pins resolved the remaining reported findings: postcss-selector-parser 6.1.5 to 6.1.6; @capacitor/cli's tar 8.1.5 to 8.2.3. No direct dependency or devDependency changed. All nine non-root lock entries changed by resolution are marked dev-only: selector parser and tar, @isaacs/nonrecursive-glob-match, glob, minimatch, path-scurry, rimraf, and removal of cssesc and minipass. Transitive major resolution is within the updated dependency graph and requires fresh compatibility evidence.

## Local evidence on final lockfile

- `npm ci --ignore-scripts`: passed, clean installed tree. Lifecycle scripts were intentionally not run.
- Workspace build and workspace typecheck; root typecheck; production bundle and PWA-output validation: passed.
- Release-toolchain, native phone-alert contract and PWA update lifecycle: 20/20; built identity negative checks: 4/4.
- Installed Capacitor CLI version: 8.6.3, unchanged.
- Independently exercised benign local tar create/extract with exact byte equality, glob discovery, CSS selector round trip and isolated fixture cleanup: passed (Node 24.24.0).
- Installed-tree `npm audit --json` and `npm audit --omit=dev --json` on the final candidate: each reported zero findings at the observation time. This is not a guarantee of future advisory coverage or native compatibility.
- No physical-device, actual store purchase, signing, deployment or native build qualification was performed for this dependency change. Fresh hosted CI is required. The preceding review's green checks are not evidence for this changed tree.

Rollback: discard this stacked draft or revert this commit's two existing override changes and corresponding lockfile changes together; the #785 source remains unchanged. Do not force an audit fix, bypass CI or promote without review.
