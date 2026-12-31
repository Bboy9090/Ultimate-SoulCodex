# Soul Codex related-lane convergence — 2026-12-31

Status: isolated review candidate; not merge, release, or production approval.

## Source authority and lineage

| Source | Exact head | Evidence at inventory time |
| --- | --- | --- |
| Current main | `4f6103f0371914b11dd09a14e1a28b33c763d719` | Base; includes #779 saved-reading improvements and #781 certainty registration |
| #778 verified-receipts release review | `e00280db62a5a26e7633cb70a2950265e0dcd18c` | Primary modern source; no exact-head GitHub Actions runs returned |
| #780 Birth Moment eclipse review | `c9fd0765d39fd31960d7df6769f51660d636ff8c` | 11/11 exact-head GitHub Actions workflows successful; candidate astronomy modules remain developer-only |
| #774 Ascension reconciliation | `243380c4146b0e08b7d1aac7f7d16765c9d38e27` | 1/2 exact-head workflows successful; WebKit malformed-history import failed |

The original review refs are preserved. The proposed tree starts from #778, restores current-main safeguards, and admits the exact #780 astronomy candidate files and compatible lockfile security update. The review commit is based on the exact current main so the actual patch is inspectable; it is not a bulk merge of old branches.

## Inventory and deduplication

`git ls-remote --heads` and the fetched inventory match all 664 branch refs, representing 648 distinct tips. A computed ancestry/tree-object audit of the frozen inventory found 287 refs contained in one or more reviewed source heads, 22 with exact changed-path tree entries in main/#778/#780 (including mode and deletions), and 355 requiring review for differing tree entries. An ancestor classification refers to at least one reviewed head, not necessarily main or this candidate. A tree mismatch is not proof of a missing feature; it can reflect later fixes, stale files, or parallel work. Full raw ledger SHA-256: `07394539ce92906c02e7448ed4257d6fc44dcdd1ac47135079c575eb5eeeb920`. The ledger is retained separately from the product repository.

| Draft lane | Disposition |
| --- | --- |
| #777, #776, #775, #773, #772, #770 | All six heads are ancestors of #778; no duplicate cherry-picks |
| #765 | 13/25 changed-path entries identical to #778, remaining entries divergent (later overrides require review rather than wholesale copy) |
| #771 | 10/12 changed-path entries identical to #778; remaining CSS and workflow differences reviewed against evolving candidate |
| #768 | 8/9 identical entries; remaining gate superseded, dependency checks previously failed; latest #780 lock repair admitted instead |
| #767 | 5/5 governance entries identical in newer source; no policy rollback |
| #769, #774 | Ascension remains isolated; newer #774 WebKit red, not carried into release candidate |
| #778, #780 | Modern source and eclipse evidence converge in this candidate; both original refs remain intact |

Older divergent refs and unpublished workstation changes are not claimed integrated. All eight connected workstations reported offline during inventory; local-only commits, stashes, and worktrees are unverified. No old ref has been force-updated, deleted, or closed.

## Regression repairs

- Restore `SavedReadingCard`, its explicit source/depth disclosures, `ClarityReadingExperience` source context, progressive reading disclosure, keyboard chapter focus, and supporting styles and assertions from current main. Preserve newer optional cinematic theme behavior.
- Restore current-main certainty-language regression and saved-reading/disclosure tests in the Diamond gate; retain all newer #778 registered suites and add the five #780 eclipse suites.
- Restore stronger offline storage persistence and exact Chromium/WebKit acceptance checks with retries disabled; require three distinct successive planetarium animation samples instead of two.
- Preserve #778 strict civil-time, canonical Human Design, consent/privacy, concise readings, optional high-resolution visuals, and native fail-closed dependency/toolchain changes. Do not revive retired fictional Galactic Code defaults.
- Copy the five candidate eclipse modules, five tests and six documentation files from #780. Copy its lockfile (main and #778 shared the older lock before convergence). No production eclipse import, UI or entitlement integration added.

## Local evidence

Node 22.24.0; clean `npm ci --ignore-scripts`; `npm run build:workspaces` passed. Executed exact 102 test paths registered in the candidate Diamond Way regression suite via `node --import tsx --test`: **827 passed, 0 failed, 0 cancelled, 0 skipped, 0 todo**. Both `npm audit --omit=dev --audit-level=high --json` and `npm audit --audit-level=high --json` exited 0: production 0 findings; complete tree 7 moderate and 1 low advisories, no high/critical. `npm run check:workspaces`, `npm run check`, and `npm run build` all exited 0. The build validated 89 service-worker precache entries and one optional cinematic asset, and bundled the server. These development warnings are unresolved and should be addressed in a separately tested dependency lane.

Exact-head CI, Chromium/WebKit runtime, native installation/interaction, real billing/provider verification, store publishing, and credentials remain independent requirements. Local source tests cannot substitute for those gates. No production activation, purchase, deployment, store submission, spending, or merge is authorized by this review. The original source refs and main are unchanged by the proposed commit.

## Qualified sibling convergence — next wave

Preflight on 2026-12-31: current `main` = `4f6103f0371914b11dd09a14e1a28b33c763d719`; #782 = `e14dfe5c7b533a075e814a40c2baea17ccb3629d`, 15/15 exact-head pull-request workflows successful (including Diamond Way 53018076437, Personal Chart Browser 53018076547, Astral Instrument 53018076508, Store Candidate 53018076519, accessibility, security, billing parity and sign-in). #784 = `9253ad6b343ae39eb4b2ce40793ac61bea150e7d`, all 3 exact-head workflows successful: Product Identity 53021340802, Astral Instrument 53021340768 and Workshop bridge 53021340746. Git proved current main → #782 → #784 linear ancestry. Root/nested policy inventory was checked, with no nested policy and no root policy differences; Foundation and ZIES acceptance documents read. All eight connected workstations still offline.

This main-target review candidate deliberately retains **the exact #784 product source tree**, which already includes #782. Only this evidence document changes relative to #784. It is not a second implementation or a merge; both original drafts remain intact. Main-target review now exercises the complete main-scoped CI on the combined product/identity candidate rather than interpreting the narrower stacked #784 gate as complete release evidence. No Ascension files from #783 are admitted; the native WebKit diagnostic remains isolated and red until actual evidence changes. No dependency changes beyond the already-reviewed #782 lockfile. Prior source-level checks do not substitute for exact-head new workflows or physical subscription/device evidence. Rollback: discard this new draft branch; original refs untouched. No production activation, merge, deployment, store submission, or new spend.
