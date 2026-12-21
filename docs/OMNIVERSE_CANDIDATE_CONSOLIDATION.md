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

## Wave 36 — mobile chart interaction and export recovery (2026-12-21 ET)

Preflight: audited exact parent `50c113efd11596ae76364948b46e76b44b4d7b02` (#776, 18 returned successful workflows); #765 `5bc0cd6a` likewise 18, relevant biography/shared chart work already transplanted as `447807ec`; #774 `243380c4` has one failed Ascension workflow and is deliberately isolated. #766 merged into its historical Diamond lane. Reviewed AGENTS.md, INTEGRITY_POLICY.md, ZERO_ILLUSION_STANDARD.md, CLAUDE.md, GEMINI.md, Copilot instructions, Flagship Acceptance and Foundation release governance; no nested tracked policy files or `scripts/seraph_preflight.py` found. Preserve original worktrees and approved cosmic visual direction, canonical Vite/Express paths, entitlement/share/consent and stale-evidence rules; no publication. The audit reproduced a Moon hitbox with 61/81 sample points intercepted by Mercury, and PDF bullet corruption despite successful content extraction. The existing `f8972e8a` PDF repair applies cleanly to the parent with all three preimage files identical; transplant only that commit. Allowed subsequent paths: chart presentation and pure marker layout, focused regression tests and Diamond gate registration, this handoff. Acceptance: separate rendered hit targets and real touch/keyboard selection of clustered planets; true longitude anchors remain exact, sign-only values never plotted; PDF extraction validates readable labels, stale and contradictory geometry withheld. Revert isolated commits if needed; no change to other development lanes.

Visual follow-up: the passing 390px touch capture exposed a stale creation toast above the chart and a hover-only dismiss affordance. Extend scoped paths to `client/src/pages/offline-profile.tsx`, `client/src/components/ui/toast.tsx` and the existing touch browser test. Retire the prior creation notification on user-initiated verification, retain the existing durable inline verification status/failure, keep dismiss visible and labeled at 44px and ensure the empty toast viewport cannot intercept taps. No calculation, consent or billing behavior change.

Local validation completed on this content: Node 22.24.0, existing Diamond workflow command 693/693 passed, zero failures/skips; 21 focused adapter/geometry/source-contract tests and four independent actual PDF extraction tests passed before the toast-only follow-up; retained PDF page 5 inspected (readable gold vector bullets, no `%È`; sparse seven-page layout remains). `npm run check` and `npm run build` passed after toast change, 87 PWA precache URLs validated. Chromium pinned Playwright 1.54.1 partial-chart journey + new clustered touch journey 2/2 passed after toast change, no retries, at 320 and 390px: all three supported fixture planet centers and four nearby points each resolve to their own target, real touchscreen taps select each correct planet, admitted fixture longitude anchors remain exact, previous creation toast dismissed, visible 44px toast close. Inspected post-change screenshot; sticky navigation/reading CTA can still visually overlap text and the compact PDF/evidence UX remain future work. No local WebKit/physical-device, live provider payment, or new production release claim. Exact hosted CI must run fresh against this isolated successor; no merge/deploy/store publication.

## Wave 37 — birthplace evidence integrity (2026-12-21 ET)

Parent: draft #777 exact `b19311e0806a104e43a7be80c5259e64251fa864`, tree `0f63022034742e055cc369d36cf4f307ffdff792`; 18/18 successful reported PR workflows. Preserve Wave 36 touch, notification and PDF improvements. The prior audit observed stale Bronx coordinates/timezone after editing the birth city to Chicago, and San Juan, Argentina silently resolving as Puerto Rico. This wave removes substring matches in both client and server, applies only explicit qualified static aliases, isolates strict server cache from legacy aliases, requires confirmation of online provider results, clears coordinates/timezone and online consent when birthplace changes, and ignores late lookup responses after an edit/new lookup/manual input. The city reference point is now described as such rather than exact birth-site evidence. A user with known birth time but unresolved timezone may explicitly omit time for a date-only local reading without bypassing the timed-input schema. No existing saved profiles are silently edited or repaired by this change.

Local evidence: source typecheck and production build passed; 87 precache entries validated. Diamond workflow command passed 695/695 (before the final date-only presentation follow-up); 7/7 focused location tests include mocked upstream provider/cache cases, not live global geocoder qualification. Final Chromium browser run passed 4/4 with zero retries, covering stale evidence in both active localStorage and IndexedDB records, rejection/confirmation, superseded response and unavailable provider recovery. Earlier 2/4 browser run identified missing date-only recovery under the existing strict schema; retained validation and added explicit recovery. Real local production-mode HTTP requests for three qualified city references returned 200 with expected coordinate-derived IANA zones; empty place returned 400. Server used isolated memory persistence. Provider delays and failures are deliberate test fixtures; no live geocoding, WebKit/native, store, or physical-device claim. Existing profiles containing inconsistent manually entered coordinates need separate consentful review; no automatic correction. Roll back via scoped revert on the draft candidate only; no merge, deployment, store upload, or version bump.

## Wave 38 — verified local narrative receipts (converged) (2026-12-21 ET)

Preflight: exact parent `b19311e0806a104e43a7be80c5259e64251fa864` (#777) fetched and 18/18 remotely successful; previous local tree identical. Main `011eceff786d14bce48076cebb56954972f4c25b`. Reviewed root integrity/agent/acceptance policies; no nested policy in client/server/shared/tests/workflows. Working tree preserves untracked prior test evidence. Existing receipt policy v1 binds local numerology only and has no verified-chart counterpart. Allowed scope: versioned local narrative receipt implementation, verified offline reconciliation and current evidence label, focused regression contracts and this handoff. Acceptance: retained v1 digests remain valid, newly generated full-chart narrative binds stored canonical birth input, full qualified Western chart snapshot, qualified Human Design input only if actually admitted, and generated narrative. Do not seal range-only or legacy prose on read. Changes to input/source/output must invalidate a v2 receipt; receipt stays private and is not a signature or calculation verification. No new system admission, entitlement, public sharing or store action. Revert isolated successor if required.

Scope extension from code inspection: canonical active-profile persistence treated derived Midheaven as a direct ephemeris placement and downgraded it despite the complete existing Equal House contract. Preserve only the existing fully qualified chart's governed Midheaven, fail closed for contradictory or malformed geometry, and test the actual active storage round trip. Also use scope-neutral receipt labels in both Identity and Reading; extend existing public/PDF exclusion tests to v2; add an explicitly test-only full-chart HTTP fixture and a real browser journey. No additional production trust policy or compatibility admission. The digest conservatively binds the complete admitted chart envelope (even changes to calculation metadata require review) and companion prose; it is not tamper-proof authentication or a new astronomy/HD calculation.

Isolated receipt work local qualification: 57/57 focused reconciliation, receipt, public projection and natal-report tests on final source; zero skips/failures. Earlier Diamond run 693/693 with zero skips/failures before final storage/display-name guard; initial typecheck executor exit 137, sequential Node 22.24.0 retry with bounded heap passed. Final-source `npm run build` passed with 87 validated PWA entries; both existing v1 and new v2 Chromium browser persistence/isolation journeys passed 2/2, zero retries (30.0s). Fixture-only verification, not new provider or calculation validation; range-only and online/server-authored narratives remain outside v2. Requalification required on combined exact remote head.

Concurrent reconciliation: #777 advanced to `10c81ee9cd77a07017a9281c3639d7f0751616b7` while receipt work was in progress; 18/18 hosted workflows returned success for that exact head. Its birthplace changes are preserved as the direct parent of this successor. Cherry-pick `dfa1a552fd688fe779cd270776af812a7c740d55` merged browser tests automatically; only this handoff had an append conflict, resolved by retaining both sections. Combined exact-head qualification is required independently.
