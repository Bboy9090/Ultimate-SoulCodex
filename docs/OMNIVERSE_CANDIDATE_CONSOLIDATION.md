# Omniverse candidate consolidation — Wave 30

## Scope and authority

Development branch: feat/diamond-orbit-20261208. Draft PR #765. Main baseline: 011eceff786d14bce48076cebb56954972f4c25b. Canonical root Vite/Express application remains unchanged by this audit. Native version 4.1.3 remains unchanged.

Read AGENTS.md, ZERO_ILLUSION_STANDARD.md, governance/FOUNDATION-WEB-RELEASE-v1.md and docs/SOUL_CODEX_V4_FLAGSHIP_ACCEPTANCE.md before release decisions. Root INTEGRITY_POLICY.md was not found; the existing ZERO_ILLUSION_STANDARD.md is the actual available ZIES mandate. This document is a current development audit, not a replacement for frozen rc.2 historical authority or a release authorization.

## Historical reference evidence

Exact source c93729a58e994081ffc18ba65f3175b26de34202:

- BaZi reference run 48431162876, job 148757832137: exact checkout proof, isolated typecheck and 67/67 tests passed (includes developer-report suite).
- Vedic reference run 48431162690, job 148757831231: exact checkout proof, isolated typecheck and 23/23 tests passed.
- Inspected actual logs confirming all 12 newly added non-jie controls and UTC supported-range test, plus both nominal-year calendar reference conventions.
- Other returned workflow states at last inspection: 14 successful overall (including these two references), two cancelled (Navigation 48431162676 and Store 48431162665), one running (Astral 48431163011). Not all successful runs have independently inspected checkout logs. Browser Experience Smoke 48431162772 used a default PR merge checkout and therefore must not be counted as exact-head evidence merely because it is associated with this commit.
- Previous native byte parity at c2d42e532a2ef26729827d000ecad2cbdcf55894 remains historical, not evidence for a newer package.
- e0dd157a342c6f4b45a59d993021dcd006a030ef passed all 16 returned workflows; inspected security and Diamond exact-source steps and full-tree audit success. It does not qualify subsequent commits.

## Corrections

Browser Experience Smoke now explicitly checks out the candidate, disables persisted checkout credentials, proves HEAD, and records a success-only candidate SHA after the actual smoke test. Diagnostic artifact upload remains allowed on failure, and the existence of an upload is not a passing test. Astral, cinematic and real PostgreSQL browser workflows already proved exact source, but their artifact names used the PR merge SHA; corrected names and disabled persisted checkout credentials. Workshop bridge now proves checkout before running its tests. Static checks against the fetched committed source passed 18/18; no new execution claimed.

The old V4_RELEASE_MANIFEST (4.1.0 and historical workflow names) is not a release declaration for this 4.1.3 Omniverse candidate. Do not silently reuse its Boolean evidence predicate or edit a historical receipt into current authority.

## Review checklist — do not auto-promote

For the final reviewed candidate, record the actual source SHA, each required run/job ID, checked-out SHA, successful substantive step and applicable receipt or artifact hash. A successful run attached to a PR is insufficient if source identity is not established. Failure, cancellation, skip, missing run and pending remain distinct. A passing isolated fixture does not establish production behavior.

| Evidence area | Required before corresponding release claim |
| --- | --- |
| Core reading and chart | Current Diamond, Personal Chart, Navigation, Browser Smoke and applicable independent calculation receipts; supporting-point and aspect reconciliation; saved premium narrative provenance review |
| Graphics and accessibility | Current Astral and Accessibility gates, actual screenshots inspected, manual responsive/keyboard/reduced-motion pass |
| Identity and security | Current Device Security and Account Sign-In gates, full-tree and production dependency audits, explicit private-data boundaries |
| Soul Circle | Current real PostgreSQL/browser and cinematic gates, server snapshot and consent revalidation review |
| Additional symbolic candidates | BaZi and Vedic current reference gates; remain unavailable to synthesis pending broader independent evidence and rights clearance; I Ching educational only |
| Foundation runtime | Current workspace/typecheck/build, invariant audit, offline journeys, applicable container smoke and live ephemeris evidence, manual consumer acceptance; identify any archived/retired gate before claiming equivalence |
| Native packaging | Exact candidate signed Android AAB, APK and iOS archive byte receipts; independently verify artifact identity and signatures where applicable |
| Native distribution | Signed iOS distribution artifact or Apple-managed signing receipt, exact build metadata and actual tester delivery |
| Native billing | Current Android and iOS qualification jobs do not replace actual store-delivered purchase, restore, expiry, refund/revocation checks |
| Production and publication | Owner authorization, actual deployed release identity, backend health and smoke, rollback target, store processing/publication receipts |
| Physical devices | Actual iPhone/iPad/Android runtime, touch and performance evidence; no extrapolation from desktop WebGL timing |

Unresolved items stay open; no unconditional release declaration, version bump, signing change, billing enablement, new registry admission, merge or deployment. Rollback: revert only scoped Wave 30 workflow/documentation commits on an isolated review candidate; do not reset the shared branch.

## Next execution order

31: reconcile supporting points and complete aspect coverage across admitted chart surfaces.
32: premium narrative provenance and editorial quality.
33: physical mobile acceptance and measured performance.
34: distribution preparation after exact-candidate qualification.
35: remaining symbolic-system qualification without fabricated birth-derived assessments.

Consolidation is an evidence inventory, not proof that every gate has executed.
