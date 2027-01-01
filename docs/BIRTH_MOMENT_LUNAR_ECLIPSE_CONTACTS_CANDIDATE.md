# Birth Moment: global lunar contacts and local horizon candidate

## Preflight
Continuation of PR #780, exact parent eec473add14f009383a1adc54aff5a3603390fac.
All 6 exact-parent PR workflows succeeded, including Diamond 52689308937
(exact checkout, regressions, typecheck and production build). Current main
4f6103f0371914b11dd09a14e1a28b33c763d719 contains #781 interpretation-language
regression and its gate entry; no eclipse calculation overlap. Reviewed root
AGENTS.md, INTEGRITY_POLICY.md, ZERO_ILLUSION_STANDARD.md, CLAUDE.md, Copilot
instructions, Foundation and flagship acceptance, candidate engine/test files,
manifest, workflow, complete branch tree and open/recent PRs. No nested
agent policy or competing eclipse code identified. PR #780 remains isolated,
not merged; main and #781 remain untouched. Reconciliation and exact combined
head gates needed before any promotion. Scratch was pruned; exact parent files
were restored from GitHub into a fresh isolated dependency harness, not a
full checkout. No user birth records used.

Allowed paths: additive candidate module, candidate tests, shared observer
helper exports in existing local candidate (no behavior change), this doc,
and the existing Diamond gate. Acceptance: computed ordered global lunar
contacts from selected real ephemeris event; independent penumbral, partial,
total contacts comparison; explicit unknown-location handling and separate
model horizon samples; no claims of full visibility or spiritual meaning.
Rollback: revert the isolated commit. No API, UI, storage, billing, publication,
or release changes.

## Method and confidence boundary
- Select the actual nearest or explicitly chosen preceding/following global
  peak using the existing engine; solar selection is unavailable rather than
  silently replaced by a different lunar eclipse. Re-search within one day
  and require the same type and matching peak within the explicit guard.
- Astronomy Engine's documented `sd_penum`, `sd_partial`, and `sd_total`
  are semi-durations in minutes. Reconstruct each available phase using
  maximum +/- semi-duration; enforce finite positive nested intervals and
  ordered distinct contacts. Absent phases are null, never zero-duration
  events. These times are symmetric model estimates, not independent
  ingress/egress roots. Umbra area fraction is not diameter magnitude.
- Birth phase distinguishes before/after, penumbral-only, partial umbral,
  total umbral, and a withheld near-contact result. Each contact uses a
  two-minute presentation guard, not a certified error bound. No claim that
  a physical observer saw the eclipse.
- Location is optional for global facts; unknown/invalid position separately
  withholds local evidence. Reuse the earlier topocentric/refraction helper
  at actual model contact times and birth when inside or near contacts.
  Samples alone do not prove continuous visibility, moonrise/set, visible
  maximum, weather, or terrain. No personal meaning is inferred.
- No production import, no API/UI, no new dependency. Global catalog
  hybrid classification, visibility windows (including moonrise/set),
  detailed uncertainties, integration and independent consumer qualification
  remain open.

## Independent UTC reference data
All times are from published worldwide UTC stage tables, not from engine
output. Each available begin/end and maximum (32 comparisons in 6 events)
must be within 120 seconds of its independent reference. This threshold is
not a universal accuracy bound, particularly for grazing events.

| Eclipse | Penumbral begin / end UTC | Partial begin / end UTC | Total begin / end UTC | Maximum UTC | Source |
|---|---|---|---|---|---|
| 1987-10-07 | 01:54:46 / 06:08:17 | absent | absent | 04:01:32 | https://www.timeanddate.com/eclipse/lunar/1987-october-7 |
| 1990-02-09 | 16:21:18 / 22:00:58 | 17:28:56 / 20:53:11 | 18:49:57 / 19:32:10 | 19:11:08 | https://www.timeanddate.com/eclipse/lunar/1990-february-9 |
| 1992-12-09/10 | 09 20:56:57 / 10 02:31:09 | 09 21:59:45 / 10 01:28:29 | 09 23:07:11 / 10 00:21:02 | 09 23:44:06 | https://www.timeanddate.com/eclipse/lunar/1992-december-9 |
| 2022-11-08 | 08:02:18 / 13:56:15 | 09:09:17 / 12:49:06 | 10:16:44 / 11:41:40 | 10:59:13 | https://www.timeanddate.com/eclipse/lunar/2022-november-08 |
| 2024-09-18 | 00:41:07 / 04:47:27 | 02:12:57 / 03:15:38 | absent | 02:44:17 | https://www.timeanddate.com/eclipse/lunar/2024-september-18 |
| 2024-03-25 | 04:53:16 / 09:32:27 | absent | absent | 07:12:51 | https://www.timeanddate.com/eclipse/lunar/2024-march-25 |

Independent horizon reference: the 2022 November eclipse maximum was above
the horizon in New York, later partial and penumbral end below (same global
source table). Tokyo's 2024 March maximum was below the horizon but the
Moon rose before the end:
https://www.timeanddate.com/eclipse/in/japan/tokyo?iso=20240325.
Observer coordinates and source city pages are in the previous local candidate
qualification doc. The Tokyo peak altitude comparison uses the published
-20.9 degrees within 1.5 degrees; the model is not an observation.
Engine documentation: https://github.com/cosinekitty/astronomy/blob/master/source/js/README.md
(LunarEclipseInfo semi-duration fields, SearchLunarEclipse, Observer, Equator, Horizon).

## Executed receipt
Fresh isolated harness, astronomy-engine 2.1.19, Node v22.24.0, tsx 4.19.1,
TypeScript 5.6.3. Existing 22/22 targeted baseline passed.
- `node --import tsx --test tests/birth-moment-eclipse-candidate.test.ts tests/birth-moment-local-eclipse-candidate.test.ts tests/birth-moment-lunar-eclipse-contacts-candidate.test.ts`:
  33/33 passed (11 new), zero failures/skips. Six independent event fixtures,
  positive/negative birth-phase boundaries, cross-midnight, model horizon,
  same-event, unknown location, solar selection and unsupported date tests.
- Initial strict tsc failed TS7022 in the test's inferred indexed value;
  corrected its explicit type without changing assertions. Final
  `tsc --noEmit --strict --esModuleInterop --module esnext --moduleResolution bundler --target es2022 --types node` on all three candidate and test files
  exited zero; final tests rerun green.
- Full repository install/workspace build/security/browser/native tests not
  run locally. Existing Diamond workflow registers the new test. Fresh
  exact-head CI is required; no previous-head CI promotion.
