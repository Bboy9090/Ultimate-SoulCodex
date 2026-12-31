# Birth Moment eclipse classification — limited reference comparison

## Problem discovered in Wave 4
In a private historical-profile smoke check, a computed following eclipse was 1988-03-03. A direct astronomy-engine 2.1.19 SearchLunarEclipse call returned `partial`, 16:12:44.158 UTC, umbral obscuration fraction 0.0003525686394610183, partial semiduration 7.7101330777 minutes. NASA's later GSFC catalog labels the same event penumbral, greatest 16:12:45 UT, umbral diameter magnitude -0.0017. timeanddate agrees on penumbral (16:12:47 UTC; 0% umbral area). A 1988 RASC handbook gives an earlier partial prediction; the near-grazing nature is documented. These are different predictions, not verified observations or identical metrics. Never silently normalize the engine result or claim a definitive classification; no claim that a particular algorithm is "wrong" without shadow-model qualification.

References:
- https://eclipse.gsfc.nasa.gov/LEplot/LEplot1951/LE1988Mar03N.pdf
- https://www.timeanddate.com/eclipse/lunar/1988-march-3
- https://www.rasc.ca/sites/default/files/publications/ObserversHandbook-1988.pdf (historical contrasting prediction)

## Implementation
Isolated inspect-only comparison wrapper computes both original model bracketing events first, preserving their full receipts. A small five-event published reference dataset matches only the same family and absolute peak time within 120 seconds. No arbitrary substitution; missing/ambiguous match explicitly unavailable; raw model result remains. Compare same-scope kind and expose a disagreement and withhold reference classification eligibility. For hybrid solar catalog entries, distinguish whole-path hybrid from engine total/annular at maximum; do not call that a same-scope disagreement. Reference eligibility denotes limited evidence comparison only, never an approved reading or release. Reference objects copied, no mutable shared corpus. Dates are reference eclipse dates, not personal birth records. No network call or user data at runtime.

Data: five explicitly bounded reference facts (four NASA GSFC primary documents, one timeanddate UTC local-independent global maximum):
- 1987-10-07 04:01:34.6 UT penumbral: https://eclipse.gsfc.nasa.gov/LEplot/LEplot1951/LE1987Oct07N.pdf
- 1988-03-03 16:12:45 UT penumbral: NASA above.
- 1992-01-04 23:04:38.7 UT annular: https://eclipse.gsfc.nasa.gov/SEbeselm/SEbeselm1951/SE1992Jan04Abeselm.html
- 1992-06-15 04:56:58 UTC partial: https://www.timeanddate.com/eclipse/lunar/1992-june-15 (NASA type reference https://eclipse.gsfc.nasa.gov/LEdecade/LEdecade1991.html; NASA table's greatest time is TD, not UTC).
- 2023-04-20 04:16:44.8 UT hybrid: https://eclipse.gsfc.nasa.gov/SEbeselm/SEbeselm2001/SE2023Apr20Hbeselm.html

Treat published UT as UTC for the displayed modern civil event within the 120 s identity tolerance; not a timestamp accuracy certification. Corpus is not exhaustive, does not qualify general 1900–2100 classification or certify all other predictions. Model-only/uncompared events are not absence claims. The 1988 local windows/contact phases remain **engine-model-specific**, not authoritative published catalog contacts. The comparison wrapper does not retrofit downstream phase intervals or render any public reading. Before production, require integrated evidence-admission propagation, wider independently checked catalog coverage, and language tests that block definitive contact/classification claims on discrepancy/unknown. Do not equate astronomical facts with personality, destiny or spiritual causation.

## Verification
Preflight: existing PR #780 at b22cf2eadf6cfffbf42f9b8c2d522b4543141f87, source and test framework inherited; current main was 4f6103f0371914b11dd09a14e1a28b33c763d719. Wave 4's four pushed files independently read back, previous policies reviewed. Scope new candidate, regression tests, doc and additive gate registration only; no production files. Parent fresh exact-head CI 11/11 success (Diamond 52867052824, Security 52867052790, Accessibility 52867052832, Store Candidate 52867052779). Local Node 22.24.0, astronomy-engine 2.1.19, tsx 4.19.1, TS 5.6.3. Tests: node --import tsx --test tests/*candidate.test.ts; 48/48, seven new. Targeted strict tsc as Wave 4. Seven cases cover three agreement references on both sides; actual model conflict on both sides plus grazing engine partial phase kept; hybrid scope distinction; uncovered and invalid input; returned reference mutation isolation. Fresh exact-head GitHub CI required. No merging, deploys, spending, billing, physical or release promotion. Rollback by reverting the isolated change.
