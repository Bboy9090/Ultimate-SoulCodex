# Birth Moment: nearest global eclipse peak candidate

## Preflight and scope
Source authority: main ed93d52954d39f59caf66a9ffcbb0167ac47f607. Reviewed
AGENTS.md, INTEGRITY_POLICY.md, ZERO_ILLUSION_STANDARD.md, CLAUDE.md,
.github/copilot-instructions.md, the flagship acceptance and Foundation release
doctrine, package manifests, and Diamond gate. Main already contains the
lunar-cycle implementation; PR #768 is older and its remediation was carried
forward, while the separate converged native lane is not modified. No local
checkout or worktree was available; an isolated connector-based candidate is
used. The complete main tree was checked for nested policies and eclipse paths.
No competing eclipse implementation was located in the reviewed PRs.

Allowed paths: this document, packages/astrology/birth-moment-eclipse-candidate.ts,
tests/birth-moment-eclipse-candidate.test.ts, and registration in the existing
Diamond regression gate. No API, UI, storage, synthesis, billing, native or
entitlement change. Rollback is reverting this isolated commit.

Acceptance: calculate preceding/next global eclipse peak with actual
astronomy-engine searches, compare independently published event times and
classifications, preserve UTC ordering and signed offsets, and explicitly
withhold on invalid, out-of-scope or unbracketed results. No birth data in test
fixtures. Candidate only; not admitted to the production reading.

## Search and evidence contract
- For each family, start 400 days before the resolved instant and advance using
  consecutive peak searches, with 12 iterations per family and explicit
  chronological checks. Require a peak at/before and a peak strictly after the
  instant in both families; a failed bracket must yield unavailable.
- Choose the latest previous/at and earliest next peak across both families.
  Signed days from birth are computed from UTC milliseconds / 86,400,000. The
  nearest label compares computed distances (equal distances are disclosed).
  Values are calculated candidates, not exact observed times.
- Restrict input UTC years to 1900–2100 for this candidate; the edges are
  exercised but the entire interval has not been independently certified.
- Solar peakKind is the engine's classification at the maximum, not the
  catalog's whole-path type. For example, NASA catalogs 2023-04-20 as hybrid,
  while the engine returns total at the peak. Do not present that event as an
  exclusively total eclipse. Global catalog classification, local visibility,
  local contact times, eclipse-in-progress status, near-boundary uncertainty,
  spiritual interpretation and a consumer UI/API are outside this candidate.

## Independent reference fixtures
Times below refer to global maximum in UTC, not local visibility. A two-minute
regression threshold is used for the sampled events, not a universal error
bound. Solar classification is at the maximum for this engine; the hybrid
case tests that limitation explicitly.

| Peak UTC | Kind at maximum | Independent reference |
|---|---|---|
| 1999-08-11 11:03:05 | solar total | https://www.timeanddate.com/eclipse/solar/1999-august-11 |
| 2022-10-25 11:00:11 | solar partial | https://www.timeanddate.com/eclipse/solar/2022-october-25 |
| 2022-11-08 10:59:13 | lunar total | https://www.timeanddate.com/eclipse/lunar/2022-november-08 |
| 2023-04-20 04:16:47 | solar total at peak; hybrid catalog | https://www.timeanddate.com/eclipse/solar/2023-april-20 |
| 2024-03-25 07:12:52 | lunar penumbral | https://www.timeanddate.com/eclipse/lunar/2024-march-25 |
| 2024-04-08 18:17:20 | solar total | https://www.timeanddate.com/eclipse/solar/2024-april-08 |
| 2024-09-18 02:44:17 | lunar partial | https://www.timeanddate.com/eclipse/lunar/2024-september-18 |
| 2024-10-02 18:45:04 | solar annular | https://www.timeanddate.com/eclipse/solar/2024-october-2 |

Catalog classification: https://eclipse.gsfc.nasa.gov/OH/OH2023.html and
https://eclipse.gsfc.nasa.gov/OH/OH2024.html. Engine documentation:
https://github.com/cosinekitty/astronomy/blob/master/source/js/README.md
(GlobalSolarEclipseInfo, SearchGlobalSolarEclipse, SearchLunarEclipse).

## Local receipt
Isolated harness, astronomy-engine 2.1.19, tsx 4.19.1 and TypeScript 5.6.3:
- Node 22.24.0, node --import tsx --test tests/birth-moment-eclipse-candidate.test.ts:
  12 tests passed, 0 failed, 0 skipped, including 16 independent event-side
  comparisons. Node 24.24.0 also returned 12/12.
- Node 22.24.0, tsc --noEmit --strict --esModuleInterop --module esnext
  --moduleResolution bundler --target es2022 --types node
  packages/astrology/birth-moment-eclipse-candidate.ts
  tests/birth-moment-eclipse-candidate.test.ts: exit 0.
- No full repository checkout was available; full workspace, production
  build, dependency audit, browser and native evidence are not established by
  the harness. The candidate is registered in the existing Diamond gate;
  exact-head CI remains required. No production route imports the candidate.
