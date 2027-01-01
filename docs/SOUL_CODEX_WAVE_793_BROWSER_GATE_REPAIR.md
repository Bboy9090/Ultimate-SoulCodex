# Wave 793 — browser-gate repair and feature-freeze preparation

Authority: draft PR #792, remote head `d66974f00f3270f114332231040cc979d30be421`, matching local tree `d81732bbe2d32934891189c1b072be9a3d8ac779`; main `4f6103f0371914b11dd09a14e1a28b33c763d719`. Prior #791 20/20 is preserved; Wave 792 final status 19/20, **failed** Personal Chart Browser Acceptance (53137153928; job 164546495902, three failures: Chromium and WebKit visible active identity, Chromium transient Add person control; original Foundation continuation did not run). Read root governance, ZIES, CLAUDE/Copilot, flagship and Foundation release contract before changes. No concurrent source changes detected in scoped lane. The same draft branch is advanced rather than opening another competing PR.

## Repair
- The saved identity acknowledgment is now visible outside the technical/privacy disclosure. No profile names are added to URLs or requests.
- Add person remains the stable action while the initial editor appears; loading is explicitly busy with the opener disabled until loaded. An explicitly opened editor focuses its real input after the render. Edit mode retains the distinct Go to editor action.
- Browser tests preserve the failed visible-identity assertion, require privacy disclosure visibility, stable opener, expanded state, actual focus, and retain all saved-ID / absent-profile / unknown-sign / removal and offline failure assertions. No retries or threshold weakening in hosted configuration.

## Local evidence
- Reproduced the hidden identity assertion against the old production bundle in Chromium with the original test. Initial independent local runner needed system ffmpeg; the retry reached the actual assertion and failed as expected. The runner here is Playwright 1.62.1 with local Chromium, not the authoritative hosted Playwright 1.54.1 Chromium/WebKit image.
- `npm run check`, `npm run build` (90 PWA precaches), `python scripts/zies_gate.py`: exit 0. No tracked dependencies changed. Local Node 24.24.0; hosted Node 22 remains required.
- 55 focused unit/contract passes, 387 combined store/reading contract passes (both exact store workflow test groups), no skips.
- Actual browser run: three targeted tests in existing project-clarity.spec.mjs (profile reuse and unavailable API; birthday edit and persistence; saved person switch, focus and removed-ID rejection); Chromium 3/3 pass, retries 0. Separate mobile Chromium simulated-touch browser with synthetic profiles: 24/24 assertions, 320px no overflow, minimum 44px stepper, active identity visible, reduced motion, actual local persistence, no page exceptions. Nine screenshots retained. These are not physical iPhone/Android receipts.
- Hosted all exact-head checks, Chromium/WebKit and original Foundation continuation remain necessary on the successor commit. Prior signed AABs and unsigned iOS archives are bound to Wave 792, not this repair.

## External evidence and remaining requirements
- Desktop Commander read: eight hosts offline. Native device tests, Apple archive signing and genuine purchase/restore/cancellation/refund remain unqualified.
- Railway read-only: staging service still SUCCESS on `a19ffc0c1d030f1811fbda9a9581b5503b524942`, production app service main deployment `4f6103f0371914b11dd09a14e1a28b33c763d719` SKIPPED; no exact successor serving. No deployment or new cost authorized.
- Last direct Play Console observation from Wave 792: 2/12 actually opted in; 29 allowed emails are not enrolled testers. 10 more real testers and sustained testing required. Apple login wall. No new provider transaction evidence or store publication.
- Risk: changed interaction focus and disclosure layout; rollback to prior remote SHA; preserve #791 prior qualified artifact and original release gates. No calculation, consent, billing, auth, or data transport change. Do not merge, publish, or claim feature freeze before exact successor gates and admission evidence.
