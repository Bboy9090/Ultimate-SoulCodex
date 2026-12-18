# Birth Moment Intelligence: lunar interval and age

Related issue: #627. Additive, owner-only factual extension to the previously
qualified SOUL-BIRTH-MOMENT-LUNAR-v1 response. No entitlement, storage, or public
sharing change.

## Source contract

- The unchanged daily phase label is the nearest of eight 45-degree reference
  sectors. It is not an exact phase event. The birth panel identifies it as a
  reference marker, alongside a separate phase interval derived from the
  unrounded directional Sun–Moon angle.
- Intervals are waxing/waning crescent or gibbous, with a disclosed ±0.01-degree
  presentation band around each primary phase. This band is a convention, not
  a quantified ephemeris error guarantee.
- SOUL-BIRTH-MOMENT-LUNAR-AGE-v1 uses astronomy-engine SearchMoonPhase(0, instant,
  -35) to find the preceding calculated geocentric conjunction. Age is elapsed
  UTC milliseconds divided by 86,400,000, not a mean lunar-cycle extrapolation.
  The actual event time, source, and contract are retained in the response.
- Near the New Moon boundary, age is unavailable because its discontinuity can
  otherwise misclassify a cycle. Missing/failed searches are explicitly
  unavailable. No default, age estimate, or fabricated event is returned.
- The existing strict IANA civil-time adapter remains authoritative. Unresolved
  local times receive no lunar result. Older API payloads can show their existing
  reference marker but not an invented interval or age.

## Qualification

Independent public UTC phase event references: US Naval Observatory,
https://aa.usno.navy.mil/calculated/moon/phases?date=2024-4-05&format=p&nump=5&submit=Get+Data.
The new regression suite compares the engine events within two minutes
(the reference is minute-resolution), checks before/after stages and age reset,
and renders the actual React panel with calculated and unavailable payloads.
A profile adapter regression checks source-bound UTC integration. These tests
use public astronomical dates rather than adding user birth details.

Run the Diamond Way synthesis gate on the exact PR head (including TypeScript
and production build). This does not establish browser/mobile or store release
qualification. Eclipse proximity, Vedic admission, and spiritual inference are
outside this change; symbolic interpretation remains null. Rollback by reverting
the isolated commit; no data migration is needed.
