# Birth Moment: local eclipse circumstances candidate

## Preflight
Continuation of PR #780, exact parent 81c1056d50fdca80085182d3695ec09726f4f7ff
on main ed93d52954d39f59caf66a9ffcbb0167ac47f607. All six parent PR workflows
passed; Diamond run 52681856643 proves exact checkout, regression, typecheck
and production build. Store run 52681856718 includes unsigned iOS archive and
signed Android AAB build checks, not physical/store/billing qualification.
Reviewed AGENTS.md, INTEGRITY_POLICY.md, ZERO_ILLUSION_STANDARD.md, CLAUDE.md,
Copilot instructions, Foundation and flagship doctrine, existing candidate,
tests, manifest and workflow. Recursive parent tree contains no nested agent
policies or alternative eclipse implementation. Other open/closed PRs and
eclipse branch search checked; new PR #781 adds interpretation-language
regressions and separately touches the Diamond gate, no calculation overlap.
Existing #778 release lane untouched. Local harness exists, not a full Git
checkout; no unrelated file writes or destructive operations.

Allowed paths: this document, packages/astrology/birth-moment-local-eclipse-candidate.ts,
tests/birth-moment-local-eclipse-candidate.test.ts and registration in the
Diamond workflow. Preserve all prior tests. Accept only genuine computed
circumstances for a selected global peak with valid resolved birth UTC and
explicit observer coordinates/elevation. Verify local contact order,
cross-location results, eclipse family separation and no inferred visibility
from a later event. Withhold near uncertain boundaries. No production import,
API, UI, data, entitlement or release change. Rollback: revert isolated commit.

## Calculation contract
- Reuse the existing global peak engine. Choose the nearest or an explicitly
  selected chronological neighbor; equidistant nearest selection is withheld.
  Recompute it from the resolved instant; never trust a supplied eclipse label.
- Explicit finite latitude, longitude and elevation in the candidate's
  terrestrial input range are mandatory. Coordinate provenance must be
  established by the caller; this helper cannot verify it. No default site or
  elevation. Coordinates are retained in the scoped developer-only receipt.
- Search local solar circumstances from one day before the selected global
  peak. A local peak more than one day later is a different event and must
  not be substituted. Return no matching local event, not later contacts.
- Validate and retain partial start, geometric local maximum and partial end;
  validate central contacts for total/annular events. Obscuration is disc area
  fraction at geometric maximum, not diameter magnitude or observed brightness.
- Classify model Sun-center altitude at each contact and birth (if within or
  near contacts). The ±1° guard band signals near-horizon caution. The
  ±120-second contact guard signals near-boundary caution, not a certified
  uncertainty interval. Above the model horizon is not actual unobstructed
  visibility; weather, terrain, elevation error, eye safety and visible maximum
  are not established. Neither contact interval nor global proximity alone
  establishes visibility at birth. Local solar central type is not a global
  whole-path hybrid classification.
- Lunar results describe apparent topocentric Moon-center altitude at the
  selected global maximum only. A below-horizon maximum does not mean the
  entire eclipse was invisible. Lunar contact intervals and visible local
  maximum remain out of scope. No symbolic/spiritual interpretation.

## Independent fixtures
City centers and elevations are from the corresponding public Timeanddate
worldclock pages (coordinates to arcminute). Local event references were
converted manually from published civil clocks to UTC with the displayed
offset (Dallas CDT -05, New York EDT -04, Albuquerque MDT -06, Exmouth AWST
+08). Published minute-resolution contacts/maximums must match each sample
within two minutes; this is a fixture regression threshold, not a general
accuracy guarantee.

| City | Event | UTC partial begin / geometric maximum / partial end | References |
|---|---|---|---|
| Dallas | 2024-04-08 total | 17:23 / 18:42 / 20:02 | https://www.timeanddate.com/eclipse/in/usa/dallas?iso=20240408 ; https://www.timeanddate.com/worldclock/usa/dallas |
| New York | 2024-04-08 partial | 18:10 / 19:25 / 20:36 | https://www.timeanddate.com/eclipse/in/usa/new-york?iso=20240408 ; https://www.timeanddate.com/worldclock/usa/new-york ; USNO https://aa.usno.navy.mil/calculated/eclipse/solar?eclipse=12024&height=0&label=New+York%2C+NY&lat=40.73&lon=-73.92&submit=Get+Data (UT1) |
| Albuquerque | 2023-10-14 annular | 15:13 / 16:36 / 18:09 | https://www.timeanddate.com/eclipse/in/usa/albuquerque?iso=20231014 ; https://www.timeanddate.com/worldclock/usa/albuquerque |
| Exmouth | 2023-04-20 total at site, hybrid global | 02:04 / 03:30 / 05:02 | https://www.timeanddate.com/eclipse/in/australia/exmouth?iso=20230420 ; https://www.timeanddate.com/worldclock/australia/exmouth ; https://eclipse.gsfc.nasa.gov/OH/OH2023.html |
| Tokyo | no local event for 2024-04-08 global solar eclipse | none | https://www.timeanddate.com/eclipse/in/japan/tokyo?iso=20240408 ; https://www.timeanddate.com/worldclock/japan/tokyo |
| Tokyo | 2024-03-25 lunar peak below horizon (-20.9° reference); later eclipse visible after moonrise | 07:12 peak | https://www.timeanddate.com/eclipse/in/japan/tokyo?iso=20240325 |
| New York | 2024-03-25 lunar peak above horizon | 07:12 peak | https://www.timeanddate.com/eclipse/in/%40z-us-10019?iso=20240325 |
| Glasgow | 2024-04-08 partial before sunset, geometrical end below horizon | sunset 19:05 UTC | https://www.timeanddate.com/eclipse/map/2024-april-8?n=%402654669 ; https://www.timeanddate.com/worldclock/uk/glasgow |

The Glasgow case intentionally does not compare the theoretical maximum to the
published horizon-constrained visible maximum. That would compare two different
quantities. Tokyo lunar maximum below the horizon does not exclude later
partial visibility after moonrise. Source engine:
https://github.com/cosinekitty/astronomy/blob/master/source/js/README.md
(SearchLocalSolarEclipse, LocalSolarEclipseInfo, Observer, Equator, Horizon).

## Qualification boundary
Local tests use the prior isolated harness with astronomy-engine 2.1.19,
Node 22.24.0, tsx 4.19.1 and TypeScript 5.6.3. The new test registration is
additive. Whole historical catalog classification, user-coordinate admission,
visible maximum, full lunar contacts (including moonrise/set), detailed
uncertainty propagation, runtime integration and physical/store proof remain
open. No production route imports either eclipse candidate.

## Local receipt
Node 22.24.0 with astronomy-engine 2.1.19, tsx 4.19.1, tsc 5.6.3:
- `node --import tsx --test tests/birth-moment-eclipse-candidate.test.ts tests/birth-moment-local-eclipse-candidate.test.ts`
  22 passed, zero failed/skipped (12 prior and 10 new).
- `tsc --noEmit --strict --esModuleInterop --module esnext --moduleResolution bundler --target es2022 --types node packages/astrology/birth-moment-eclipse-candidate.ts packages/astrology/birth-moment-local-eclipse-candidate.ts tests/birth-moment-eclipse-candidate.test.ts tests/birth-moment-local-eclipse-candidate.test.ts` exit 0.
- Only targeted local harness run; full workspace/build/security/CI must be
  requalified for the descendant, not inherited from the parent.
